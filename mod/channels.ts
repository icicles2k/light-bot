import { ChannelType, type GuildBasedChannel, type NewsChannel, PermissionFlagsBits, type TextChannel } from 'discord.js';
import { Locks } from '../db/client.ts';

export type Lockable = TextChannel | NewsChannel;
export type Result = 'done' | 'skipped' | 'failed';
export const isLockable = (c?: GuildBasedChannel | null): c is Lockable => c?.type === ChannelType.GuildText || c?.type === ChannelType.GuildAnnouncement;

export async function lockChannel(channel: Lockable, by: string, reason: string): Promise<Result> {
  const everyone = channel.guild.roles.everyone;
  if ((await Locks.findOne({ _id: channel.id })) || !channel.permissionsFor(everyone).has(PermissionFlagsBits.SendMessages)) return 'skipped';
  if (!channel.manageable) return 'failed';
  const previous = channel.permissionOverwrites.cache.get(everyone.id)?.allow.has(PermissionFlagsBits.SendMessages) ? 'allow' : 'neutral';
  // Saved before the edit, so an interrupted lockdown can still be undone.
  await Locks.insertOne({ _id: channel.id, guildId: channel.guildId, previous, lockedBy: by });
  try {
    await channel.permissionOverwrites.edit(everyone, { SendMessages: false }, { reason });
    return 'done';
  } catch {
    await Locks.deleteOne({ _id: channel.id });
    return 'failed';
  }
}

export async function unlockChannel(channel: Lockable, _by: string, reason: string): Promise<Result> {
  const record = await Locks.findOne({ _id: channel.id });
  if (!record) return 'skipped';
  try {
    await channel.permissionOverwrites.edit(channel.guild.roles.everyone, { SendMessages: record.previous === 'allow' ? true : null }, { reason });
  } catch {
    return 'failed';
  }
  await Locks.deleteOne({ _id: channel.id });
  return 'done';
}
