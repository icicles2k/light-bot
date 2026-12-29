import { randomInt } from 'node:crypto';

export const noop = () => null;
export const pick = <T>(list: T[]) => list[randomInt(list.length)];
export const truncate = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 3)}...` : text);
export const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;
export const unix = (date: Date | number) => Math.floor(Number(date) / 1000);
export const newId = () => `${randomInt(1, 10)}${Array.from({ length: 18 }, () => randomInt(10)).join('')}`;
export const shortId = () => newId().slice(-8);
export const who = (id: string) => `<@${id}> (${id})`;
export const code = (value: unknown) => `**\`${value}\`**`;
export const chunk = <T>(list: T[], size: number) => Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, i * size + size));
