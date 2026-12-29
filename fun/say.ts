import { announce } from '../../lib/chat.ts';
import { command } from '../../lib/command.ts';
import { fail } from '../../lib/perms.ts';

export default command({
  level: 'staff', about: 'Makes the bot say something (pings are disabled).', usage: '[text]', cooldown: 5,
  async run(msg, args) {
    await announce(msg, args.rest(2000) || fail('What should I say?'));
  }
});
