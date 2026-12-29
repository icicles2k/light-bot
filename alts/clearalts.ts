import { announce } from '../../lib/chat.ts';
import { command } from '../../lib/command.ts';
import { logAction } from '../../lib/embed.ts';
import { fail } from '../../lib/perms.ts';
import { code, who } from '../../lib/text.ts';
import { clearAlts } from '../../mod/records.ts';

export default command({
  level: 'admin', about: 'Unlinks a target from their alts.', usage: '[user]',
  async run(msg, args) {
    const user = await args.user('clear the alts of');
    const count = await clearAlts(msg.guildId, user.id);
    if (!count) fail(`<@${user.id}> has no alt accounts linked.`);
    await announce(msg, `Removed ${code(count)} alt${count === 1 ? '' : 's'}.`);
    void logAction(msg.guild, 'Alts Cleared', [['User', who(user.id), true], ['Moderator', who(msg.author.id), true], ['Alts', code(count)]]);
  }
});
