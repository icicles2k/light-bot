import type { GuildBasedChannel } from 'discord.js';
import { Locks } from '../db/client.ts';
import { announce, reply, sendTemp } from '../lib/chat.ts';
import { command } from '../lib/command.ts';
import { embed, logAction, type Row } from '../lib/embed.ts';
import { locked } from '../lib/locked.ts';
import { fail } from '../lib/perms.ts';
import { chunk, code, noop, who } from '../lib/text.ts';
import { confirm } from '../lib/ui.ts';
import { isLockable, lockChannel, type Result, unlockChannel } from '../mod/channels.ts';

export function lockdown(unlocking: boolean) {
  const name = unlocking ? 'unlock' : 'lock';
  const Verb = unlocking ? 'Unlocked' : 'Locked';
  const change = unlocking ? unlockChannel : lockChannel;
  return command({
    level: 'staff', about: `${unlocking ? 'Unlocks' : 'Locks'} a channel or the server.`, flags: ['server'],
    usage: '<channel> <reason>', examples: ['', '#general raid', '--server raid'],
    async run(msg, args) {
      const { guild, author } = msg;
      const server = args.flags.has('server');
      const picked = server ? undefined : args.id(/^(?:<#)?(\d{17,20})>?$/);
      if (picked) args.next();
      const reason = args.rest();
      const audit = `${Verb} by ${author.username}${reason && `: ${reason}`}`.slice(0, 500);
      const notice = embed({
        author: msg.client,
        title: `${server ? 'Server' : 'Channel'} ${Verb}`,
        description: unlocking
          ? `${server ? 'The server' : 'This channel'} was unlocked by a staff member.`
          : `${server ? 'The server' : 'This channel'} was locked by a staff member, **you are not muted!** More information will be sent shortly.`,
        rows: [['Reason', reason || 'No reason']]
      });
      const log = (action: string, extra: Row) => logAction(guild, action, [['Moderator', who(author.id), true], extra, ['Reason', reason || 'No reason']]);

      if (!server) {
        const channel = picked ? guild.channels.cache.get(picked) : (msg.channel as GuildBasedChannel);
        if (!isLockable(channel)) return fail(`That channel cannot be ${name}ed.`);
        let result: Result = 'skipped';
        if (!(await locked(`lock:${channel.id}`, async () => (result = await change(channel, author.id, audit))))) fail('Already working on that channel.');
        if ((result as Result) === 'skipped') fail(unlocking ? 'That channel is not locked.' : 'That channel is already locked.');
        if ((result as Result) === 'failed') fail(`Failed to ${name} this channel.`);
        await channel.send({ embeds: [notice] }).catch(noop);
        await announce(msg, `${Verb} <#${channel.id}>.`);
        return log(`Channel ${Verb}`, ['Channel', `<#${channel.id}> (${channel.id})`, true]);
      }

      if (unlocking && !(await Locks.findOne({ guildId: guild.id }))) fail('No channels are locked.');
      const warning = unlocking ? 'This will unlock EVERY channel locked by this bot.' : 'The ENTIRE server will go on lockdown.';
      if (!(await confirm(msg, `${warning} Are you sure you want to continue?`))) return sendTemp(msg, 'Cancelled.');

      const counts = { done: 0, skipped: 0, failed: 0 };
      const ran = await locked(`lockdown:${guild.id}`, async () => {
        const status = await reply(msg, `${unlocking ? 'Unlocking' : 'Locking'} all channels..`);
        const channels = [...(await guild.channels.fetch()).values()].filter(isLockable);
        // Five at a time: much faster than one by one without piling into rate limits.
        for (const group of chunk(channels, 5)) {
          await Promise.all(group.map(async (channel) => {
            const result = await change(channel, author.id, audit);
            counts[result]++;
            if (result === 'done') await channel.send({ embeds: [notice] }).catch(noop);
          }));
        }
        if (unlocking) await Locks.deleteMany({ guildId: guild.id, _id: { $nin: channels.map((c) => c.id) } });
        await status.edit(counts.failed ? `${Verb} all channels except ${code(counts.failed)}. (Missing Permissions)` : `${Verb} all channels!`);
      });
      if (!ran) fail('Whoops! Double lockdown prevented.');
      await log(`Server ${Verb}`, ['Channels', code(counts.done), true]);
    }
  });
}
