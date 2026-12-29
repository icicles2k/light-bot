import { announce } from '../../lib/chat.ts';
import { command } from '../../lib/command.ts';
import { setEventBan } from '../../mod/actions.ts';

export default command({
  level: 'staff', about: 'Lifts an event ban.', usage: '[user] <reason>',
  async run(msg, args) {
    const member = await args.member('event unban');
    await setEventBan(msg, member, false, args.rest() || 'No reason provided.');
    await announce(msg, `Lifted the event ban for <@${member.id}>.`);
  }
});
