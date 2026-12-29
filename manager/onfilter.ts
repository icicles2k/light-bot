import { getConfig } from '../../db/config.ts';
import { command } from '../../lib/command.ts';
import { fail } from '../../lib/perms.ts';
import { paginate } from '../../lib/ui.ts';
import { spoilerPages } from '../../templates/lists.ts';

export default command({
  level: 'manager', aliases: ['filterlist', 'words'], about: 'Shows every word on the filter.',
  async run(msg) {
    const { severe, filtered } = await getConfig(msg.guildId);
    const pages = [...spoilerPages('Severe', severe), ...spoilerPages('Filtered', filtered)];
    if (!pages.length) fail('The filter list is empty.');
    await paginate(msg, pages);
  }
});
