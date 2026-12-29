import { animal } from '../../templates/fun.ts';

export default animal('https://api.thecatapi.com/v1/images/search', (d) => d[0].url);
