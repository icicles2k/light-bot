import { Infractions, redis } from '../../db/client.ts';
import { command } from '../../lib/command.ts';

export default command({
  level: 'staff', about: 'Returns the latency of Discord, MongoDB and Redis.',
  async run(msg) {
    const time = async (job: () => Promise<unknown>) => {
      const start = performance.now();
      try {
        await job();
        return `${Math.round(performance.now() - start)}ms`;
      } catch {
        return 'unreachable';
      }
    };
    const start = performance.now();
    const sent = await msg.channel.send('Pinging...');
    const trip = Math.round(performance.now() - start);
    const [mongo, cache] = await Promise.all([time(() => Infractions.findOne({}, { projection: { _id: 1 } })), time(() => redis.ping())]);
    await sent.edit(`Pong! (trip took **${trip}ms**) (gateway latency: **${Math.round(msg.client.ws.ping)}ms**) (MongoDB: **${mongo}**) (Redis: **${cache}**)`);
  }
});
