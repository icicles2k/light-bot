import { PermissionFlagsBits } from 'discord.js';
import { remove, sendTemp } from '../../lib/chat.ts';
import { command } from '../../lib/command.ts';
import { logAction } from '../../lib/embed.ts';
import { executor, fail } from '../../lib/perms.ts';
import { code, plural, who } from '../../lib/text.ts';
import { DAY } from '../../lib/time.ts';

export default command({
  level: 'staff', aliases: ['clear', 'prune'], about: 'Deletes messages in a channel.', usage: '[amount] <channel> <user>',
  async run(msg, args) {
    const { guild, author } = msg;
    const amount = Number(args.next() ?? fail('You must provide a number of messages to delete.'));
    if (!Number.isInteger(amount) || amount < 1 || amount > 100) fail('You can delete between 1 and 100 messages.');
    const channelId = args.id(/^<#(\d{17,20})>$/) ?? (guild.channels.cache.has(args.peek() ?? '') ? args.peek() : undefined);
    if (channelId) args.next();
    const channel = channelId ? guild.channels.cache.get(channelId) : msg.channel;
    const userId = args.done ? null : (args.id(/^(?:<@!?)?(\d{17,20})>?$/) ?? fail('Invalid user ID.'));

    if (!channel || !('bulkDelete' in channel)) return fail('I cannot delete messages in that channel.');
    if (!channel.permissionsFor(await executor(msg))?.has(PermissionFlagsBits.ViewChannel)) fail('You cannot view that channel.');
    const me = guild.members.me ?? (await guild.members.fetchMe());
    if (!channel.permissionsFor(me)?.has(['ViewChannel', 'ReadMessageHistory', 'ManageMessages'])) fail('I do not have permission to delete messages.');

    await remove(msg);
    const cutoff = Date.now() - 14 * DAY + 60_000; // Discord cannot bulk delete older messages
    const found = (await channel.messages.fetch({ limit: 100 }))
      .filter((m) => m.id !== msg.id && !m.pinned && m.createdTimestamp > cutoff && (!userId || m.author.id === userId))
      .first(amount);
    if (!found.length) fail('There are no messages for me to delete.');
    const { size } = await channel.bulkDelete(found, true);
    await sendTemp(msg, `Deleted ${plural(size, 'message')} in <#${channel.id}>.`);
    void logAction(guild, 'Messages Purged', [
      ['Moderator', who(author.id), true], ['Channel', `<#${channel.id}> (${channel.id})`, true], ['Messages', code(size)]
    ]);
  }
});
