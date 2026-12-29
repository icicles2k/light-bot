import { timingSafeEqual } from 'node:crypto';
import { createServer, type IncomingMessage } from 'node:http';
import type { Client } from 'discord.js';
import { env } from './config.ts';
import { Infractions, mongo, redis } from './db/client.ts';
import { getConfig, updateConfig } from './db/config.ts';
import { MODULES, normalizeLink, normalizeWord } from './mod/detect.ts';
import { MAX_TIMEOUT, parseDuration } from './lib/time.ts';

class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}
const bad = (message: string): never => {
  throw new HttpError(400, message);
};

async function body(req: IncomingMessage): Promise<Record<string, unknown>> {
  let raw = '';
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 100_000) throw new HttpError(413, 'Body too large');
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed as Record<string, unknown>;
  } catch {}
  return bad('Body must be a JSON object');
}

const strings = (value: unknown, name: string): string[] =>
  Array.isArray(value) && value.every((v) => typeof v === 'string') ? value : bad(`${name} must be a list of strings`);

const words = (value: unknown, name: string) =>
  strings(value, name).map((word) => {
    const clean = normalizeWord(word);
    return /^[a-z0-9 ]{2,40}$/.test(clean) ? clean : bad(`Invalid word "${word}"`);
  });

const SETTINGS: Record<string, (value: unknown) => unknown> = {
  disabled: (v) => strings(v, 'disabled').map((m) => ((MODULES as readonly string[]).includes(m) ? m : bad('This module does not exist'))),
  severe: (v) => words(v, 'severe'),
  filtered: (v) => words(v, 'filtered'),
  links: (v) => strings(v, 'links').map((l) => normalizeLink(l) ?? bad(`Invalid link "${l}"`)),
  linkFilter: (v) => (typeof v === 'boolean' ? v : bad('linkFilter must be true or false')),
  escalations: (v) => {
    if (!Array.isArray(v)) return bad('escalations must be a list');
    return v.map((step) => {
      const { warns, action, duration } = (step ?? {}) as Record<string, unknown>;
      if (!Number.isInteger(warns) || (warns as number) < 1 || (warns as number) > 20) bad('warns must be 1-20');
      if (action !== 'MUTE' && action !== 'KICK' && action !== 'BAN') bad('action must be a mute, kick or ban');
      const ms = action === 'MUTE' ? parseDuration(String(duration)) : null;
      if (action === 'MUTE' && (!ms || ms > MAX_TIMEOUT)) bad('A "mute" step needs a valid duration');
      return { warns, action, duration: ms };
    });
  }
};

function authorised(header = '') {
  const given = Buffer.from(header);
  const expected = Buffer.from(`Bearer ${env.apiKey}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

async function route(client: Client, method: string, url: URL, req: IncomingMessage) {
  if (method === 'GET' && url.pathname === '/stats') {
    return { shards: [{ id: 0, guilds: client.guilds.cache.size, ping: client.ws.ping, ready: client.isReady() }] };
  }
  const [, guildId, resource, id] = url.pathname.match(/^\/guilds\/(\d{17,20})\/(infractions|config)(?:\/(\d+))?$/) ?? [];
  if (resource === 'infractions' && method === 'GET') {
    if (id) {
      const record = await Infractions.findOne({ _id: id, guildId });
      if (!record) throw new HttpError(404, 'Not found');
      return record;
    }
    const userId = url.searchParams.get('userId');
    const limit = Math.floor(Math.min(Math.max(Number(url.searchParams.get('limit')) || 50, 1), 200));
    return Infractions.find({ guildId, ...(userId && { userId }) }).sort({ createdAt: -1 }).limit(limit).toArray();
  }
  if (resource === 'config' && !id) {
    if (method === 'GET') return getConfig(guildId);
    if (method === 'PATCH') {
      const entries = Object.entries(await body(req)).map(([k, v]) => [k, Object.hasOwn(SETTINGS, k) ? SETTINGS[k](v) : bad(`Unknown setting "${k}"`)]);
      return entries.length ? updateConfig(guildId, { $set: Object.fromEntries(entries) }) : getConfig(guildId);
    }
  }
  throw new HttpError(404, 'Not found');
}

export function startApi(client: Client) {
  return createServer(async (req, res) => {
    const reply = (status: number, data: unknown) => res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(data));
    try {
      const url = new URL(req.url ?? '/', 'http://localhost');
      if (url.pathname === '/health') {
        const db = await mongo.db().command({ ping: 1 }, { timeoutMS: 2000 }).then(() => true, () => false);
        const ok = client.isReady() && db && redis.status === 'ready';
        return reply(ok ? 200 : 503, { ok });
      }
      if (!authorised(req.headers.authorization)) return reply(401, { error: 'Unauthorized' });
      reply(200, await route(client, req.method ?? 'GET', url, req));
    } catch (error) {
      if (error instanceof HttpError) return reply(error.status, { error: error.message });
      console.error('API error:', error);
      reply(500, { error: 'Internal error' });
    }
  }).listen(env.apiPort, env.apiHost, () => console.log(`API listening on ${env.apiHost}:${env.apiPort}`));
}
