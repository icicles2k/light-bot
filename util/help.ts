import { env } from '../../config.ts';
import { command, commands, find } from '../../lib/command.ts';
import { Colors, embed, type Row } from '../../lib/embed.ts';
import { executor, fail, isStaff } from '../../lib/perms.ts';

const GROUPS = ['Events', 'Util', 'Fun', 'Manager', 'Moderation', 'Alts', 'Shortcuts', 'Minigames', 'Reminders', 'Lockdowns', 'Afk'];

export default command({
  level: 'all',
  about: 'Shows all available commands.', usage: '<command>',
  async run(msg, args) {
    const staff = isStaff(await executor(msg));
    const visible = commands.filter((c) => staff || (c.level === 'all' && c.name !== 'warnings'));
    if (args.done) {
      const rows = GROUPS.map((group): Row => {
        const names = visible.filter((c) => c.group === group).map((c) => `\`${c.name}\``).sort();
        return [`${group} (${names.length})`, names.join(', ')];
      });
      return msg.channel.send({ embeds: [embed({
        color: Colors.info, author: msg.client, title: `Commands (${visible.length})`, rows,
        footer: `Run "${env.prefix}help <command>" for information on a specific command.`
      })] });
    }
    const target = find(args.next()!);
    if (!target || !visible.includes(target)) return fail('This command does not exist.');
    const prefixed = (lines: string[]) => lines.map((line) => `${env.prefix}${target.name} ${line}`.trim()).join('\n');
    await msg.channel.send({ embeds: [embed({
      author: msg.client, title: env.prefix + target.name, description: target.about,
      rows: [
        ['Flags', target.flags?.map((f) => `--${f}`).join(', ')],
        ['Usage', prefixed([target.usage ?? ''])],
        ['Examples', target.examples && prefixed(target.examples)],
        ['Aliases', target.aliases?.join(', ')],
        ['Cooldown', target.cooldown ? `${target.cooldown} seconds` : null]
      ]
    })] });
  }
});
