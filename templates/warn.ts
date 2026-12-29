import { command } from '../lib/command.ts';
import { assertCanModerate, executor, fail } from '../lib/perms.ts';
import { warnMember } from '../mod/actions.ts';

export const warnShortcut = (reason: string, { days = 30, aliases = [] as string[] } = {}) =>
  command({
    level: 'staff', aliases, about: `Warns a target: ${reason}`, usage: '[user] <extra detail>',
    async run(msg, args) {
      const member = await args.member('warn');
      assertCanModerate(await executor(msg), member, 'warn');
      const extra = args.rest(300);
      // ">dm" used to send a message, so text after the target is treated as a mistake, not a warning.
      if (args.name === 'dm' && extra) fail('`dm` now warns for DM advertising. To message someone, use `senddm`.');
      await warnMember(msg, member, extra ? `${reason} (${extra})` : reason, days);
    }
  });
