import { command } from '../../lib/command.ts';
import { assertCanModerate, executor, fail } from '../../lib/perms.ts';
import { parseDuration } from '../../lib/time.ts';
import { muteMember } from '../../mod/actions.ts';

export default command({
  level: 'staff', aliases: ['m', 'shut', 'stfu', 'timeout'], about: 'Mutes a target.', usage: '[user] [duration] [reason]',
  examples: ['792168652563808306 6h 3 strikes'],
  async run(msg, args) {
    const member = await args.member('mute');
    assertCanModerate(await executor(msg), member, 'mute', 'moderatable');
    const input = args.next() ?? fail('You must provide a duration.');
    const ms = parseDuration(input) ?? fail('You must provide a valid duration (eg. `10s`, `30m`, `6h`, `2d`).');
    await muteMember(msg, member, ms, args.reason());
  }
});
