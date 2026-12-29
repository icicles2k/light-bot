export const report = (what: string) => (error: unknown) => console.error(`${what} failed:`, error);
