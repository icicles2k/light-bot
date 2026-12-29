import { EventStrikes } from '../../db/client.ts';
import { announce, sendDm } from '../../lib/chat.ts';
import { command } from '../../lib/command.ts';
import { Colors, embed } from '../../lib/embed.ts';
import { locked } from '../../lib/locked.ts';
import { assertCanModerate, executor, fail } from '../../lib/perms.ts';
import { newId } from '../../lib/text.ts';
import { eventRole, setEventBan } from '../../mod/actions.ts';

const EVENT_LIMIT = 3;

export default command({
  level: 'staff', about: `Gives an event strike; 3 strikes is an event ban.`, usage: '[user] [reason]',
  async run(msg, args) {
    const role = eventRole();
    const member = await args.member('strike');
    assertCanModerate(await executor(msg), member, 'strike');
    const reason = args.reason();
    if (member.roles.cache.has(role)) fail('This user is already event banned.');
    const ran = await locked(`event:${member.id}`, async () => {
      const filter = { guildId: msg.guildId, userId: member.id };
      await EventStrikes.insertOne({ _id: newId(), ...filter, issuerId: msg.author.id, reason, cleared: false, createdAt: new Date() });
      const strikes = await EventStrikes.countDocuments(filter);
      if (strikes >= EVENT_LIMIT) {
        await setEventBan(msg, member, true, `Reached ${EVENT_LIMIT} event strikes.`);
        await EventStrikes.deleteMany(filter);
        return announce(msg, `<@${member.id}> reached ${EVENT_LIMIT} event strikes and is now event banned.`);
      }
      void sendDm(member.user, embed({ color: Colors.warning, title: `You've received an event strike in ${msg.guild.name}.`, rows: [['Reason', reason], ['Strikes', `${strikes}/${EVENT_LIMIT}`]] }));
      await announce(msg, `Logged event strike ${strikes}/${EVENT_LIMIT} for <@${member.id}>.`);
    });
    if (!ran) fail('Whoops! Double strike prevented.');
  }
});
