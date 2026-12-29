import { plural } from './text.ts';

export const SECOND = 1000, MINUTE = 60 * SECOND, HOUR = 60 * MINUTE, DAY = 24 * HOUR, MAX_TIMEOUT = 28 * DAY;
const UNITS: Record<string, number> = { s: SECOND, m: MINUTE, h: HOUR, d: DAY, w: 7 * DAY };
const NAMES: [string, number][] = [['month', 30 * DAY], ['week', 7 * DAY], ['day', DAY], ['hour', HOUR], ['minute', MINUTE], ['second', SECOND]];

export function parseDuration(input: string): number | null {
  const text = input.trim().toLowerCase();
  if (!/^(\d+[smhdw])+$/.test(text)) return null;
  const total = [...text.matchAll(/(\d+)([smhdw])/g)].reduce((sum, [, n, unit]) => sum + Number(n) * UNITS[unit], 0);
  return total > 0 && Number.isSafeInteger(total) ? total : null;
}

export function duration(ms: number): string {
  let rest = Math.round(ms / SECOND) * SECOND;
  const i = NAMES.findIndex(([name, size]) => rest >= size * (name === 'month' ? 2 : 1));
  if (i < 0) return 'less than a second';
  return NAMES.slice(i, i + 2)
    .map(([name, size]) => {
      const value = Math.floor(rest / size);
      rest %= size;
      return value ? plural(value, name) : '';
    })
    .filter(Boolean)
    .join(' ');
}

