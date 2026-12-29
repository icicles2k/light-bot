import { command } from '../lib/command.ts';
import { announce, remove, sendTemp } from '../lib/chat.ts';
import { fail, isManager } from '../lib/perms.ts';
import { plural, shortId } from '../lib/text.ts';
import { confirm } from '../lib/ui.ts';
import type { Kind } from './kinds.ts';

// Managers add directly; everyone else's entry waits for approval.
export const suggest = (kind: Kind) =>
  command({
    level: 'staff', about: `Adds a ${kind.noun} to the ${kind.list}.`, usage: `[${kind.noun}]`, flags: kind.noun === 'word' ? ['severe'] : [],
    async run(msg, args) {
      const { noun, list } = kind;
      const severe = args.flags.has('severe');
      const value = kind.parse(args);
      await remove(msg);
      const { guildId, author } = msg;
      if (await kind.has(guildId, value)) fail(`That ${noun} is already on the ${list}.`);
      if (isManager(author.id)) {
        await kind.add(guildId, value, severe);
        return sendTemp(msg, `Added ${noun} to the ${list}.`, 5000);
      }
      if (await kind.pending.findOne({ guildId, [noun]: value })) fail(`That ${noun} is already on the whitelist.`);
      const _id = shortId();
      await kind.pending.insertOne({ _id, guildId, [noun]: value, severe, suggestedBy: author.id, createdAt: new Date() });
      await sendTemp(msg, `Added ${noun} to the whitelist. (${_id})`, 5000);
    }
  });

export const drop = (kind: Kind, aliases: string[]) =>
  command({
    level: 'manager', aliases, about: `Removes a ${kind.noun} from the ${kind.list}.`, usage: `[${kind.noun}]`,
    async run(msg, args) {
      const value = kind.parse(args);
      await remove(msg);
      if (!(await kind.has(msg.guildId, value))) fail(`That ${kind.noun} is not on the ${kind.list}.`);
      await kind.remove(msg.guildId, value);
      await sendTemp(msg, `Removed ${kind.noun} from the ${kind.list}.`, 5000);
    }
  });

export function review(kind: Kind, approve: boolean, all = false) {
  const { noun } = kind;
  const verb = approve ? 'Approve' : 'Deny';
  return command({
    level: 'admin', about: `${verb}s ${all ? `every suggested ${noun}` : `a suggested ${noun}`}.`, usage: all ? '' : '[id]',
    async run(msg, args) {
      const { guildId } = msg;
      const id = all ? null : (args.next() ?? fail(`You must provide the ID of the ${noun}.`));
      const entries = await kind.pending.find({ guildId, ...(id && { _id: id.toUpperCase() }) }).toArray();
      if (!entries.length) fail(all ? `There are no ${noun}s on the whitelist.` : `No ${noun} was found with that ID.`);
      if (all && !(await confirm(msg, `${verb} all ${plural(entries.length, `suggested ${noun}`)}?`))) return sendTemp(msg, 'Cancelled.');
      if (approve) {
        for (const entry of entries) {
          const value = entry[noun]!;
          if (!(await kind.has(guildId, value))) await kind.add(guildId, value, entry.severe);
        }
      }
      await kind.pending.deleteMany({ _id: { $in: entries.map((e) => e._id) } });
      await announce(msg, `${approve ? 'Approved' : 'Denied'} ${plural(entries.length, noun)}.`);
    }
  });
}
