import { announce } from '../../lib/chat.ts';
import { command } from '../../lib/command.ts';
import { fail } from '../../lib/perms.ts';
import { pick } from '../../lib/text.ts';

export default command({
  level: 'staff', about: 'Uwu-ifies some text.', usage: '[text]', cooldown: 5,
  async run(msg, args) {
    const text = args.rest(1500) || fail('Give me some text.');
    const uwu = text.replace(/[rl]/g, 'w').replace(/[RL]/g, 'W').replace(/n([aeiou])/g, 'ny$1').replace(/N([aeiou])/g, 'Ny$1');
    await announce(msg, `${uwu} ${pick(['uwu', 'owo', '>w<', '^w^'])}`);
  }
});
