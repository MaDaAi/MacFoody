/** Money is always handled as integer cents. Never use floats for balances. */

export type Cents = number;

export function assertCents(v: number): Cents {
  if (!Number.isInteger(v)) throw new Error(`expected integer cents, got ${v}`);
  return v;
}

/** Parse a user-entered dollar string ("12", "12.5", "$1,234.56") into cents. */
export function parseDollars(input: string): Cents | null {
  const cleaned = input.trim().replace(/[$,\s]/g, "");
  const m = cleaned.match(/^(-)?(\d+)(?:\.(\d{0,2}))?$/);
  if (!m) return null;
  const cents = Number(m[2]) * 100 + Number((m[3] ?? "").padEnd(2, "0") || 0);
  return m[1] ? -cents : cents;
}

export function formatCents(cents: Cents | null | undefined, opts: { compact?: boolean } = {}): string {
  if (cents == null) return "—";
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(cents);
  const dollars = Math.floor(abs / 100);
  const rem = abs % 100;
  if (opts.compact && rem === 0) return `${sign}$${dollars.toLocaleString("en-CA")}`;
  return `${sign}$${dollars.toLocaleString("en-CA")}.${String(rem).padStart(2, "0")}`;
}

/** Split cents into two parts; the odd cent goes to the first part. */
export function splitHalf(cents: Cents): [Cents, Cents] {
  const second = Math.floor(cents / 2);
  return [cents - second, second];
}

/** Banker's-free percentage: round half up on integer cents. */
export function percentOf(cents: Cents, basisPoints: number): Cents {
  return Math.floor((cents * basisPoints + 5000) / 10000);
}

/** Divide cents across n days, rounding down so the plan never overspends. */
export function perDay(cents: Cents, days: number): Cents {
  if (days <= 0) return 0;
  return Math.floor(cents / days);
}
