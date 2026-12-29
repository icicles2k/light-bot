import { animal } from '../../templates/fun.ts';

export default animal('https://dog.ceo/api/breeds/image/random', (d) => d.message);
