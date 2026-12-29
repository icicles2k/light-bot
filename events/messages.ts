import type { Client, Message } from 'discord.js';
import { afkMap, clearAfk } from '../db/afk.ts';
import { remove, reply } from '../lib/chat.ts';
import { dispatch } from '../lib/dispatch.ts';
import { noop } from '../lib/text.ts';
import { automod } from '../mod/automod.ts';
import { report } from './report.ts';

async function afk(message: Message<true>) {
  const statuses = await afkMap(message.guildId);
  if (!statuses.size) return;
  const own = statuses.get(message.author.id);
  if (own && Date.now() - own.since > 3000) {
    await clearAfk(message.guildId, message.author.id);
    const welcome = await reply(message, 'Welcome back! I removed your AFK.').catch(noop);
    if (welcome) setTimeout(() => void remove(welcome), 8000);
  }
  for (const user of message.mentions.users.values()) {
    const status = statuses.get(user.id);
    if (status && user.id !== message.author.id && !user.bot) await reply(message, `<@${user.id}> is currently AFK, reason: **${status.reason}**`).catch(noop);
  }
}

export function onMessages(client: Client) {
  client.on('messageCreate', (message) => {
    if (!message.inGuild() || message.author.bot || message.webhookId) return;
    void dispatch(message).catch(report('Command'));
    void automod(message).catch(report('Automod'));
    void afk(message).catch(report('AFK'));
  });
}
