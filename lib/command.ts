import type { GuildMember, Message } from 'discord.js';
import type { Args } from './args.ts';
import { isAdmin, isManager, isStaff } from './perms.ts';

export interface Spec {
  level: 'all' | 'staff' | 'admin' | 'manager';
  about: string;
  aliases?: string[];
  usage?: string;
  examples?: string[];
  flags?: string[];
  cooldown?: number;
  run(msg: Message<true>, args: Args): unknown;
}
/** name comes from the file name, group from its folder. */
export type Command = Spec & { name: string; group: string };

export const commands: Command[] = [];
const lookup = new Map<string, Command>();
export const find = (name: string) => lookup.get(name.toLowerCase());

export function add(command: Command) {
  for (const key of [command.name, ...(command.aliases ?? [])]) {
    if (lookup.has(key)) throw new Error(`Duplicate command or alias: ${key}`);
    lookup.set(key, command);
  }
  commands.push(command);
}

export const ALLOWED = { all: () => true, staff: isStaff, admin: isAdmin, manager: (m: GuildMember) => isManager(m.id) };

export const command = (spec: Spec) => spec;
