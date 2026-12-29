import { afkMap, clearAfk } from '../../db/afk.ts';
import { announce, remove } from '../../lib/chat.ts';
import { command } from '../../lib/command.ts';
import { executor, fail, isAdmin } from '../../lib/perms.ts';
import { code } from '../../lib/text.ts';

export default command({
  level: 'staff', flags: ['all'], about: "Removes a user's AFK status.", usage: '[user] | --all',
  async run(msg, args) {
    if (args.flags.has('all')) {
      if (!isAdmin(await executor(msg))) return remove(msg);
      const count = await clearAfk(msg.guildId);
      return announce(msg, `Cleared ${code(count)} AFK status${count === 1 ? '' : 'es'}.`);
    }
    const user = await args.user('reset the AFK of');
    if (!(await afkMap(msg.guildId)).has(user.id)) fail('This user is not AFK.');
    await clearAfk(msg.guildId, user.id);
    await announce(msg, `Removed the AFK status for <@${user.id}>.`);
  }
});
