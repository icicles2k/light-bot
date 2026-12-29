import type { GuildMember, Message } from 'discord.js';
import { Infractions } from '../db/client.ts';
import { getConfig } from '../db/config.ts';
import { remove } from '../lib/chat.ts';
import { fetchMember, isStaff } from '../lib/perms.ts';
import { noop, plural } from '../lib/text.ts';
import { DAY, HOUR, MINUTE } from '../lib/time.ts';
import { detect, type Kind, RULES } from './detect.ts';
import { type Punish, punish } from './punish.ts';
import { countWarns } from './records.ts';

const ESCALATE = { recentMs: 5 * MINUTE, recentWarns: 2, recentMute: 4 * HOUR, activeWarns: 3, activeMute: 6 * HOUR, severeMute: 6 * HOUR, monthlyMutes: 5, month: 30 * DAY };

const busy = new Set<string>();

export async function automod(msg: Message<true>) {
  if (msg.system) return;
  const member = msg.member ?? (await fetchMember(msg.guild, msg.author.id));
  if (!member || isStaff(member)) return;
  const kind = detect(msg, await getConfig(msg.guildId));
  if (kind) await enforce(msg, member, kind);
}

type Base = Omit<Punish, 'reason'> & { member: GuildMember };

async function enforce(msg: Message<true>, member: GuildMember, kind: Kind) {
  void remove(msg);
  if (busy.has(member.id)) return;
  busy.add(member.id);
  try {
    const [reason, notice] = RULES[kind];
    const warning = kind === 'scam' ? '' : ' Continuing will result in a mute.';
    void msg.channel
      .send({ content: `<:uhoh:1579172266376302653> <@${member.id}>, ${notice}${warning}`, allowedMentions: { users: [member.id] } })
      .then((sent) => setTimeout(() => void remove(sent), 5000), noop);

    const base: Base = { guild: msg.guild, user: member.user, member, moderator: msg.client.user, source: 'AUTOMOD' };
    const because = (text: string) => ({ ...base, content: msg.content, reason: `[Automod] ${text}` });

    if (kind === 'severe' || kind === 'scam') return await mute(because(reason), ESCALATE.severeMute);

    await punish('WARN', { ...because(reason), expiresInDays: 1 });

    if ((await countWarns(member.guild.id, member.id, ESCALATE.recentMs)) >= ESCALATE.recentWarns) {
      await mute(because(`Exceeding ${plural(ESCALATE.recentWarns, 'warn')} within 5 minutes.`), ESCALATE.recentMute);
    } else if ((await countWarns(member.guild.id, member.id)) >= ESCALATE.activeWarns) {
      await mute(because(`Exceeding ${ESCALATE.activeWarns} warnings.`), ESCALATE.activeMute);
    } else if ((await monthlyMutes(member)) >= ESCALATE.monthlyMutes) {
      await ban(base);
    }
  } finally {
    busy.delete(member.id);
  }
}

const monthlyMutes = (member: GuildMember) =>
  Infractions.countDocuments({
    guildId: member.guild.id, userId: member.id, type: 'MUTE', source: 'AUTOMOD',
    createdAt: { $gte: new Date(Date.now() - ESCALATE.month) }
  });

async function mute(o: Base & { reason: string }, durationMs: number) {
  if (!o.member.moderatable) return console.warn(`Failed to auto-mute ${o.member.id} due to hierarchy issues.`);
  const left = ESCALATE.monthlyMutes - (await monthlyMutes(o.member)) - 1;
  const info = left > 0
    ? `You have ${plural(left, 'more automute')} left this month before you get banned.`
    : 'This was your last automute this month. Your next violation will get you banned.';
  await punish('MUTE', { ...o, durationMs, dmRows: [['Additional Information', info]] });
  if (left <= 0) await ban(o);
}

async function ban(o: Base) {
  if (!o.member.bannable) return console.warn(`Failed to auto-ban ${o.member.id} due to hierarchy.`);
  await punish('BAN', { ...o, content: undefined, reason: `[Automod] Exceeding ${ESCALATE.monthlyMutes} automod mutes within a month.` });
}
