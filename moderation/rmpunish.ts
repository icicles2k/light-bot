import { Infractions } from '../../db/client.ts';
import { announce, sendDm, sendTemp } from '../../lib/chat.ts';
import { command } from '../../lib/command.ts';
import { Colors, embed, type Row } from '../../lib/embed.ts';
import { executor, fail, isAdmin } from '../../lib/perms.ts';
import { code, noop, plural } from '../../lib/text.ts';
import { confirm } from '../../lib/ui.ts';
import { findCase } from '../../mod/records.ts';

export default command({
  level: 'staff', aliases: ['rminfraction', 'removeinfraction', 'removepunish'], about: 'Removes an infraction record.',
  usage: '[id] | [user] --all', flags: ['all', 'silent'],
  async run(msg, args) {
    const senior = isAdmin(await executor(msg));
    const silent = args.flags.has('silent');
    const { guild, client } = msg;
    const removed = (title: string, rest: { description?: string; rows?: Row[] }) => embed({ color: Colors.success, author: client, title, ...rest });

    if (args.flags.has('all')) {
      if (!senior) fail('You cannot remove all infractions.');
      const user = await args.user('remove infractions from');
      const filter = { guildId: guild.id, userId: user.id };
      const total = await Infractions.countDocuments(filter);
      if (!total) fail('This user has no strikes.');
      if (!(await confirm(msg, `This will permanently delete ${code(total)} infraction(s). Are you sure you want to continue?`))) {
        return sendTemp(msg, 'Cancelled.', 2000);
      }
      const { deletedCount } = await Infractions.deleteMany(filter);
      await announce(msg, `Removed ${code(deletedCount)} infraction${deletedCount === 1 ? '' : 's'}.`);
      if (!silent) {
        const description = `${plural(deletedCount, 'infraction')} removed from your data. If you have any queries about other punishments, please DM an Admin.`;
        await sendDm(user, removed(`Your infractions were removed in ${guild.name}.`, { description }));
      }
      return;
    }

    const record = await findCase(msg, args);
    if (!senior && !(await confirm(msg, 'This will permanently delete this infraction. If a higher up has given you permission, press Confirm within **`30 seconds`**.'))) {
      return sendTemp(msg, 'Cancelled or timed out.', 2000);
    }
    await Infractions.deleteOne({ _id: record._id });
    await msg.channel.send('Infraction removed.');
    const user = silent ? null : await client.users.fetch(record.userId).catch(noop);
    if (user) await sendDm(user, removed(`One of your infractions was removed in ${guild.name}.`, { rows: [['ID', code(record._id)]] }));
  }
});
