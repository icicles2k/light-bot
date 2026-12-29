import { historyView } from '../../templates/history.ts';

export default historyView('Shows a user\'s automod warnings.', { types: ['WARN'], automod: true });
