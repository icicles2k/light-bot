import { command } from '../../lib/command.ts';
import { showHistory } from '../../templates/history.ts';
import type { Type } from '../../db/client.ts';

const FILTERS: [Type, string[]][] = [['WARN', ['w', 'warns', 'onlywarns']], ['NOTE', ['n', 'notes']], ['VERBAL', ['v', 'verbals']]];

export default command({
  level: 'all',
  aliases: ['warns', 'modlogs', 'infractions', 'punishments', 'cases', 'h', 'hist', 'history'],
  about: "Shows a user's infractions.", flags: ['a', 'automod', 'hidemods', 'hm', ...FILTERS.flatMap(([, flags]) => flags)],
  usage: '[user] [--automod] [--warns] [--notes] [--verbals] [--hidemods]',
  run: (msg, args) => showHistory(msg, args, {
    types: FILTERS.filter(([, flags]) => flags.some((f) => args.flags.has(f))).map(([type]) => type),
    automod: args.flags.has('a') || args.flags.has('automod'),
    hideMods: args.flags.has('hidemods') || args.flags.has('hm')
  })
});
