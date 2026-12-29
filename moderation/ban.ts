import { command } from '../../lib/command.ts';
import { banUser } from '../../mod/actions.ts';

export default command({
  level: 'staff', aliases: ['b', 'banish'], about: 'Bans a target.', usage: '[user] [reason]',
  async run(msg, args) {
    await banUser(msg, args);
  }
});
