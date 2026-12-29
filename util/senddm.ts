import { announce, sendDm } from '../../lib/chat.ts';
import { command } from '../../lib/command.ts';
import { embed } from '../../lib/embed.ts';
import { fail } from '../../lib/perms.ts';

export default command({
  level: 'staff', about: 'Sends a target a private message.', usage: '[user] [message]',
  async run(msg, args) {
    const user = await args.user('message');
    if (user.bot) fail('You cannot send a message to a bot.');
    const text = args.rest(1800) || fail('You must provide a message to send.');
    if (!(await sendDm(user, embed({ author: msg.client, title: `You received a message from the ${msg.guild.name} moderators.`, description: text })))) {
      fail('I cannot message this target.');
    }
    await announce(msg, `<@${user.id}>, check your DMs.`);
  }
});
