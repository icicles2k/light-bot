import type { Message } from 'discord.js';
import { Infractions, type Type } from '../db/client.ts';
import type { Args } from '../lib/args.ts';
import { reply } from '../lib/chat.ts';
import { command } from '../lib/command.ts';
import { embed, type Row } from '../lib/embed.ts';
import { executor, fail, isStaff } from '../lib/perms.ts';
import { chunk, code, noop, truncate, unix } from '../lib/text.ts';
import { paginate } from '../lib/ui.ts';
import { label } from '../mod/embeds.ts';

export interface History { types?: Type[]; automod?: boolean; hideMods?: boolean; latest?: number }

export async function showHistory(msg: Message<true>, args: Args, { types = [], automod, hideMods, latest }: History) {
  const staff = isStaff(await executor(msg));
  const target = args.done ? msg.author : await args.user('view');
  if (!staff && target.id !== msg.author.id) fail('You can only view your own infractions.');

  const cursor = Infractions.find({
    guildId: msg.guildId, userId: target.id,
    ...(automod && { source: 'AUTOMOD' as const }),
    ...(types.length && { type: { $in: types } })
  }).sort({ createdAt: latest ? -1 : 1 });
  const list = await (latest ? cursor.limit(latest) : cursor).toArray();

  const kind = [automod && 'automod', types.map((t) => t.toLowerCase()).join('/')].filter(Boolean).join(' ');
  const filters = kind && `${kind} `;
  if (!list.length) return reply(msg, `${target.id === msg.author.id ? 'You have' : `${target.username} has`} no ${filters}strikes.`);

  const names = new Map<string, string>();
  if (staff && !hideMods) {
    await Promise.all(
      [...new Set(list.map((i) => i.moderatorId))].map(async (id) => names.set(id, (await msg.client.users.fetch(id).catch(noop))?.username ?? 'Unknown'))
    );
  }

  await paginate(msg, chunk(list, 10).map((page) =>
    embed({
      author: { name: target.username, iconURL: target.displayAvatarURL() },
      description: `Showing ${latest ? `the latest ${latest}` : 'all'} ${filters}infractions for <@${target.id}>.`,
      // Long reasons are trimmed so ten entries stay inside Discord's 6,000 character limit.
      rows: page.map((i): Row => [
        `ID: ${code(i._id)} | Moderator: ${names.get(i.moderatorId) ?? 'Hidden'}`,
        `**${label(i.type)}** - ${truncate(i.reason, 450)} - <t:${unix(i.createdAt)}:R>${i.expiresAt && i.expiresAt.getTime() <= Date.now() ? ' *(expired)*' : ''}`
      ])
    })
  ));
}

export const historyView = (about: string, options: History) =>
  command({ level: 'staff', about, usage: '[user]', run: (msg, args) => showHistory(msg, args, options) });
