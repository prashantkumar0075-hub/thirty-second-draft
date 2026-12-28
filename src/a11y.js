// Keyboard and screen-reader helpers (pure, unit-tested).
// Keys 1-9, 0, -, = map to the 12 heroes in roster order.
export const HERO_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '='];

export function heroIndexForKey(key) {
  return HERO_KEYS.indexOf(key);
}

export function pickAnnouncement(side, hero, turn, total = 10, by = side === 'blue' ? 'You' : 'AI Coach') {
  const who = `${by} picked`;
  const next = turn < total ? ` Pick ${turn + 1} of ${total}.` : ' Draft complete.';
  return `${who} ${hero.name}, ${hero.role}.${next}`;
}
