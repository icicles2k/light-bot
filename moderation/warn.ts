import { command } from '../../lib/command.ts';
import { assertCanModerate, executor } from '../../lib/perms.ts';
import { warnMember } from '../../mod/actions.ts';

export default command({
  level: 'staff', aliases: ['w'], about: 'Warns a target.', usage: '[user] [reason]',
  async run(msg, args) {
    const member = await args.member('warn');
    assertCanModerate(await executor(msg), member, 'warn');
    await warnMember(msg, member, args.reason());
  }
});
