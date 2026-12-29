import { sendTemp } from '../../lib/chat.ts';
import { command } from '../../lib/command.ts';
import { executor, fail, isTrialMod } from '../../lib/perms.ts';
import { confirm } from '../../lib/ui.ts';

export default command({
  level: 'staff', aliases: ['sm'], about: 'Sets the slowmode of the current channel.', usage: '<seconds>',
  examples: ['30', '+10', '0'],
  async run(msg, args) {
    const { channel } = msg;
    if (!('setRateLimitPerUser' in channel)) return fail('Slowmode cannot be changed in this channel.');
    const current = channel.rateLimitPerUser ?? 0;
    const input = args.next();
    if (!input) return channel.send(`The current slowmode is **${current}** ${current === 1 ? 'second' : 'seconds'}.`);
    if (!/^[+-]?\d+$/.test(input)) fail('Please provide a valid number of seconds.');
    const seconds = /^[+-]/.test(input) ? current + Number(input) : Number(input);
    if (seconds < 0 || seconds > 21_600) fail('The slowmode must be between 0 and 21600 seconds.');
    if (seconds > 45 && isTrialMod(await executor(msg))) {
      const ok = await confirm(msg, "You are restricted to `45 seconds` as a trial moderator. If you've received permission from a higher up, press Confirm within `30 seconds`.");
      if (!ok) return sendTemp(msg, 'Cancelled or timed out.');
    }
    await channel.setRateLimitPerUser(seconds, `Slowmode changed by ${msg.author.username}`);
    await channel.send(seconds ? `Slowmode set to \`${seconds}\` ${seconds === 1 ? 'second' : 'seconds'}.` : 'Slowmode has been turned off, good luck!');
  }
});
