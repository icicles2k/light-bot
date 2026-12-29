import { announce } from '../../lib/chat.ts';
import { command } from '../../lib/command.ts';
import { assertCanModerate, executor } from '../../lib/perms.ts';
import { setEventBan } from '../../mod/actions.ts';

export default command({
  level: 'staff', about: 'Bans a member from events.', usage: '[user] [reason]',
  async run(msg, args) {
    const member = await args.member('event ban');
    assertCanModerate(await executor(msg), member, 'event ban');
    await setEventBan(msg, member, true, args.reason());
    await announce(msg, `Event banned <@${member.id}>.`);
  }
});
