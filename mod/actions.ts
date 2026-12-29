import type { GuildMember, Message, User } from 'discord.js';
import { env } from '../config.ts';
import { EventStrikes, type Type } from '../db/client.ts';
import { getConfig } from '../db/config.ts';
import type { Args } from '../lib/args.ts';
import { announce, sendDm, sendTemp } from '../lib/chat.ts';
import { Colors, embed, logAction } from '../lib/embed.ts';
import { locked } from '../lib/locked.ts';
import { assertCanModerate, executor, fail, fetchMember } from '../lib/perms.ts';
import { code, noop, truncate, who } from '../lib/text.ts';
import { duration, MAX_TIMEOUT } from '../lib/time.ts';
import { confirm } from '../lib/ui.ts';
import { type Punish, punish } from './punish.ts';
import { countWarns, findAlts } from './records.ts';

// Punishes a target and posts the confirmation.
export async function act(msg: Message<true>, type: Type, verb: string, options: Omit<Punish, 'guild' | 'moderator'>) {
  const ran = await locked(`${type}:${options.user.id}`, async () => {
    const [record, alts] = await Promise.all([
      punish(type, { ...options, guild: msg.guild, moderator: msg.author }),
      findAlts(msg.guildId, options.user.id)
    ]);
    let note = '';
    if (alts.length) {
      note = `\n-# This target has the following alts registered: ${alts.slice(0, 3).map((id) => `<@${id}>`).join(', ')}`;
      if (alts.length > 3) note += ` and +${alts.length - 3}`;
    }
    const time = options.durationMs ? ` (${duration(options.durationMs)})` : '';
    await announce(msg, `${verb} <@${options.user.id}>.${time} (${code(record._id)})${note}`);
  });
  if (!ran) fail(`Whoops! Double ${type.toLowerCase()} prevented.`);
}

async function escalate(member: GuildMember, moderator: User) {
  const [warns, config] = await Promise.all([countWarns(member.guild.id, member.id), getConfig(member.guild.id)]);
  const step = config.escalations.find((s) => s.warns === warns);
  if (!step) return;
  const possible = { MUTE: member.moderatable, KICK: member.kickable, BAN: member.bannable }[step.action];
  if (!possible) return console.warn(`Escalation cannot ${step.action.toLowerCase()} ${member.id} due to hierarchy issues.`);
  await punish(step.action, {
    guild: member.guild, user: member.user, member, moderator,
    reason: `Accumulating ${warns} warnings within 30 days.`,
    durationMs: step.action === 'MUTE' ? (step.duration ?? undefined) : undefined
  });
}

export async function warnMember(msg: Message<true>, member: GuildMember, reason: string, expiresInDays?: number) {
  const ran = await locked(`ladder:${member.id}`, async () => {
    await act(msg, 'WARN', 'Warned', { user: member.user, member, reason, expiresInDays });
    await escalate(member, msg.client.user);
  });
  if (!ran) fail('Whoops! Double warn prevented.');
}

export async function muteMember(msg: Message<true>, member: GuildMember, durationMs: number, reason: string) {
  if (durationMs > MAX_TIMEOUT) fail('You cannot set a duration longer than 28 days.');
  if (member.isCommunicationDisabled()) fail('This target is already muted.');
  await act(msg, 'MUTE', 'Muted', { user: member.user, member, reason, durationMs });
}

// A fixed reason comes from a shortcut, which asks for confirmation first.
export async function banUser(msg: Message<true>, args: Args, fixedReason?: string) {
  const user = await args.user('ban');
  const [by, member] = await Promise.all([executor(msg), fetchMember(msg.guild, user.id)]);
  if (member) assertCanModerate(by, member, 'ban', 'bannable');
  else if (user.id === by.id) fail('You cannot ban yourself.');
  const reason = fixedReason ?? args.reason();
  if (await msg.guild.bans.fetch({ user: user.id, force: true }).catch(noop)) fail('This target is already banned.');
  if (fixedReason && !(await confirm(msg, `Ban <@${user.id}> for **${reason}**`))) return sendTemp(msg, 'Cancelled.');
  await act(msg, 'BAN', 'Banned', { user, member, reason, deleteMessageSeconds: 86_400 });
}

export const eventRole = () => env.eventBanRole ?? fail('Set EVENT_BAN_ROLE_ID in .env first.');

export async function setEventBan(msg: Message<true>, member: GuildMember, banned: boolean, reason: string) {
  const role = eventRole();
  if (member.roles.cache.has(role) === banned) fail(banned ? 'This user is already event banned.' : 'This user is not event banned.');
  await member.roles[banned ? 'add' : 'remove'](role, truncate(`${reason} (by ${msg.author.username})`, 512));
  if (!banned) await EventStrikes.deleteMany({ guildId: msg.guildId, userId: member.id });
  void logAction(msg.guild, banned ? 'Event Banned' : 'Event Unbanned', [['User', who(member.id), true], ['Moderator', who(msg.author.id), true], ['Reason', reason]]);
  void sendDm(member.user, embed({
    color: banned ? Colors.danger : Colors.success,
    title: banned ? `You've been banned from events in ${msg.guild.name}.` : `You can join events in ${msg.guild.name} again.`,
    rows: [['Reason', reason]]
  }));
}
