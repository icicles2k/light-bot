import { command } from '../lib/command.ts';
import { assertCanModerate, executor } from '../lib/perms.ts';
import { HOUR } from '../lib/time.ts';
import { muteMember } from '../mod/actions.ts';

export const muteFor = (hours: number) =>
  command({
    level: 'staff', about: `Mutes a target for ${hours} hours.`, usage: '[user] [reason]',
    async run(msg, args) {
      const member = await args.member('mute');
      assertCanModerate(await executor(msg), member, 'mute', 'moderatable');
      await muteMember(msg, member, hours * HOUR, args.reason());
    }
  });
