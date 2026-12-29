import { env } from '../../config.ts';
import { StaffStrikes } from '../../db/client.ts';
import { announce, sendDm } from '../../lib/chat.ts';
import { command } from '../../lib/command.ts';
import { Colors, embed } from '../../lib/embed.ts';
import { locked } from '../../lib/locked.ts';
import { assertCanModerate, executor, fail, isManager, isStaff } from '../../lib/perms.ts';
import { newId, plural } from '../../lib/text.ts';

const STRIKE_LIMIT = 3;

export default command({
  level: 'admin', aliases: ['strike'], about: 'Files a strike against a staff member.', usage: '[member] [reason]',
  async run(msg, args) {
    const member = await args.member('strike');
    assertCanModerate(await executor(msg), member, 'strike');
    if (isManager(member.id)) fail('You cannot strike a bot manager.');
    if (!isStaff(member)) fail('This target is not a staff member.');
    const reason = args.reason();
    const filter = { guildId: msg.guildId, userId: member.id, cleared: false };

    const ran = await locked(`strike:${member.id}`, async () => {
      await StaffStrikes.insertOne({ _id: newId(), ...filter, issuerId: msg.author.id, reason, createdAt: new Date() });
      const strikes = await StaffStrikes.countDocuments(filter);
      const reached = strikes >= STRIKE_LIMIT;
      const failed: string[] = [];
      if (reached) {
        const staffRoles = new Set([...env.staffRoles, ...env.trialModRoles, ...env.adminRoles]);
        for (const role of member.roles.cache.filter((r) => staffRoles.has(r.id)).values()) {
          const ok = role.editable && (await member.roles.remove(role, `Reached ${STRIKE_LIMIT} staff strikes`).then(() => true, () => false));
          if (!ok) failed.push(role.name);
        }
        if (!failed.length) await StaffStrikes.updateMany(filter, { $set: { cleared: true } });
      }
      void sendDm(member.user, embed({
        color: reached ? Colors.danger : Colors.warning,
        title: `You've received a strike from an Admin in ${msg.guild.name}.`,
        description: reached ? 'This was your final strike. You will now be demoted.' : `You have ${plural(STRIKE_LIMIT - strikes, 'more strike')} left before you get demoted.`,
        rows: [['Reason', reason]]
      }));
      await announce(msg, `Logged strike for <@${member.id}>.${failed.length ? ` I could not remove: ${failed.join(', ')}.` : ''}`);
    });
    if (!ran) fail('Whoops! Double strike prevented.');
  }
});
