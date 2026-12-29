import type { Client } from 'discord.js';
import { type Reminder, Reminders } from '../db/client.ts';
import { noop } from '../lib/text.ts';
import { DAY } from '../lib/time.ts';

export function schedule(client: Client, reminder: Reminder) {
  const wait = reminder.at.getTime() - Date.now();
  // Node timers max out near 24 days, so long reminders are armed in steps.
  if (wait > DAY) return void setTimeout(() => schedule(client, reminder), DAY);
  setTimeout(async () => {
    try {
      if (!(await Reminders.findOneAndDelete({ _id: reminder._id }))) return;
      const content = `<@${reminder.userId}>, reminder: ${reminder.text}`;
      const options = { content, allowedMentions: { users: [reminder.userId] } };
      const channel = await client.channels.fetch(reminder.channelId).catch(noop);
      const sent = channel?.isSendable() ? await channel.send(options).catch(noop) : null;
      if (!sent) await (await client.users.fetch(reminder.userId)).send(options).catch(noop);
    } catch (error) {
      console.error('Reminder failed:', error);
    }
  }, Math.max(wait, 0));
}
