import { announce, reply } from '../lib/chat.ts';
import { command } from '../lib/command.ts';
import { executor, fail } from '../lib/perms.ts';
import { code, newId, noop, pick } from '../lib/text.ts';

// {a} is the person running the command, {t} is the target.
export const line = (...lines: string[]) =>
  command({
    level: 'staff', about: 'Fun command.', usage: '<user>', cooldown: 30,
    async run(msg, args) {
      const target = args.done ? msg.author : await args.user();
      const content = pick(lines).replaceAll('{a}', `<@${msg.author.id}>`).replaceAll('{t}', `<@${target.id}>`);
      await msg.channel.send({ content, allowedMentions: { parse: [] } });
    }
  });

export const stamp = (past: string) =>
  command({
    level: 'staff', about: `Gets a member ${past}.`, usage: '[user]', cooldown: 900,
    async run(msg, args) {
      const by = await executor(msg);
      const member = await args.member();
      if (member.id === by.id) fail(`You cannot ${args.name} yourself.`);
      if (member.roles.highest.position > by.roles.highest.position) fail(`You cannot ${args.name} the superior overlords.`);
      await announce(msg, `**${member.user.username}** has been **${past}** | ${code(newId())}`);
    }
  });

export const animal = (url: string, read: (data: any) => string) =>
  command({
    level: 'staff', about: 'Sends a random animal picture.', cooldown: 10,
    async run(msg, args) {
      const image = await fetch(url, { signal: AbortSignal.timeout(4000) }).then((r) => r.json()).then(read).catch(noop);
      await reply(msg, image ?? fail(`No ${args.name}s available right now.`));
    }
  });
