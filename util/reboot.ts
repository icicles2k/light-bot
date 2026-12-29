import { redis } from '../../db/client.ts';
import { command } from '../../lib/command.ts';
import { lifecycle } from '../../lib/lifecycle.ts';

export default command({
  level: 'staff', aliases: ['restart'], about: 'Restarts the bot.',
  async run(msg) {
    console.log(`Reboot requested by ${msg.author.username} (${msg.author.id}).`);
    await msg.channel.send('Rebooting...');
    // The new process reads this once it is online and posts "Rebooted in ...".
    await redis.set('reboot', JSON.stringify({ channelId: msg.channelId, startedAt: Date.now() }), 'EX', 300);
    await lifecycle.restart();
  }
});
