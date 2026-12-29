import type { Client, Message, PartialMessage } from 'discord.js';
import { env } from '../config.ts';
import { Colors, embed, logTo, type Row } from '../lib/embed.ts';
import { truncate, who } from '../lib/text.ts';

type Any = Message | PartialMessage;

const loggable = (m: Any) =>
  !!env.messageLogChannel && m.inGuild() && !m.author?.bot && !m.webhookId && !m.system && !m.content?.toLowerCase().startsWith(env.prefix.toLowerCase());

const log = (message: Any, color: number, rows: Row[]) => logTo(message.client, env.messageLogChannel!, embed({ color, rows }));

const origin = (m: Any): Row[] => [
  ['Author', m.author ? who(m.author.id) : 'Unknown (message was not cached)', true],
  ['Channel', `<#${m.channelId}> (${m.channelId})`, true]
];

export function onLogs(client: Client) {
  client.on('messageUpdate', (before, after) => {
    if (!loggable(after) || before.content === after.content || after.content === null) return;
    void log(after, Colors.main, [
      ['Action', 'Message Updated'], ...origin(after),
      ['Old Message', truncate(before.content || 'N/A', 1000)], ['New Message', truncate(after.content || 'N/A', 1000)],
      ['Jump', `[Jump to message](${after.url})`]
    ]);
  });

  client.on('messageDelete', (message) => {
    if (!loggable(message)) return;
    void log(message, Colors.danger, [
      ['Action', 'Message Deleted'], ...origin(message),
      ['Message', truncate(message.content || 'N/A', 1000)],
      ['Attachments', [...message.attachments.values()].map((file) => file.name).join(', ')]
    ]);
  });
}
