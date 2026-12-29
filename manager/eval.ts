import { inspect } from 'node:util';
import { env } from '../../config.ts';
import { command } from '../../lib/command.ts';
import { fail } from '../../lib/perms.ts';
import { noop, truncate } from '../../lib/text.ts';
import * as db from '../../db/client.ts';

const AsyncFunction = (async () => {}).constructor as new (...args: string[]) => (...values: unknown[]) => Promise<unknown>;

export default command({
  level: 'manager', flags: ['async'], about: 'Evaluates JavaScript.', usage: '[--async] [code]',
  async run(msg, args) {
    const source = args.rest(4000).replace(/^```(?:js|javascript|ts)?\n?/i, '').replace(/```$/, '').trim();
    if (!source) fail('You must provide some code to run.');
    const start = performance.now();
    let output: string;
    let title = '**Result**';
    try {
      const run = new AsyncFunction('message', 'client', 'db', args.flags.has('async') ? source : `return (${source});`);
      const result = await run(msg, msg.client, db);
      output = typeof result === 'string' ? result : inspect(result, { depth: 1, maxArrayLength: 20 });
    } catch (error) {
      title = '**Error**';
      output = String(error);
    }
    for (const secret of [env.token, env.mongoUrl, env.redisUrl, env.apiKey]) if (secret) output = output.replaceAll(secret, '[redacted]');
    const shown = truncate(output.replace(/```/g, '`\u200b``'), 1800) || 'undefined';
    await msg.channel.send({ content: `${title} (${(performance.now() - start).toFixed(1)}ms)\n\`\`\`js\n${shown}\n\`\`\``, allowedMentions: { parse: [] } }).catch(noop);
  }
});
