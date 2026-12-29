import type { GuildMember, Message, User } from 'discord.js';
import { fail, fetchMember } from '../lib/perms.ts';

async function opponentFor(msg: Message<true>, target: GuildMember | null): Promise<User> {
  if (!target) return msg.client.user;
  if (target.id === msg.author.id) fail('You cannot play against yourself.');
  if (target.user.bot && target.id !== msg.client.user.id) fail('You cannot play against another bot.');
  return target.user;
}
export const pickOpponent = async (msg: Message<true>, id?: string) => opponentFor(msg, id ? ((await fetchMember(msg.guild, id)) ?? fail('That member is not in the server.')) : null);

const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
export const winner = (board: string[]) => LINES.find(([a, b, c]) => board[a] && board[a] === board[b] && board[a] === board[c])?.map((i) => board[i])[0];

// Win if possible, otherwise block, otherwise take the centre or a random square.
export function botMove(board: string[]) {
  const free = board.flatMap((v, i) => (v ? [] : [i]));
  for (const mark of ['O', 'X']) {
    const spot = free.find((i) => winner(board.with(i, mark)));
    if (spot !== undefined) return spot;
  }
  return free.includes(4) ? 4 : free[Math.floor(Math.random() * free.length)];
}
