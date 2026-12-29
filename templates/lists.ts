import { command } from '../lib/command.ts';
import { Colors, embed } from '../lib/embed.ts';
import { fail } from '../lib/perms.ts';
import { chunk } from '../lib/text.ts';
import { paginate } from '../lib/ui.ts';
import type { Kind } from './kinds.ts';

export const pending = (kind: Kind, aliases: string[]) =>
  command({
    level: 'admin', aliases, about: `Shows the ${kind.noun}s waiting for approval.`,
    async run(msg) {
      const { noun } = kind;
      const list = await kind.pending.find({ guildId: msg.guildId }).sort({ createdAt: 1 }).toArray();
      if (!list.length) fail(`There are no ${noun}s on the whitelist.`);
      const lines = list.map((e) => `\`${e._id}\` ||${e[noun]}||${noun === 'word' ? ` (${e.severe ? 'severe' : 'filtered'})` : ''} by <@${e.suggestedBy}>`);
      await paginate(msg, chunk(lines, 8).map((page) => embed({ color: Colors.info, title: `Waiting for approval (${list.length})`, description: page.join('\n') })));
    }
  });

// Spoiler-wrapped entries packed into embed descriptions of at most 3,000 characters.
export function spoilerPages(title: string, values: string[]) {
  const blocks: string[] = [];
  for (const piece of [...values].sort().map((v) => `||${v}||`)) {
    if (blocks.length && blocks.at(-1)!.length + piece.length + 2 <= 3000) blocks[blocks.length - 1] += `, ${piece}`;
    else blocks.push(piece);
  }
  return blocks.map((description) => embed({ color: Colors.warning, title: `${title} (${values.length})`, description }));
}
