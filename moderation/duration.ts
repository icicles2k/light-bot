import { Infractions } from '../../db/client.ts';
import { announce, sendDm } from '../../lib/chat.ts';
import { command } from '../../lib/command.ts';
import { locked } from '../../lib/locked.ts';
import { assertCanModerate, executor, fail, fetchMember } from '../../lib/perms.ts';
import { truncate } from '../../lib/text.ts';
import { duration, MAX_TIMEOUT, parseDuration } from '../../lib/time.ts';
import { dmEmbed } from '../../mod/embeds.ts';
import { findCase } from '../../mod/records.ts';

export default command({
  level: 'staff', aliases: ['muteduration', 'mutetime'], about: "Changes the duration of a target's mute.",
  usage: '[id] [duration] <reason>', examples: ['1537241823267791008 6h', '1537241823267791008 +30m'],
  async run(msg, args) {
    const record = await findCase(msg, args);
    if (record.type !== 'MUTE') fail('That infraction is not a mute.');
    const member = (await fetchMember(msg.guild, record.userId)) ?? fail('Invalid ID. The target may not be in the server.');
    assertCanModerate(await executor(msg), member, 'change the mute of', 'moderatable');

    const raw = args.next() ?? fail('You must provide a new duration.');
    const sign = raw.startsWith('+') ? 1 : raw.startsWith('-') ? -1 : 0;
    const amount = parseDuration(sign ? raw.slice(1) : raw) ?? fail('You must provide a valid duration.');
    const reason = args.rest();
    if (!member.isCommunicationDisabled()) fail('This target is not muted.');

    const next = sign ? Math.max(0, member.communicationDisabledUntilTimestamp! - Date.now()) + sign * amount : amount;
    if (next < 1000) fail('You must set a duration greater than a second.');
    if (next > MAX_TIMEOUT) fail('You cannot set a duration longer than 28 days.');

    const ran = await locked(`duration:${member.id}`, async () => {
      await member.timeout(next, truncate(`Mute duration changed by ${msg.author.username}${reason && `: ${reason}`}`, 512));
      await Infractions.updateOne(
        { _id: record._id },
        { $set: { duration: Date.now() - record.createdAt.getTime() + next, endsAt: new Date(Date.now() + next), endNotified: false } }
      );
      await announce(msg, `Updated duration for <@${member.id}>. (${duration(next)})`);
      void sendDm(member.user, dmEmbed(msg.guild, 'DURATION', reason || 'No reason provided.', record._id, [['Expires', duration(next)]]));
    });
    if (!ran) fail('Whoops! Double duration change prevented.');
  }
});
