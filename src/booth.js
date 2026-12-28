// Booth kiosk helpers (pure, unit-tested).
export const KIOSK_IDLE_MS = 45000;
export const ATTRACT_MS = 2500;

export function isKiosk(search) {
  return new URLSearchParams(search || '').get('kiosk') === '1';
}

// Local calendar day, e.g. "2026-12-23".
export function boardDay(date) {
  const p = n => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}`;
}

export function needsReset(storedDay, now) {
  return storedDay !== boardDay(now);
}

export function msUntilMidnight(now) {
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0, 0);
  return next - now;
}

export function attractIndex(tick, n) {
  return ((tick % n) + n) % n;
}

// Booth numbers for the second screen: rounds, how often the AI won, top hero.
// Counts only. No names, no device or visitor data.
export const emptyTally = () => ({ rounds: 0, wins: 0, picks: {} });
export function addRound(tally, blue, won) {
  const t = { ...emptyTally(), ...tally, picks: { ...(tally?.picks ?? {}) } };
  t.rounds += 1; if (won) t.wins += 1;
  for (const id of blue) t.picks[id] = (t.picks[id] ?? 0) + 1;
  return t;
}
export function tallySummary(t) {
  if (!t?.rounds) return null;
  const top = Object.entries(t.picks).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
  return { rounds: t.rounds, beatRate: Math.round(100 * t.wins / t.rounds), topHero: top?.[0] ?? null };
}
