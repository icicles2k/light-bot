import { command } from '../../lib/command.ts';
import { embed, type Row } from '../../lib/embed.ts';
import { executor, isStaff } from '../../lib/perms.ts';
import { truncate, unix } from '../../lib/text.ts';
import { findAlts } from '../../mod/records.ts';

export default command({
  level: 'all',
  aliases: ['ui'], about: 'Returns detailed information on a user.', usage: '<user>',
  async run(msg, args) {
    const member = args.done ? await executor(msg) : await args.member('look up');
    const { user } = member;
    const roles = member.roles.cache.filter((r) => r.id !== msg.guildId).sort((a, b) => b.position - a.position).map(String).join(', ');
    // Alt links are moderation data, so only staff see them.
    const alts = isStaff(await executor(msg)) ? await findAlts(msg.guildId, member.id) : [];
    const gap: Row = ['\u200B', '\u200B', true];
    await msg.channel.send({
      embeds: [embed({
        color: member.roles.highest.colors.primaryColor,
        author: { name: user.username, iconURL: user.displayAvatarURL() },
        thumbnail: user.displayAvatarURL(),
        description: `<@${member.id}>`,
        rows: [
          ['Username', user.username, true], ['ID', member.id, true], gap,
          ['Creation Date', `<t:${unix(user.createdTimestamp)}:F>`, true],
          ['Server Join Date', member.joinedTimestamp ? `<t:${unix(member.joinedTimestamp)}:F>` : 'Unknown', true], gap,
          ['Roles', truncate(roles, 1024) || 'No roles found.'],
          ['Alts', alts.map((id) => `<@${id}>`).join(', ')]
        ]
      })],
      allowedMentions: { parse: [] }
    });
  }
});
