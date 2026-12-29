import { announce } from '../../lib/chat.ts';
import { command } from '../../lib/command.ts';
import { logAction } from '../../lib/embed.ts';
import { fail, fetchMember } from '../../lib/perms.ts';
import { noop, truncate, who } from '../../lib/text.ts';
import { findAlts, linkAlts } from '../../mod/records.ts';

export default command({
  level: 'staff', aliases: ['alts'], about: 'Links an alt to a target, or lists their alts.', usage: '[user] <alt>',
  async run(msg, args) {
    const { guild } = msg;
    const user = await args.user('look up the alts of');
    if (!args.done) {
      const other = await args.user('link');
      if (other.id === user.id) fail('You cannot link an account to itself.');
      if (!(await linkAlts(guild.id, user.id, other.id))) fail('Those accounts are already linked.');
      await announce(msg, `Linked <@${other.id}> to <@${user.id}> as an alt.`);
      return logAction(guild, 'Account Linked', [['User', who(user.id)], ['Alt', who(other.id)], ['Moderator', who(msg.author.id)]]);
    }
    const alts = await findAlts(guild.id, user.id);
    if (!alts.length) fail(`<@${user.id}> has no alt accounts linked.`);
    const lines = await Promise.all(alts.map(async (id) => {
      const status = (await fetchMember(guild, id)) ? 'in server' : (await guild.bans.fetch({ user: id, force: true }).catch(noop)) ? 'banned' : 'not in server';
      return `<@${id}> (\`${id}\`): ${status}`;
    }));
    await msg.channel.send({ content: truncate(`Alts of <@${user.id}>:\n-# ${lines.join(', ')}`, 2000), allowedMentions: { parse: [] } });
  }
});
