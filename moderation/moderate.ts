import { announce, sendDm } from '../../lib/chat.ts';
import { command } from '../../lib/command.ts';
import { Colors, embed } from '../../lib/embed.ts';
import { assertCanModerate, executor } from '../../lib/perms.ts';
import { newId, truncate } from '../../lib/text.ts';

export default command({
  level: 'staff', aliases: ['mod', 'modnick'], about: "Moderates a target's nickname.", usage: '[user] <reason>',
  async run(msg, args) {
    const member = await args.member('moderate the nickname of');
    assertCanModerate(await executor(msg), member, 'moderate the nickname of', 'manageable');
    const reason = args.rest();
    const nickname = `Moderated Nickname ${newId().slice(-7)}`;
    await member.setNickname(nickname, truncate(`Nickname moderated by ${msg.author.username}${reason && `: ${reason}`}`, 512));
    await announce(msg, `Moderated name to \`${nickname}\`.`);
    await sendDm(member.user, embed({
      color: Colors.black,
      author: { name: 'Nickname Moderated', iconURL: member.displayAvatarURL() },
      description: `Your nickname has been moderated in ${msg.guild.name}. If you would like to change it, you can do so through **Edit Per-server Profile**.`,
      rows: [['Possible Reasons', '- Your name was not typeable on a standard English QWERTY keyboard.\n- Your name contained words that are not suitable for the server.\n- Your name was not mentionable.']]
    }));
  }
});
