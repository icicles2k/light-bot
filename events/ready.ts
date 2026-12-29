import { ActivityType, type Client } from 'discord.js';
import { afkMap } from '../db/afk.ts';
import { Infractions, redis, Reminders } from '../db/client.ts';
import { getConfig } from '../db/config.ts';
import { sendDm } from '../lib/chat.ts';
import { fetchMember } from '../lib/perms.ts';
import { duration, MINUTE } from '../lib/time.ts';
import { prune } from '../mod/detect.ts';
import { dmEmbed } from '../mod/embeds.ts';
import { schedule } from '../mod/reminders.ts';
import { report } from './report.ts';

const STATUSES = [
  'Playing Minecraft', 'Playing Roblox', 'Playing FM26', 'Watching over the server', 'Watching YouTube', 'Watching Netflix',
  'Watching The Middle', 'Listening to commands', 'Listening to Spotify', 'Listening to Playboi Carti', "Listening to ewosi's new music"
];

async function notifyEndedMutes(client: Client) {
  const due = await Infractions.find({ type: 'MUTE', endNotified: false, endsAt: { $lte: new Date() }, guildId: { $in: [...client.guilds.cache.keys()] } })
    .limit(50)
    .toArray();
  for (const record of due) {
    const guild = client.guilds.cache.get(record.guildId)!;
    const member = await fetchMember(guild, record.userId);
    if (member?.isCommunicationDisabled()) continue;
    const { modifiedCount } = await Infractions.updateOne({ _id: record._id, endNotified: false }, { $set: { endNotified: true } });
    if (modifiedCount && member) await sendDm(member.user, dmEmbed(guild, 'UNMUTE', '[Auto] Mute Cleared', record._id));
  }
}

async function announceReboot(client: Client) {
  const marker = await redis.getdel('reboot');
  if (!marker) return;
  const { channelId, startedAt } = JSON.parse(marker) as { channelId: string; startedAt: number };
  const channel = client.channels.cache.get(channelId);
  if (channel?.isSendable()) await channel.send(`Rebooted in ${duration(Date.now() - startedAt)}.`);
}

export function onReady(client: Client) {
  client.once('clientReady', async () => {
    console.log(`Logged in as ${client.user!.tag}.`);
    let status = 0;
    const rotate = () => client.user!.setActivity({ name: 'Custom Status', type: ActivityType.Custom, state: STATUSES[status++ % STATUSES.length] });
    rotate();
    setInterval(rotate, 30_000);

    const tick = () => {
      prune();
      void notifyEndedMutes(client).catch(report('Mute notifications'));
    };
    tick();
    setInterval(tick, MINUTE);

    announceReboot(client).catch(report('Reboot notice'));
    // Load every server's config and AFK list now, so the first message is already cached.
    await Promise.all(client.guilds.cache.map((guild) => Promise.all([getConfig(guild.id), afkMap(guild.id)]))).catch(report('Cache warm-up'));
    for (const reminder of await Reminders.find().toArray()) schedule(client, reminder);
  });
}
