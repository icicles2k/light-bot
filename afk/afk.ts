import { setAfk } from '../../db/afk.ts';
import { reply } from '../../lib/chat.ts';
import { command } from '../../lib/command.ts';

export default command({
  level: 'all',
  cooldown: 5, about: 'Sets you as AFK.', usage: '<reason>',
  async run(msg, args) {
    const reason = args.rest(100).replace(/\s+/g, ' ') || 'AFK';
    await setAfk(msg.guildId, msg.author.id, reason);
    await reply(msg, `Marked you as AFK, reason: **${reason}**`);
  }
});
