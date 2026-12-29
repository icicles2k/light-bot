import type { Message } from 'discord.js';
import { AltGroups, Infractions } from '../db/client.ts';
import type { Args } from '../lib/args.ts';
import { fail } from '../lib/perms.ts';

export const notExpired = () => ({ $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }] });

export const countWarns = (guildId: string, userId: string, sinceMs?: number) =>
  Infractions.countDocuments({ guildId, userId, type: 'WARN', ...(sinceMs ? { createdAt: { $gte: new Date(Date.now() - sinceMs) } } : notExpired()) });

export async function findAlts(guildId: string, userId: string): Promise<string[]> {
  const group = await AltGroups.findOne({ guildId, ids: userId });
  return group?.ids.filter((id) => id !== userId) ?? [];
}

export async function linkAlts(guildId: string, a: string, b: string) {
  const groups = await AltGroups.find({ guildId, ids: { $in: [a, b] } }).toArray();
  if (groups.some((g) => g.ids.includes(a) && g.ids.includes(b))) return false;
  const ids = [...new Set([a, b, ...groups.flatMap((g) => g.ids)])];
  await AltGroups.deleteMany({ _id: { $in: groups.map((g) => g._id!) } });
  await AltGroups.insertOne({ guildId, ids });
  return true;
}

export async function clearAlts(guildId: string, userId: string) {
  const count = (await findAlts(guildId, userId)).length;
  if (count > 1) await AltGroups.updateOne({ guildId, ids: userId }, { $pull: { ids: userId } });
  else await AltGroups.deleteOne({ guildId, ids: userId });
  return count;
}

export async function findCase(msg: Message<true>, args: Args) {
  const id = args.next() ?? fail('You must provide an infraction ID.');
  return (await Infractions.findOne({ _id: id, guildId: msg.guildId })) ?? fail('There was no infraction found with this ID.');
}
