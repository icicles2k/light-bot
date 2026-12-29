import { Reminders, type Reminder } from '../../db/client.ts';
import { reply } from '../../lib/chat.ts';
import { command } from '../../lib/command.ts';
import { fail } from '../../lib/perms.ts';
import { shortId } from '../../lib/text.ts';
import { DAY, duration, parseDuration } from '../../lib/time.ts';
import { schedule } from '../../mod/reminders.ts';

export default command({
  level: 'all',
  aliases: ['remindme', 'reminder'], about: 'Reminds you later.', usage: '[duration] [text]',
  examples: ['2h check the lineup'], cooldown: 5,
  async run(msg, args) {
    const ms = parseDuration(args.next() ?? '') ?? fail('You must provide a valid duration (eg. `30m`, `2h`, `3d`).');
    if (ms > 365 * DAY) fail('A reminder can be at most a year away.');
    const text = args.rest(1000) || fail('What should I remind you about?');
    if ((await Reminders.countDocuments({ userId: msg.author.id })) >= 10) fail('You already have 10 reminders waiting.');
    const reminder: Reminder = { _id: shortId(), userId: msg.author.id, channelId: msg.channelId, text, at: new Date(Date.now() + ms) };
    await Reminders.insertOne(reminder);
    schedule(msg.client, reminder);
    await reply(msg, `I will remind you in ${duration(ms)}.`);
  }
});
