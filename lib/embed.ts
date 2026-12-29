import { type Client, EmbedBuilder, type Guild } from 'discord.js';
import { env } from '../config.ts';
import { truncate } from './text.ts';

export const Colors = { orange: 0xc58954, black: 0x3b3b41, info: 0xa4bf8d, success: 0x10b77f, main: 0x5393c8, warning: 0xfcd44f, danger: 0xeb4034 } as const;
export type Row = [name: string, value: string | null | undefined | false, inline?: boolean];

interface Template {
  color?: number; title?: string; description?: string; rows?: Row[];
  author?: Client | { name: string; iconURL?: string }; image?: string; thumbnail?: string; footer?: string;
}

export function embed({ color = Colors.main, title, description, rows = [], author, image, thumbnail, footer }: Template) {
  const e = new EmbedBuilder().setColor(color);
  if (title) e.setTitle(title);
  if (description) e.setDescription(description);
  if (image) e.setImage(image);
  if (thumbnail) e.setThumbnail(thumbnail);
  if (footer) e.setFooter({ text: footer });
  if (author) e.setAuthor('user' in author ? { name: author.user!.username, iconURL: author.user!.displayAvatarURL() } : author);
  for (const [name, value, inline = false] of rows) if (value) e.addFields({ name, value: truncate(value, 1024), inline });
  return e;
}

export async function logTo(client: Client, channelId: string, message: EmbedBuilder) {
  try {
    const channel = client.channels.cache.get(channelId) ?? (await client.channels.fetch(channelId));
    if (channel?.isSendable()) await channel.send({ embeds: [message], allowedMentions: { parse: [] } });
  } catch (error) {
    console.warn(`Could not post to log channel ${channelId}:`, (error as Error).message);
  }
}
export const modLog = (guild: Guild, message: EmbedBuilder) => logTo(guild.client, env.modLogChannel, message);
export const logAction = (guild: Guild, action: string, rows: Row[]) => modLog(guild, embed({ rows: [['Action', action], ...rows] }));

