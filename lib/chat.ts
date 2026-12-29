import type { EmbedBuilder, Message, User } from 'discord.js';
import { noop } from './text.ts';

export const remove = (msg: Message) => msg.delete().catch(noop);
export const send = (msg: Message<true>, content: string) => msg.channel.send({ content, allowedMentions: { parse: [] } });
export const reply = (msg: Message, content: string) => msg.reply({ content, allowedMentions: { parse: [], repliedUser: false } });

export async function announce(msg: Message<true>, content: string) {
  await Promise.all([remove(msg), send(msg, content)]);
}

export async function sendTemp(msg: Message<true>, content: string, ms = 3000) {
  const sent = await send(msg, content).catch(noop);
  setTimeout(() => {
    void remove(msg);
    if (sent) void remove(sent);
  }, ms);
}

export const sendDm = (user: User, message: EmbedBuilder) => user.send({ embeds: [message] }).then(() => true, () => false);

