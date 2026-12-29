import { command } from '../../lib/command.ts';
import { infractionEmbed } from '../../mod/embeds.ts';
import { findCase } from '../../mod/records.ts';

export default command({
  level: 'staff', aliases: ['infractioninfo', 'punishinfo', 'caseinfo'], about: 'Shows the details of an infraction.', usage: '[id]',
  async run(msg, args) {
    await msg.channel.send({ embeds: [infractionEmbed(await findCase(msg, args), 'F')] });
  }
});
