import { version as djsVersion } from 'discord.js';
import { readFileSync } from 'node:fs';
import { Infractions } from '../../db/client.ts';
import { command } from '../../lib/command.ts';
import { duration } from '../../lib/time.ts';

const { version } = JSON.parse(readFileSync(new URL('../../../package.json', import.meta.url), 'utf8')) as { version: string };

export default command({
  level: 'staff', about: "Shows the bot's statistics.",
  async run(msg) {
    const { client, guild } = msg;
    const stats = {
      uptime: duration(client.uptime),
      ping: `${Math.round(client.ws.ping)}ms`,
      memory: `${Math.round(process.memoryUsage().rss / 1024 / 1024)} MB`,
      totalGuilds: client.guilds.cache.size,
      totalPunishments: await Infractions.countDocuments({ guildId: guild.id, type: { $in: ['WARN', 'MUTE', 'KICK', 'FILESTRIKE', 'BAN'] } }),
      botVersion: `v${version}`,
      nodeVersion: process.version,
      discordJsVersion: `v${djsVersion}`
    };
    await msg.channel.send(`\`\`\`json\n${JSON.stringify(stats, null, 2)}\n\`\`\``);
  }
});
