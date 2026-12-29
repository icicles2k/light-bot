import { animal } from '../../templates/fun.ts';

export default animal('https://random-d.uk/api/v2/random', (d) => d.url);
