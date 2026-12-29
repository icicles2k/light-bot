import type { Guild, GuildMember, Message } from 'discord.js';
import { env } from '../config.ts';
import { noop } from './text.ts';

const has = (m: GuildMember, roles: string[]) => roles.some((id) => m.roles.cache.has(id));
export const isManager = (id: string) => env.owners.includes(id);
export const isAdmin = (m: GuildMember) => isManager(m.id) || has(m, env.adminRoles);
export const isStaff = (m: GuildMember) => isAdmin(m) || has(m, env.staffRoles) || has(m, env.trialModRoles);
export const isTrialMod = (m: GuildMember) => !isAdmin(m) && has(m, env.trialModRoles);

export const fetchMember = (guild: Guild, id: string) => guild.members.fetch(id).catch(noop);
export const executor = async (msg: Message<true>) => msg.member ?? (await msg.guild.members.fetch(msg.author.id));

export class Fail extends Error {}
export const fail = (message: string): never => {
  throw new Fail(message);
};

export function assertCanModerate(
  by: GuildMember, target: GuildMember, verb: string,
  capability?: 'moderatable' | 'manageable' | 'bannable' | 'kickable', allowBots = false
) {
  if (target.user.bot && !allowBots) fail(`You cannot ${verb} a bot.`);
  if (target.id === by.id) fail(`You cannot ${verb} yourself.`);
  if (target.id === target.guild.ownerId) fail(`You cannot ${verb} the owner of this server.`);
  if (by.id !== by.guild.ownerId && target.roles.highest.position >= by.roles.highest.position) {
    fail(`You cannot ${verb} this target because they're a staff member.`);
  }
  if (capability && !target[capability]) fail(`I cannot ${verb} this target.`);
}

