import { env } from '../../config.ts';
import { CustomRoles } from '../../db/client.ts';
import { announce, remove, reply } from '../../lib/chat.ts';
import { command } from '../../lib/command.ts';
import { executor, fail, isAdmin } from '../../lib/perms.ts';

export default command({
  level: 'all',
  aliases: ['customrole'], about: 'Renames or recolours your custom role.', cooldown: 10,
  usage: '[name <text> | color <#hex>]', examples: ['name Galactico', 'color #ffd700', 'assign @user @role'],
  async run(msg, args) {
    const action = args.next()?.toLowerCase();
    const by = await executor(msg);
    const protectedRoles = new Set([...env.staffRoles, ...env.adminRoles, ...env.trialModRoles, env.eventBanRole]);

    if (action === 'assign') {
      if (!isAdmin(by)) return remove(msg);
      const member = await args.member('assign a custom role to');
      const role = msg.guild.roles.cache.get(args.id() ?? '') ?? fail('Mention the role to assign.');
      if (role.managed || role.id === msg.guildId || protectedRoles.has(role.id) || !role.editable) fail('That role cannot be a custom role.');
      await CustomRoles.updateOne({ _id: `${msg.guildId}:${member.id}` }, { $set: { roleId: role.id } }, { upsert: true });
      return announce(msg, `<@${member.id}> can now edit the **${role.name}** role.`);
    }

    const record = (await CustomRoles.findOne({ _id: `${msg.guildId}:${msg.author.id}` })) ?? fail('You do not have a custom role. Ask an admin to assign one.');
    const role = msg.guild.roles.cache.get(record.roleId) ?? fail('Your custom role no longer exists.');
    if (protectedRoles.has(role.id) || !role.editable) fail('I cannot edit that role.');
    const value = args.rest(100);
    if (action === 'name' && value) await role.setName(value, `Custom role edit by ${msg.author.username}`);
    else if ((action === 'color' || action === 'colour') && /^#?[0-9a-f]{6}$/i.test(value)) {
      await role.edit({ colors: { primaryColor: parseInt(value.replace('#', ''), 16) }, reason: `Custom role edit by ${msg.author.username}` });
    } else fail('Use `editcustomrole name <text>` or `editcustomrole color <#hex>`.');
    await reply(msg, 'Updated your custom role.');
  }
});
