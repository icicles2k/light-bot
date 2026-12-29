import { command } from '../lib/command.ts';
import { banUser } from '../mod/actions.ts';

export const banFor = (reason: string) =>
  command({ level: 'staff', about: `Bans a target (asks first): ${reason}`, usage: '[user]', run: (msg, args) => banUser(msg, args, reason) });
