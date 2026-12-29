import type { GuildMember, Message, User } from 'discord.js';
import { fail, fetchMember } from './perms.ts';
import { noop } from './text.ts';

export const USER_ID = /^(?:<@!?)?(\d{17,20})>?$/;

export class Args {
  name: string;
  msg: Message<true>;
  text: string;
  flags = new Set<string>();

  constructor(msg: Message<true>, name: string, text: string, allowed: string[] = []) {
    this.msg = msg;
    this.name = name;
    this.text = allowed.length
      ? text.replace(/(?<=^|\s)(?:--|—|-)([a-z]+)(?=\s|$)/gi, (match, flag: string) => {
          if (!allowed.includes(flag.toLowerCase())) return match;
          this.flags.add(flag.toLowerCase());
          return '';
        })
      : text;
    this.text = this.text.trim();
  }

  get done() {
    return !this.text;
  }
  peek() {
    return this.text.match(/^\S+/)?.[0];
  }
  next() {
    const token = this.peek();
    if (token) this.text = this.text.slice(token.length).trim();
    return token;
  }
  rest(max = 500) {
    const text = this.text;
    this.text = '';
    if (text.length > max) fail('That text is too long.');
    return text;
  }
  reason() {
    return this.rest() || fail('You must provide a reason.');
  }
  id(pattern = /^(?:<(?:@[!&]?|#))?(\d{17,20})>?$/) {
    return this.peek()?.match(pattern)?.[1];
  }
  async user(verb = this.name): Promise<User> {
    if (this.done) fail(`You must provide a target to ${verb}.`);
    const id = this.id(USER_ID);
    this.next();
    const user = id ? await this.msg.client.users.fetch(id).catch(noop) : null;
    return user ?? fail('You must provide a valid target.');
  }
  async member(verb = this.name): Promise<GuildMember> {
    const user = await this.user(verb);
    return (await fetchMember(this.msg.guild, user.id)) ?? fail('You must provide a valid ID as the member may not be in the server.');
  }
}

