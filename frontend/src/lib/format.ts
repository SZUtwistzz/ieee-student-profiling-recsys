/** One decimal, rounded the way MySQL rounds a DECIMAL. toFixed alone turns 78.85 into 78.8. */
export const f1 = (n: number) => ((Math.sign(n) * Math.round(Math.abs(n) * 10 + 1e-9)) / 10).toFixed(1);
export const f2 = (n: number) => n.toFixed(2);
/** 0.45 reads as 45%, 0.425 as 42.5%. */
export const pct = (share: number) => `${Math.round(share * 1000) / 10}%`;
export const day = (at: string) => at.slice(0, 10);
export const minute = (at: string) => at.slice(0, 16);

const SEASON: Record<string, string> = { SPRING: '春', SUMMER: '夏', FALL: '秋' };
/** 2025-FALL reads as 2025 秋. */
export const termName = (code: string) => code.replace(/^(\d{4})-(\w+)$/, (_, year, s) => `${year} ${SEASON[s] ?? s}`);

/** "周明远(学业中心)" is stored as one string. The bracket repeats what the page already says. */
export const personName = (name: string) => name.replace(/\(.*\)/, '').trim();

const two = (n: number) => String(n).padStart(2, '0');
/** The clock on this computer, written the way the API writes a DATETIME. */
export const now = (at = new Date()) =>
  `${at.getFullYear()}-${two(at.getMonth() + 1)}-${two(at.getDate())} ${two(at.getHours())}:${two(at.getMinutes())}:${two(at.getSeconds())}`;

export const last = <T,>(xs: T[]): T | undefined => xs[xs.length - 1];
export const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
