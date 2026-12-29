import { command } from '../../lib/command.ts';
import { fail } from '../../lib/perms.ts';
import { act } from '../../mod/actions.ts';

export default command({
  level: 'staff', aliases: ['unshut', 'unstfu', 'untimeout'], about: 'Unmutes a target.', usage: '[user] [reason]',
  async run(msg, args) {
    const member = await args.member('unmute');
    const reason = args.reason();
    if (!member.isCommunicationDisabled()) fail('This target is not muted.');
    await act(msg, 'UNMUTE', 'Unmuted', { user: member.user, member, reason });
  }
});
