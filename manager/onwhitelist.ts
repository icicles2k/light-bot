import { getConfig } from '../../db/config.ts';
import { command } from '../../lib/command.ts';
import { fail } from '../../lib/perms.ts';
import { paginate } from '../../lib/ui.ts';
import { spoilerPages } from '../../templates/lists.ts';

export default command({
  level: 'staff', aliases: ['allowedlinks'], about: 'Shows every allowed link.',
  async run(msg) {
    const pages = spoilerPages('Allowed links', (await getConfig(msg.guildId)).links ?? []);
    if (!pages.length) fail('There are no allowed links yet.');
    await paginate(msg, pages);
  }
});
