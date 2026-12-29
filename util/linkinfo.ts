import { remove } from '../../lib/chat.ts';
import { command } from '../../lib/command.ts';
import { Colors, embed } from '../../lib/embed.ts';
import { fail } from '../../lib/perms.ts';
import { truncate } from '../../lib/text.ts';
import { SCAM_DOMAINS } from '../../mod/detect.ts';
import { head } from '../../mod/net.ts';

export default command({
  level: 'staff', about: 'Follows a link without opening it and shows where it goes.', usage: '[url]', cooldown: 5,
  async run(msg, args) {
    const raw = args.next()?.replace(/^<|>$/g, '') ?? fail('You must provide a link.');
    let url: URL;
    try {
      url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    } catch {
      return fail('That is not a valid link.');
    }
    const hops = [url.href];
    let last: Awaited<ReturnType<typeof head>>;
    try {
      for (;;) {
        last = await head(url);
        const next = last.headers.location;
        if (last.status < 300 || last.status >= 400 || typeof next !== 'string' || hops.length > 5) break;
        url = new URL(next, url);
        hops.push(url.href);
      }
    } catch {
      return fail('I could not open that link safely.');
    }
    await remove(msg);
    const flagged = hops.some((hop) => SCAM_DOMAINS.some((pattern) => pattern.test(hop)));
    await msg.channel.send({ embeds: [embed({
      color: flagged ? Colors.danger : Colors.info,
      title: flagged ? 'Link info: looks like a scam' : 'Link info',
      rows: [
        ['Redirects', truncate(hops.map((hop) => `\`${hop.replaceAll('`', '%60')}\``).join('\n'), 1024)],
        ['Status', String(last.status), true],
        ['Type', String(last.headers['content-type'] ?? 'Unknown'), true],
        ['Server', String(last.headers.server ?? 'Unknown'), true]
      ]
    })] });
  }
});
