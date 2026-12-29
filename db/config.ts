import type { UpdateFilter } from 'mongodb';
import { type Config, Configs, redis, type Step } from './client.ts';

/*
 * Server config is read on every message, so it is cached twice: process memory, then Redis, then Atlas.
 * An expired memory entry is returned at once and refreshed in the background.
 */
const MEMORY_MS = 60_000;
const REDIS_SECONDS = 300;
const memory = new Map<string, { value: Config; until: number }>();
const loading = new Map<string, Promise<Config>>();
const version = new Map<string, number>();

const DEFAULTS = {
  disabled: [] as string[],
  severe: ['negro', 'sand nigger', 'chink', 'gook'],
  filtered: ['nigger'],
  escalations: [] as Step[]
};

function store(guildId: string, value: Config) {
  memory.set(guildId, { value, until: Date.now() + MEMORY_MS });
  return value;
}

const toRedis = (value: Config) =>
  redis.set(`cfg:${value._id}`, JSON.stringify(value), 'EX', REDIS_SECONDS).catch(() => redis.del(`cfg:${value._id}`).catch(() => 0));

function load(guildId: string): Promise<Config> {
  let job = loading.get(guildId);
  if (job) return job;
  const seen = version.get(guildId) ?? 0;
  job = (async () => {
    const hit = await redis.get(`cfg:${guildId}`).catch(() => null);
    const value: Config = hit
      ? JSON.parse(hit)
      : (await Configs.findOneAndUpdate({ _id: guildId }, { $setOnInsert: DEFAULTS }, { upsert: true, returnDocument: 'after' }))!;
    // A write landed while this was loading: keep the newer value.
    if ((version.get(guildId) ?? 0) !== seen) return memory.get(guildId)!.value;
    if (!hit) void toRedis(value);
    return store(guildId, value);
  })().finally(() => loading.delete(guildId));
  loading.set(guildId, job);
  return job;
}

export function getConfig(guildId: string): Config | Promise<Config> {
  const entry = memory.get(guildId);
  if (!entry) return load(guildId);
  if (entry.until < Date.now()) void load(guildId).catch((error) => console.error('Config refresh:', error.message));
  return entry.value;
}

export async function updateConfig(guildId: string, update: UpdateFilter<Config>) {
  await getConfig(guildId);
  const value = (await Configs.findOneAndUpdate({ _id: guildId }, update, { returnDocument: 'after' }))!;
  version.set(guildId, (version.get(guildId) ?? 0) + 1);
  store(guildId, value);
  await toRedis(value);
  return value;
}

