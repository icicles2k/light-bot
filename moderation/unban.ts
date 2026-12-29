import { command } from '../../lib/command.ts';
import { fail } from '../../lib/perms.ts';
import { noop } from '../../lib/text.ts';
import { act } from '../../mod/actions.ts';

export default command({
  level: 'staff', aliases: ['unbanish'], about: 'Unbans a target.', usage: '[user] [reason]',
  async run(msg, args) {
    const user = await args.user('unban');
    const reason = args.reason();
    if (!(await msg.guild.bans.fetch({ user: user.id, force: true }).catch(noop))) fail('The target is not banned.');
    await act(msg, 'UNBAN', 'Unbanned', { user, reason });
  }
});
