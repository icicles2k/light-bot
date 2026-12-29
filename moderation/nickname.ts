import { announce } from '../../lib/chat.ts';
import { command } from '../../lib/command.ts';
import { assertCanModerate, executor } from '../../lib/perms.ts';

export default command({
  level: 'staff', aliases: ['nick'], about: "Changes a user's nickname.", usage: '[user] <nickname>',
  async run(msg, args) {
    const member = await args.member('change the nickname of');
    assertCanModerate(await executor(msg), member, 'change the nickname of', 'manageable', true);
    const nickname = args.rest(32);
    await member.setNickname(nickname || null, `Changed by ${msg.author.username}`);
    await announce(msg, nickname ? `Nickname set to \`${nickname}\`.` : `Nickname for **${member.user.username}** reset.`);
  }
});
