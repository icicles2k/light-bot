import type { Guild } from 'discord.js';
import type { Infraction, Type } from '../db/client.ts';
import { Colors, embed, type Row } from '../lib/embed.ts';
import { code, unix, who } from '../lib/text.ts';
import { duration } from '../lib/time.ts';

export const label = (type: Type) => type[0] + type.slice(1).toLowerCase();

const COLOR: Record<Type, number> = {
  UNBAN: Colors.success, UNMUTE: Colors.success, NOTE: Colors.success, VERBAL: Colors.warning, WARN: Colors.warning,
  MUTE: Colors.warning, KICK: Colors.orange, FILESTRIKE: Colors.orange, BAN: Colors.danger
};

export function infractionEmbed(i: Infraction, style: 'R' | 'F' = 'R') {
  return embed({
    color: COLOR[i.type],
    rows: [
      ['Action', label(i.type) + (i.source === 'AUTOMOD' ? ' [Automod]' : '')],
      ['Moderator', who(i.moderatorId), true],
      ['Target', who(i.userId), true],
      ['Reason', i.reason],
      ['Message', i.content],
      ['Duration', i.duration != null && duration(i.duration)],
      ['Expires', i.expiresAt && `<t:${unix(i.expiresAt)}:${style}>`],
      ['ID', code(i._id), true],
      ['Date', `<t:${unix(i.createdAt)}:${style}>`, true]
    ]
  });
}

const DM = {
  WARN: ["You've been warned in {server}.", Colors.warning, 'You received a warning, further infractions may result in an escalated punishment.'],
  MUTE: ["You've been muted in {server}.", Colors.warning],
  UNMUTE: ["You've been unmuted in {server}.", Colors.success, 'Your mute has elapsed, you may now resume chatting. Please follow the rules!'],
  KICK: ["You've been kicked from {server}.", Colors.orange, 'You may rejoin the server, but further infractions may result in escalated punishments.'],
  BAN: ["You've been banned from {server}.", Colors.danger],
  DURATION: ['Your duration was updated in {server}.', Colors.success],
  REASON: ['Your reason was updated in {server}.', Colors.success]
} satisfies Record<string, [string, number, string?]>;

export function dmEmbed(guild: Guild, key: keyof typeof DM, reason: string, id: string, extra: Row[] = []) {
  const [title, color, description] = DM[key] as [string, number, string?];
  return embed({
    title: title.replace('{server}', () => guild.name), color, description, author: guild.client,
    rows: [['Reason', reason], ...extra, ['ID', code(id)]]
  });
}

