import { reply } from '../../lib/chat.ts';
import { command } from '../../lib/command.ts';

export default command({
  level: 'all',
  aliases: ['members'], about: 'Shows how many members are in the server.',
  run: (msg) => reply(msg, `There are currently ${msg.guild.memberCount} members in **${msg.guild.name}**!`)
});
