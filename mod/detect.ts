import type { Message } from 'discord.js';
import type { Config } from '../db/client.ts';
import { MINUTE } from '../lib/time.ts';

export const MODULES = ['duplicate', 'emoji', 'walltext', 'words', 'spam', 'mentions', 'caps', 'invisible', 'scam', 'links'] as const;
export type Module = (typeof MODULES)[number];

const LIMITS = { duplicates: 3, burst: 5, burstMs: 5000, mentions: 5, capsLetters: 12, capsRatio: 0.7, invisible: 5, emojis: 7, lines: 6, chars: 2000 };
export type Kind = Exclude<Module, 'words'> | 'severe' | 'filtered';

export const RULES: Record<Kind, [reason: string, notice: string]> = {
  scam: ['Sending a scam message.', 'you are not allowed to send scam messages.'],
  spam: ['Sending messages too fast.', 'slow down, you are sending messages too fast.'],
  duplicate: ['Sending duplicate messages.', 'you are not allowed to send duplicate messages.'],
  mentions: ['Mention spam.', 'you are not allowed to mention that many people at once.'],
  invisible: ['Sending zalgo or invisible characters.', 'you are not allowed to send zalgo or invisible characters.'],
  caps: ['Excessive capital letters.', 'please do not shout with excessive capital letters.'],
  emoji: ['Excessive emojis.', 'you are not allowed to send excessive emojis.'],
  walltext: ['Sending "walls" of spam or chaining messages.', 'you are not allowed to send walls of text.'],
  links: ['Sending unapproved links.', 'you are not allowed to send that link.'],
  severe: ['Use of racist and or homophobic terms.', 'you are not allowed to send prohibited words.'],
  filtered: ['Use of prohibited words.', 'you are not allowed to send prohibited words.']
};

export const SCAM_DOMAINS = [
  /\b(?:dlscord|disc0rd|discorcl|discrod|dicsord|d1scord|dscord|discorb)\.[a-z]{2,}/i,
  /discord[-.]?(?:gifts?|nitro|promo|airdrop|app)\.(?!com\b|gg\b|net\b|media\b)[a-z]{2,}/i,
  /st[e3]amcomm?un(?:l|nn|it[yi])[a-z]*\.[a-z]{2,}/i,
  /steam(?:gift|nitro|powered)[a-z]*\.[a-z]{2,}/i
];
const SCAM_PHRASES = [
  /free\s+(?:discord\s+)?nitro/i,
  /(?:nitro|steam)[^\n]{0,40}(?:gift|giveaway|airdrop)/i,
  /(?:gift|giveaway|airdrop)[^\n]{0,40}(?:nitro|steam)/i,
  /claim\s+(?:your|the|a)\s+(?:gift|reward|prize|nitro|airdrop)/i,
  /you(?:'|\u2019)?ve\s+been\s+(?:gifted|selected|chosen)/i,
  /(?:wallet|seed\s+phrase)[^\n]{0,30}(?:verify|connect|validate)/i
];
const HAS_LINK = /https?:\/\/|\b[a-z0-9-]+\.(?:com|net|org|gg|gift|xyz|ru|click|link|app|co|io)\b/i;
const LINKS = /\bhttps?:\/\/[^\s<>|]+|\b(?:[a-z0-9-]+\.)+(?:com|net|org|gg|gift|xyz|ru|click|link|app|co|io|me|tv|ly)\b(?:\/[^\s<>|]*)?/gi;
const INVISIBLE = /[\u200B\u200C\u200E\u200F\u202A-\u202E\u2060-\u2064\u2066-\u2069\uFEFF\u00AD\u180E]/gu;
const EMOJI = /<a?:\w+:\d+>|\p{Extended_Pictographic}/gu;
const SWAPS: Record<string, string> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '@': 'a', $: 's' };

export const normalizeWord = (text: string) =>
  text.normalize('NFKD').toLowerCase()
    .replace(/[\u0300-\u036F\u200B-\u200F\u2060\uFEFF]/g, '')
    .replace(/[013457@$]/g, (c) => SWAPS[c] ?? c)
    .replace(/\s+/g, ' ')
    .trim();

/** "https://www.Example.com/a/" -> "example.com/a". Returns null for anything that is not a web address. */
export function normalizeLink(raw: string): string | null {
  try {
    const url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    if (!url.hostname.includes('.')) return null;
    return url.hostname.replace(/^www\./, '') + url.pathname.replace(/\/+$/, '');
  } catch {
    return null;
  }
}

const allowedLink = (link: string, allowed: string[]) =>
  allowed.some((entry) => {
    if (entry.includes('/')) return link === entry || link.startsWith(`${entry}/`);
    const host = link.split('/')[0];
    return host === entry || host.endsWith(`.${entry}`);
  });

// One compiled pattern per word list; it is rebuilt only when the config object changes.
const patterns = new WeakMap<string[], RegExp>();
function hasWord(text: string, words: string[]) {
  if (!words.length) return false;
  let pattern = patterns.get(words);
  if (!pattern) patterns.set(words, (pattern = new RegExp(`(?<![a-z])(?:${words.join('|')})(?:s|es|z|ing|ed|er|ers)?(?![a-z])`)));
  return pattern.test(text);
}

const recent = new Map<string, { text: string; at: number }[]>();
export function prune() {
  for (const [key, list] of recent) if (Date.now() - list[list.length - 1].at > MINUTE) recent.delete(key);
}

function track(msg: Message<true>) {
  const key = `${msg.guildId}:${msg.author.id}`;
  const now = Date.now();
  const list = (recent.get(key) ?? []).filter((m) => now - m.at <= MINUTE);
  const text = msg.content;
  const duplicate = !!text.trim() && list.filter((m) => m.text === text).length >= LIMITS.duplicates;
  list.push({ text, at: now });
  recent.set(key, list);
  const spam = list.filter((m) => now - m.at <= LIMITS.burstMs).length >= LIMITS.burst;
  if (spam) recent.delete(key);
  return { spam, duplicate };
}

export function detect(msg: Message<true>, config: Config): Kind | null {
  const { content } = msg;
  const on = (module: Module) => !config.disabled.includes(module);
  const plain = content.normalize('NFKC');

  const scam = SCAM_DOMAINS.some((r) => r.test(plain)) || ((HAS_LINK.test(plain) || msg.mentions.everyone) && SCAM_PHRASES.some((r) => r.test(plain)));
  if (on('scam') && scam) return 'scam';

  const { spam, duplicate } = track(msg);
  if (on('spam') && spam) return 'spam';
  if (on('duplicate') && duplicate) return 'duplicate';
  if (on('mentions') && msg.mentions.users.size + msg.mentions.roles.size > LIMITS.mentions) return 'mentions';
  if (on('invisible') && (/\p{M}{4,}/u.test(content) || (content.match(INVISIBLE) ?? []).length >= LIMITS.invisible)) return 'invisible';

  const letters = content.replace(/https?:\/\/\S+|<[@#:][^>]+>|:\w+:/g, '').replace(/[^\p{L}]/gu, '');
  if (on('caps') && letters.length >= LIMITS.capsLetters && letters.replace(/[^\p{Lu}]/gu, '').length / letters.length >= LIMITS.capsRatio) return 'caps';
  if (on('emoji') && (content.match(EMOJI) ?? []).length > LIMITS.emojis) return 'emoji';
  if (on('walltext') && (content.split('\n').length > LIMITS.lines || content.length > LIMITS.chars)) return 'walltext';

  // The link filter is opt-in, so an empty allow list cannot start deleting every link.
  if (config.linkFilter && (plain.match(LINKS) ?? []).some((raw) => {
    const link = normalizeLink(raw);
    return link !== null && !allowedLink(link, config.links ?? []);
  })) return 'links';

  if (on('words')) {
    const text = normalizeWord(content);
    if (hasWord(text, config.severe)) return 'severe';
    if (hasWord(text, config.filtered)) return 'filtered';
  }
  return null;
}

