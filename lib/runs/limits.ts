export const DAY_MS = 24 * 60 * 60_000;
export const limit = (name: string, fallback: number) => Number(process.env[name]) || fallback;
