import { Afks } from './client.ts';

export type AfkMap = Map<string, { reason: string; since: number }>;
const afk = new Map<string, Promise<AfkMap>>();

export function afkMap(guildId: string): Promise<AfkMap> {
  let job = afk.get(guildId);
  if (!job) {
    job = Afks.find({ guildId })
      .toArray()
      .then((rows) => new Map(rows.map((r) => [r.userId, { reason: r.reason, since: r.since.getTime() }])));
    job.catch(() => afk.delete(guildId));
    afk.set(guildId, job);
  }
  return job;
}

export async function setAfk(guildId: string, userId: string, reason: string) {
  const map = await afkMap(guildId);
  const since = new Date();
  await Afks.updateOne({ guildId, userId }, { $set: { reason, since } }, { upsert: true });
  map.set(userId, { reason, since: since.getTime() });
}

export async function clearAfk(guildId: string, userId?: string) {
  const map = await afkMap(guildId);
  if (userId) map.delete(userId);
  else map.clear();
  return (await Afks.deleteMany(userId ? { guildId, userId } : { guildId })).deletedCount;
}
