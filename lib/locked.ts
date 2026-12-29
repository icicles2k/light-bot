// One process, so an in-memory guard is enough to stop double actions.
const held = new Set<string>();

export async function locked(key: string, fn: () => Promise<unknown>) {
  if (held.has(key)) return false;
  held.add(key);
  try {
    await fn();
    return true;
  } finally {
    held.delete(key);
  }
}
