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
