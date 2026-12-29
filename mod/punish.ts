import type { Guild, GuildMember, User } from 'discord.js';
import { env } from '../config.ts';
import { type Infraction, Infractions, type Type } from '../db/client.ts';
import { sendDm } from '../lib/chat.ts';
import { modLog, type Row } from '../lib/embed.ts';
import { newId, truncate } from '../lib/text.ts';
import { DAY, duration } from '../lib/time.ts';
import { dmEmbed, infractionEmbed } from './embeds.ts';

export interface Punish {
  guild: Guild; user: User; member?: GuildMember | null; moderator: User; reason: string;
  source?: 'MANUAL' | 'AUTOMOD'; content?: string; durationMs?: number; expiresInDays?: number;
  deleteMessageSeconds?: number; dmRows?: Row[];
}

const EXPIRY: Partial<Record<Type, number>> = { WARN: 30, VERBAL: 1, MUTE: 30 };

const APPLY: Partial<Record<Type, (o: Punish, audit: string) => Promise<unknown>>> = {
  MUTE: (o, audit) => o.member!.timeout(o.durationMs!, audit),
  UNMUTE: (o, audit) => o.member!.timeout(null, audit),
  KICK: (o, audit) => o.member!.kick(audit),
  BAN: (o, audit) => o.guild.members.ban(o.user.id, { reason: audit, deleteMessageSeconds: o.deleteMessageSeconds ?? 0 }),
  UNBAN: (o, audit) => o.guild.members.unban(o.user.id, audit)
};

export async function punish(type: Type, o: Punish): Promise<Infraction> {
  const days = o.expiresInDays ?? EXPIRY[type];
  const now = Date.now();
  const expiresAt = days ? new Date(now + days * DAY) : null;
  const record: Infraction = {
    _id: newId(), guildId: o.guild.id, type, source: o.source ?? 'MANUAL', userId: o.user.id, moderatorId: o.moderator.id,
    reason: o.reason, content: o.content, duration: o.durationMs, endsAt: o.durationMs ? new Date(now + o.durationMs) : null,
    endNotified: false, createdAt: new Date(now), expiresAt,
    purgeAt: expiresAt && env.retentionDays ? new Date(expiresAt.getTime() + env.retentionDays * DAY) : null
  };
  await Infractions.insertOne(record);

  const notify = async () => {
    if (type === 'NOTE' || type === 'VERBAL' || type === 'UNBAN' || type === 'FILESTRIKE' || (type === 'BAN' && !o.member)) return;
    const rows: Row[] = [...(o.dmRows ?? [])];
    const lasts = o.durationMs ?? (type === 'WARN' && days ? days * DAY : 0);
    if (lasts) rows.push(['Expires', duration(lasts)]);
    await sendDm(o.user, dmEmbed(o.guild, type, o.reason, record._id, rows));
  };

  // Kicked and banned users can no longer be messaged, so those DMs go first.
  const dmFirst = type === 'KICK' || type === 'BAN';
  if (dmFirst) await notify();
  try {
    await APPLY[type]?.(o, truncate(`${o.reason} (by ${o.moderator.username})`, 512));
  } catch (error) {
    await Infractions.deleteOne({ _id: record._id });
    throw error;
  }
  if (type === 'UNMUTE') await Infractions.updateMany({ guildId: o.guild.id, userId: o.user.id, type: 'MUTE' }, { $set: { endNotified: true } });

  // The moderator does not wait for the DM or the mod log.
  if (!dmFirst) void notify();
  if (type !== 'NOTE') void modLog(o.guild, infractionEmbed(record));
  return record;
}

