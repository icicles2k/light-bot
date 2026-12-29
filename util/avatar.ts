import { command } from '../../lib/command.ts';
import { embed } from '../../lib/embed.ts';

export default command({
  level: 'all',
  aliases: ['av'], about: 'Returns the avatar of a user.', usage: '<user>',
  async run(msg, args) {
    const user = args.done ? msg.author : await args.user('look up');
    await msg.channel.send({ embeds: [embed({ author: { name: user.username, iconURL: user.displayAvatarURL() }, image: user.displayAvatarURL({ size: 4096 }) })] });
  }
});
