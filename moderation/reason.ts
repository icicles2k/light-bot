import { Infractions } from '../../db/client.ts';
import { sendDm } from '../../lib/chat.ts';
import { command } from '../../lib/command.ts';
import { code, noop } from '../../lib/text.ts';
import { dmEmbed } from '../../mod/embeds.ts';
import { findCase } from '../../mod/records.ts';

export default command({
  level: 'staff', about: 'Changes the reason of an infraction.', usage: '[id] [reason]',
  async run(msg, args) {
    const record = await findCase(msg, args);
    const reason = args.reason();
    await Infractions.updateOne({ _id: record._id }, { $set: { reason } });
    await msg.channel.send(`Reason changed. (${code(record._id)})`);
    const user = await msg.client.users.fetch(record.userId).catch(noop);
    if (user) await sendDm(user, dmEmbed(msg.guild, 'REASON', reason, record._id));
  }
});
