import { ComponentType } from 'discord.js';
import { command } from '../../lib/command.ts';
import { noop } from '../../lib/text.ts';
import { button, row } from '../../lib/ui.ts';
import { pickOpponent } from '../../mod/board.ts';

const BEATS: Record<string, string> = { rock: 'scissors', paper: 'rock', scissors: 'paper' };

export default command({
  level: 'all',
  about: 'Rock, paper, scissors against a member or the bot.', usage: '<user>', cooldown: 5,
  async run(msg, args) {
    const other = await pickOpponent(msg, args.id(/^(?:<@!?)?(\d{17,20})>?$/));
    const players = [msg.author.id, other.id];
    const picks = new Map<string, string>();
    if (other.id === msg.client.user.id) picks.set(other.id, Object.keys(BEATS)[Math.floor(Math.random() * 3)]);
    const game = await msg.channel.send({
      content: `<@${players[0]}> vs <@${players[1]}>: make your pick.`,
      components: [row(...Object.keys(BEATS).map((pick) => button(pick, pick[0].toUpperCase() + pick.slice(1))))],
      allowedMentions: { users: [other.id] }
    });
    const collector = game.createMessageComponentCollector({ componentType: ComponentType.Button, time: 60_000 });
    collector.on('collect', async (i) => {
      if (!players.includes(i.user.id)) return void i.reply({ content: 'This is not your game.', flags: 'Ephemeral' }).catch(noop);
      picks.set(i.user.id, i.customId);
      await i.reply({ content: `You picked ${i.customId}.`, flags: 'Ephemeral' }).catch(noop);
      if (picks.size === 2) collector.stop('done');
    });
    collector.on('end', () => {
      const [a, b] = players.map((id) => picks.get(id));
      const result = !a || !b ? 'The game timed out.'
        : `<@${players[0]}> picked **${a}**, <@${players[1]}> picked **${b}**. ${a === b ? "It's a draw!" : `<@${players[BEATS[a] === b ? 0 : 1]}> wins!`}`;
      void game.edit({ content: result, components: [], allowedMentions: { parse: [] } }).catch(noop);
    });
  }
});
