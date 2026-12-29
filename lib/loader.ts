import { readdirSync } from 'node:fs';
import { add, type Spec } from './command.ts';

const root = new URL('../commands/', import.meta.url);

export async function loadCommands() {
  const files = readdirSync(root).flatMap((dir) => readdirSync(new URL(`${dir}/`, root)).map((file) => [dir, file]));
  const loaded = await Promise.all(files.map(async ([dir, file]) => {
    const { default: spec } = (await import(new URL(`${dir}/${file}`, root).href)) as { default: Spec };
    return { ...spec, name: file.slice(0, -3), group: dir[0].toUpperCase() + dir.slice(1) };
  }));
  loaded.forEach(add);
}
