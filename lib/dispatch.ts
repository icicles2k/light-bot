import type { Message } from 'discord.js';
import { env } from '../config.ts';
import { redis } from '../db/client.ts';
import { Args } from './args.ts';
import { remove, sendTemp } from './chat.ts';
import { ALLOWED, find } from './command.ts';
import { executor, Fail } from './perms.ts';
import { duration } from './time.ts';

const cooling = new Map<string, number>();

// Returns the milliseconds left, or 0 and starts the cooldown. Only long cooldowns need to survive a restart (Redis).
async function cooldown(key: string, seconds: number) {
  if (seconds >= 60) {
    const free = await redis.set(key, 1, 'EX', seconds, 'NX').catch(() => 'OK');
    return free ? 0 : Math.max(await redis.pttl(key), 0);
  }
  const left = (cooling.get(key) ?? 0) - Date.now();
  if (left > 0) return left;
  cooling.set(key, Date.now() + seconds * 1000);
  setTimeout(() => cooling.delete(key), seconds * 1000).unref();
  return 0;
}

function body(msg: Message<true>) {
  const { content } = msg;
  if (content.slice(0, env.prefix.length).toLowerCase() === env.prefix.toLowerCase()) return content.slice(env.prefix.length);
  const mention = content.match(/^<@!?(\d+)>\s*/);
  return mention?.[1] === msg.client.user.id ? content.slice(mention[0].length) : null;
}

export async function dispatch(msg: Message<true>) {
  const [, name, text = ''] = body(msg)?.match(/^\s*(\S+)\s*([\s\S]*)$/) ?? [];
  const command = name ? find(name) : undefined;
  if (!command) return;
  try {
    if (command.level !== 'all' && !ALLOWED[command.level](await executor(msg))) return void remove(msg);
    const left = command.cooldown ? await cooldown(`cd:${command.name}:${msg.author.id}`, command.cooldown) : 0;
    if (left) return await sendTemp(msg, `Command on cooldown. Try again in **${duration(left)}**.`);
    await command.run(msg, new Args(msg, command.name, text, command.flags));
  } catch (error) {
    if (error instanceof Fail) return sendTemp(msg, error.message);
    console.error(`Command ${command.name} failed:`, error);
    await sendTemp(msg, 'Something went wrong while running this command.', 10_000);
  }
}
