import { Client, GatewayIntentBits, Options, Partials } from 'discord.js';
import { startApi } from './api.ts';
import { env } from './config.ts';
import { connect, disconnect } from './db/client.ts';
import { onLogs } from './events/logs.ts';
import { onMessages } from './events/messages.ts';
import { onReady } from './events/ready.ts';
import { report } from './events/report.ts';
import { lifecycle } from './lib/lifecycle.ts';
import { loadCommands } from './lib/loader.ts';

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers, GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent],
  partials: [Partials.Channel, Partials.Message],
  shards: 'auto',
  allowedMentions: { parse: ['users'], repliedUser: false },
  makeCache: Options.cacheWithLimits({
    ...Options.DefaultMakeCacheSettings,
    MessageManager: 100, ReactionManager: 0, PresenceManager: 0, VoiceStateManager: 0, GuildScheduledEventManager: 0,
    GuildInviteManager: 0, GuildStickerManager: 0, StageInstanceManager: 0
  })
});

onMessages(client);
onLogs(client);
onReady(client);
client.on('error', report('Client'));
process.on('unhandledRejection', report('Unhandled rejection'));

await Promise.all([connect(), loadCommands()]);
const server = env.apiKey ? startApi(client) : null;

async function close() {
  server?.close();
  server?.closeAllConnections();
  await client.destroy();
  await disconnect();
}

let stopping = false;
async function stop() {
  if (stopping) return;
  stopping = true;
  await close();
  process.exit(0);
}
process.once('SIGINT', stop);
process.once('SIGTERM', stop);

lifecycle.restart = async () => {
  await close();
  // Replaces this process with a fresh one. Windows has no execve, so there a supervisor (Docker, pm2) restarts it.
  if (process.platform !== 'win32' && process.execve) {
    process.execve(process.execPath, [process.execPath, ...process.execArgv, ...process.argv.slice(1)], process.env as Record<string, string>);
  }
  process.exit(1);
};

await client.login(env.token);
