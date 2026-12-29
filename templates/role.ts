import { command } from '../lib/command.ts';
import { announce } from '../lib/chat.ts';
import { logAction } from '../lib/embed.ts';
import { assertCanModerate, executor, fail } from '../lib/perms.ts';
import { who } from '../lib/text.ts';

export function roleChange(adding: boolean, aliases: string[] = []) {
  const verb = adding ? 'add' : 'remove';
  return command({
    level: 'staff', aliases, about: adding ? 'Adds a role to a user.' : 'Removes a role from a user.', usage: '[user] [role]',
    async run(msg, args) {
      const by = await executor(msg);
      const member = await args.member(`${verb} a role on`);
      assertCanModerate(by, member, `${verb} a role on`, 'manageable', true);
      if (args.done) fail(`You must provide a role to ${verb}.`);
      const id = args.id();
      const query = args.rest().toLowerCase();
      const role = (id ? msg.guild.roles.cache.get(id) : msg.guild.roles.cache.find((r) => r.name.toLowerCase() === query)) ?? fail('I cannot find that role.');
      if (role.id === msg.guildId || role.managed) fail(`You cannot ${verb} this role.`);
      if (member.roles.cache.has(role.id) === adding) fail(`This user ${adding ? 'already has' : 'does not have'} the **${role.name}** role.`);
      if (by.id !== msg.guild.ownerId && role.position >= by.roles.highest.position) fail(`You cannot ${verb} this role due to hierarchy issues.`);
      if (!role.editable) fail(`I cannot ${verb} this role due to hierarchy issues.`);
      await member.roles[verb](role, `Role ${verb} by ${msg.author.username}`);
      await announce(msg, `${adding ? 'Added' : 'Removed'} the **${role.name}** role ${adding ? 'to' : 'from'} <@${member.id}>.`);
      void logAction(msg.guild, adding ? 'Role Added' : 'Role Removed', [
        ['User', who(member.id), true], ['Moderator', who(msg.author.id), true], ['Role', `<@&${role.id}> (${role.id})`]
      ]);
    }
  });
}
