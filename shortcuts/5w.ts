import { historyView } from '../../templates/history.ts';

export default historyView('Shows a user\'s 5 latest warnings.', { types: ['WARN'], latest: 5 });
