import { remove } from '../../lib/chat.ts';
import { command } from '../../lib/command.ts';
import { embed } from '../../lib/embed.ts';
import { fail } from '../../lib/perms.ts';
import { isPublicIp } from '../../mod/net.ts';

export default command({
  level: 'staff', about: 'Shows the rough location and network of a public IP address.', usage: '[ip]', cooldown: 5,
  async run(msg, args) {
    const ip = args.next() ?? '';
    if (!isPublicIp(ip)) fail('You must provide a public IP address.');
    await remove(msg);
    const data = (await (await fetch(`https://ipwho.is/${encodeURIComponent(ip)}`, { signal: AbortSignal.timeout(5000) })).json()) as {
      success: boolean; country?: string; region?: string; city?: string; connection?: { isp?: string; asn?: number }; timezone?: { id?: string };
    };
    if (!data.success) fail('No information was found for that address.');
    await msg.channel.send({ embeds: [embed({ title: ip, rows: [
      ['Country', data.country, true], ['Region', data.region, true], ['City', data.city, true],
      ['ISP', data.connection?.isp, true], ['ASN', data.connection?.asn ? `AS${data.connection.asn}` : null, true], ['Timezone', data.timezone?.id, true]
    ] })] });
  }
});
