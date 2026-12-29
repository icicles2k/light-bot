import { ButtonStyle, ComponentType } from 'discord.js';
import { command } from '../../lib/command.ts';
import { chunk, noop } from '../../lib/text.ts';
import { button, row } from '../../lib/ui.ts';
import { winner, botMove, pickOpponent } from '../../mod/board.ts';

export default command({
  level: 'all',
  aliases: ['ttt'], about: 'Tic-tac-toe against a member or the bot.', usage: '<user>', cooldown: 5,
  async run(msg, args) {
    const other = await pickOpponent(msg, args.id(/^(?:<@!?)?(\d{17,20})>?$/));
    const players = [msg.author.id, other.id];
    const board: string[] = Array(9).fill('');
    let turn = 0;
    const over = () => !!winner(board) || board.every(Boolean);
    const view = (ended = over()) => ({
      content: winner(board) ? `<@${players[turn ^ 1]}> wins!` : board.every(Boolean) ? "It's a draw!" : ended ? 'The game timed out.' : `<@${players[turn]}>'s turn (${'XO'[turn]})`,
      components: chunk(board.map((v, i) => button(String(i), v || '\u200b', v === 'X' ? ButtonStyle.Primary : v === 'O' ? ButtonStyle.Danger : ButtonStyle.Secondary, ended || !!v)), 3)
        .map((line) => row(...line)),
      allowedMentions: { parse: [] }
    });
    const game = await msg.channel.send(view());
    const collector = game.createMessageComponentCollector({ componentType: ComponentType.Button, idle: 60_000 });
    collector.on('collect', async (i) => {
      if (i.user.id !== players[turn]) return void i.reply({ content: 'It is not your turn.', flags: 'Ephemeral' }).catch(noop);
      const spot = Number(i.customId);
      if (board[spot] || over()) return void i.deferUpdate().catch(noop);
      board[spot] = 'XO'[turn];
      turn ^= 1;
      if (!over() && players[turn] === msg.client.user.id) {
        board[botMove(board)] = 'O';
        turn ^= 1;
      }
      await i.update(view()).catch(noop);
      if (over()) collector.stop('done');
    });
    collector.on('end', (_, why) => {
      if (why !== 'done') void game.edit(view(true)).catch(noop);
    });
  }
});
