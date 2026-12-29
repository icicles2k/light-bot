import type { Type } from '../db/client.ts';
import { command } from '../lib/command.ts';
import { assertCanModerate, executor } from '../lib/perms.ts';
import { act } from '../mod/actions.ts';

export const punishment = (type: Type, verb: string, aliases: string[]) =>
  command({
    level: 'staff', aliases, about: `Gives a ${type.toLowerCase()} to a target.`, usage: '[user] [reason]',
    async run(msg, args) {
      const member = await args.member();
      assertCanModerate(await executor(msg), member, args.name, type === 'KICK' ? 'kickable' : undefined);
      await act(msg, type, verb, { user: member.user, member, reason: args.reason() });
    }
  });
