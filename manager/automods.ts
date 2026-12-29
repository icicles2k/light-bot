import { getConfig, updateConfig } from '../../db/config.ts';
import { announce, remove } from '../../lib/chat.ts';
import { command } from '../../lib/command.ts';
import { Colors, embed, logAction } from '../../lib/embed.ts';
import { executor, fail, isAdmin } from '../../lib/perms.ts';
import { who } from '../../lib/text.ts';
import { MODULES, type Module } from '../../mod/detect.ts';

const ABOUT: Record<Module, string> = {
  duplicate: 'Duplicate messages', emoji: 'Excessive emojis', walltext: 'Walls of text', words: 'Severe and filtered words',
  spam: 'Message bursts', mentions: 'Mention spam', caps: 'Excessive capital letters', invisible: 'Zalgo and invisible characters',
  scam: 'Scam messages and look-alike domains', links: 'Links that are not on the allow list'
};

export default command({
  level: 'staff', aliases: ['automod'], about: 'Shows or toggles the automod modules.',
  usage: '<module> <on|off>', examples: ['', 'caps off'],
  async run(msg, args) {
    if (args.done) {
      const { disabled, linkFilter } = await getConfig(msg.guildId);
      const lines = MODULES.map((m) => `${(m === 'links' ? linkFilter : !disabled.includes(m)) ? '🟢' : '🔴'} **${m}**: ${ABOUT[m]}`);
      return msg.channel.send({ embeds: [embed({ color: Colors.info, title: 'Automod modules', description: lines.join('\n') })] });
    }
    if (!isAdmin(await executor(msg))) return remove(msg);
    const name = args.next()!.toLowerCase() as Module;
    if (!MODULES.includes(name)) fail(`Unknown module. Choose from: ${MODULES.join(', ')}.`);
    const state = args.next()?.toLowerCase() ?? '';
    if (!['on', 'off', 'enable', 'disable'].includes(state)) fail('Say `on` or `off`.');
    const on = state === 'on' || state === 'enable';
    await updateConfig(msg.guildId, name === 'links' ? { $set: { linkFilter: on } } : on ? { $pull: { disabled: name } } : { $addToSet: { disabled: name } });
    await announce(msg, `Automod module **${name}** is now **${on ? 'on' : 'off'}**.`);
    void logAction(msg.guild, `Automod Module ${on ? 'Enabled' : 'Disabled'}`, [['Module', name, true], ['Changed by', who(msg.author.id), true]]);
  }
});
