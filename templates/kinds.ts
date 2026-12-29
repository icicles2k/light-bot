import { PendingLinks, PendingWords } from '../db/client.ts';
import { getConfig, updateConfig } from '../db/config.ts';
import type { Args } from '../lib/args.ts';
import { fail } from '../lib/perms.ts';
import { normalizeLink, normalizeWord } from '../mod/detect.ts';

export const WORDS = {
  noun: 'word' as 'word' | 'link', list: 'filter', pending: PendingWords,
  parse(args: Args) {
    const word = normalizeWord(args.rest());
    if (!word) fail('You must provide a word or phrase.');
    if (!/^[a-z0-9 ]{2,40}$/.test(word)) fail('You must provide a word/phrase from 2 to 40 letters, numbers and spaces.');
    return word;
  },
  async has(guildId: string, value: string) {
    const c = await getConfig(guildId);
    return c.severe.includes(value) || c.filtered.includes(value);
  },
  add: (guildId: string, value: string, severe?: boolean) => updateConfig(guildId, { $addToSet: { [severe ? 'severe' : 'filtered']: value } }),
  remove: (guildId: string, value: string) => updateConfig(guildId, { $pull: { severe: value, filtered: value } })
};

export type Kind = typeof WORDS;

export const LINKS: Kind = {
  noun: 'link', list: 'link list', pending: PendingLinks,
  parse(args: Args) {
    const link = normalizeLink(args.next()?.replace(/^<|>$/g, '') ?? '');
    return link && link.length <= 100 ? link : fail('You must provide a domain or link, such as `youtube.com`.');
  },
  async has(guildId: string, value: string) {
    return !!(await getConfig(guildId)).links?.includes(value);
  },
  add: (guildId: string, value: string) => updateConfig(guildId, { $addToSet: { links: value } }),
  remove: (guildId: string, value: string) => updateConfig(guildId, { $pull: { links: value } })
};
