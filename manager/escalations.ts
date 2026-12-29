import { type Step } from '../../db/client.ts';
import { getConfig, updateConfig } from '../../db/config.ts';
import { announce, remove } from '../../lib/chat.ts';
import { command } from '../../lib/command.ts';
import { Colors, embed, logAction } from '../../lib/embed.ts';
import { executor, fail, isAdmin } from '../../lib/perms.ts';
import { who } from '../../lib/text.ts';
import { duration, MAX_TIMEOUT, parseDuration } from '../../lib/time.ts';

const describe = (s: Step) => `**${s.warns}** active warnings: ${s.action === 'MUTE' ? `mute for ${duration(s.duration ?? 0)}` : s.action.toLowerCase()}`;

export default command({
  level: 'staff', aliases: ['escalation', 'ladder'],
  about: 'Shows what happens when a member reaches a number of active warnings.', usage: '<add|remove>',
  examples: ['', 'add 3 mute 1h', 'add 5 kick', 'remove 3'],
  async run(msg, args) {
    const { guildId } = msg;
    const action = args.next()?.toLowerCase() ?? 'list';
    const { escalations } = await getConfig(guildId);
    if (action === 'list') {
      const text = [...escalations].sort((a, b) => a.warns - b.warns).map(describe).join('\n');
      return msg.channel.send({ embeds: [embed({ color: Colors.warning, title: 'Warning Ladder', description: text || 'The ladder is empty, so nothing happens automatically.' })] });
    }
    if (!isAdmin(await executor(msg))) return remove(msg);
    if (!['add', 'remove', 'rm'].includes(action)) fail('Use `add`, `remove`, or nothing to show the ladder.');
    const warns = Number(args.next());
    if (!Number.isInteger(warns) || warns < 1 || warns > 20) fail('Give a number of warnings from 1 to 20.');
    const others = escalations.filter((s) => s.warns !== warns);
    let text: string;
    if (action === 'add') {
      const type = args.next()?.toUpperCase();
      if (type !== 'MUTE' && type !== 'KICK' && type !== 'BAN') return fail('The punishment must be `mute`, `kick` or `ban`.');
      let ms: number | null = null;
      if (type === 'MUTE') {
        ms = parseDuration(args.next() ?? '') ?? fail('A mute needs a duration.');
        if (ms > MAX_TIMEOUT) fail('A mute can last at most 28 days.');
      }
      const step: Step = { warns, action: type, duration: ms };
      await updateConfig(guildId, { $set: { escalations: [...others, step] } });
      text = `Saved: ${describe(step)}.`;
    } else {
      if (others.length === escalations.length) fail(`There is no step for ${warns} warnings.`);
      await updateConfig(guildId, { $set: { escalations: others } });
      text = `Removed the step for **${warns}** warnings.`;
    }
    await announce(msg, text);
    void logAction(msg.guild, 'Warning Ladder Changed', [['Change', text], ['Changed by', who(msg.author.id)]]);
  }
});
