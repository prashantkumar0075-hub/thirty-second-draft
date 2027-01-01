import { HEROES } from './heroes.js';
const knownHeroes = new Set(HEROES.map(h => h.id));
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

export function resetDailyData(storage, keys, now) {
  let storedDay = null;
  try { storedDay = storage?.getItem(keys.day) ?? null; } catch { /* ignore */ }
  if (!needsReset(storedDay, now)) return false;

  for (const key of [keys.board, keys.tally, keys.champion]) {
    try { storage?.removeItem(key); } catch { /* ignore */ }
  }
  try { storage?.setItem(keys.day, boardDay(now)); } catch { /* ignore */ }
  return true;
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

// Persisted browser state is optional. Old, corrupt, or unavailable storage
// must never prevent a judge from starting a new round or viewing the board.
export function cleanBoard(raw) {
  if (!Array.isArray(raw)) return [];
  return raw.filter(e => e && typeof e.name === 'string' && e.name.trim() &&
    e.name.length <= 14 && Number.isSafeInteger(e.score) && e.score >= 0 &&
    Number.isSafeInteger(e.at) && e.at >= 0)
    .map(({name, score, at}) => ({name, score, at}))
    .sort((a, b) => b.score - a.score || a.at - b.at).slice(0, 10);
}
export function cleanTally(raw) {
  if (!raw || !Number.isSafeInteger(raw.rounds) || raw.rounds < 1 ||
    !Number.isSafeInteger(raw.wins) || raw.wins < 0 || raw.wins > raw.rounds ||
    !raw.picks || typeof raw.picks !== 'object' || Array.isArray(raw.picks)) return null;
  const rows = Object.entries(raw.picks);
  if (!rows.length || rows.some(([id, n]) => !knownHeroes.has(id) ||
    !Number.isSafeInteger(n) || n < 1 || n > raw.rounds)) return null;
  return {rounds:raw.rounds, wins:raw.wins, picks:Object.fromEntries(rows)};
}
