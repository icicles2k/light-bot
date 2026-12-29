import { Infractions, StaffStrikes } from '../../db/client.ts';
import { announce, sendTemp } from '../../lib/chat.ts';
import { command } from '../../lib/command.ts';
import { fail, isManager } from '../../lib/perms.ts';
import { plural } from '../../lib/text.ts';
import { confirm } from '../../lib/ui.ts';
import { findAlts, clearAlts } from '../../mod/records.ts';

export default command({
  level: 'admin', about: "Deletes a user's infractions.", usage: '[user]',
  async run(msg, args) {
    const user = await args.user('wipe the record of');
    if (user.id === msg.author.id && !isManager(user.id)) fail('You cannot wipe your own record.');
    const filter = { guildId: msg.guildId, userId: user.id };
    const [infractions, strikes, alts] = await Promise.all([Infractions.countDocuments(filter), StaffStrikes.countDocuments(filter), findAlts(msg.guildId, user.id)]);
    if (!infractions && !strikes && !alts.length) fail('This user has no record to wipe.');
    const summary = `${plural(infractions, 'infraction')}, ${plural(strikes, 'staff strike')} and ${plural(alts.length, 'alt link')}`;
    if (!(await confirm(msg, `This permanently deletes **${summary}** for <@${user.id}>. Are you sure you want to continue?`))) return sendTemp(msg, 'Cancelled.');
    await Promise.all([Infractions.deleteMany(filter), StaffStrikes.deleteMany(filter), clearAlts(msg.guildId, user.id)]);
    await announce(msg, `Wiped the record of <@${user.id}>.`);
  }
});
