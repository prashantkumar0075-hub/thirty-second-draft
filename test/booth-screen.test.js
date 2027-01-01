import test from 'node:test';
import assert from 'node:assert/strict';
import { HEROES, byId } from '../src/heroes.js';
import { CHAMPION_KEY, settleChampion } from '../src/champion-store.js';
import { BOARD_KEY, TALLY_KEY, paintBoardScreen, startBoardUpdates } from '../src/booth-screen.js';
import { boardDay, resetDailyData } from '../src/booth.js';

const heroes = HEROES.slice(0, 5).map(hero => hero.id);
const champion = (name = 'Asha') => ({ name, heroes, defences: 2, at: 1000 });
const escapeHtml = value => String(value).replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[char]));
const memoryStorage = () => {
  const values = new Map();
  return {
    values,
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: key => values.delete(key),
    clear: () => values.clear(),
  };
};
function boardFixture(storage) {
  const elements = { boardLive: {}, boardStats: {}, boardChampion: {} };
  const paint = () => paintBoardScreen({
    storage, elements, byId,
    portrait: hero => `<svg data-hero="${hero.id}"></svg>`,
    esc: escapeHtml,
  });
  return { elements, paint };
}
function storageWindow() {
  const listeners = new Map(), intervals = new Map();
  let intervalId = 0;
  return {
    listeners,
    intervals,
    addEventListener: (name, listener) => listeners.set(name, listener),
    removeEventListener: name => listeners.delete(name),
    setInterval: (callback, delay) => {
      const id = ++intervalId;
      intervals.set(id, { callback, delay });
      return id;
    },
    clearInterval: id => intervals.delete(id),
    fireStorage: key => listeners.get('storage')?.({ key }),
  };
}

test('second screen paints a validated champion, escapes names, and shows all five heroes', () => {
  const storage = memoryStorage();
  const { elements, paint } = boardFixture(storage);
  storage.setItem(CHAMPION_KEY, JSON.stringify(champion('<Asha>')));
  storage.setItem(BOARD_KEY, JSON.stringify([{ name: '<Visitor>', score: 90, at: 20 }]));
  storage.setItem(TALLY_KEY, JSON.stringify({ rounds: 1, wins: 1, picks: { [heroes[0]]: 1 } }));

  paint();

  assert.match(elements.boardChampion.innerHTML, /&lt;Asha&gt; holds the crown/);
  assert.match(elements.boardChampion.innerHTML, /&lt;Asha&gt; has defended the crown 2 times\./);
  assert.equal((elements.boardChampion.innerHTML.match(/<svg /g) ?? []).length, 5);
  assert.doesNotMatch(elements.boardChampion.innerHTML, /<Asha>/);
  assert.match(elements.boardLive.innerHTML, /&lt;Visitor&gt;/);
  assert.match(elements.boardStats.innerHTML, /<\/span> round recorded/);
});

test('second screen shows an open crown for missing or corrupt persisted data', () => {
  const storage = memoryStorage();
  const { elements, paint } = boardFixture(storage);
  paint();
  assert.match(elements.boardChampion.innerHTML, /The crown is open/);
  assert.match(elements.boardChampion.innerHTML, /Win a solo round to claim the crown/);

  storage.setItem(CHAMPION_KEY, '{broken');
  storage.setItem(BOARD_KEY, '{broken');
  storage.setItem(TALLY_KEY, JSON.stringify({ rounds: 1, wins: 2, picks: { unknown: 1 } }));
  paint();
  assert.match(elements.boardChampion.innerHTML, /The crown is open/);
  assert.match(elements.boardLive.innerHTML, /No scores yet/);
  assert.equal(elements.boardStats.innerHTML, '');
});

test('storage events immediately refresh champion, board, tally, and clear changes', () => {
  const storage = memoryStorage();
  const { elements, paint } = boardFixture(storage);
  const win = storageWindow();
  paint();
  startBoardUpdates(win, paint);

  storage.setItem(CHAMPION_KEY, JSON.stringify(champion('Mira')));
  win.fireStorage(CHAMPION_KEY);
  assert.match(elements.boardChampion.innerHTML, /Mira holds the crown/);

  storage.setItem(BOARD_KEY, JSON.stringify([{ name: 'Updated', score: 120, at: 30 }]));
  win.fireStorage(BOARD_KEY);
  assert.match(elements.boardLive.innerHTML, /Updated/);

  storage.setItem(TALLY_KEY, JSON.stringify({ rounds: 3, wins: 2, picks: { [heroes[0]]: 3 } }));
  win.fireStorage(TALLY_KEY);
  assert.match(elements.boardStats.innerHTML, /<\/span> rounds recorded/);

  win.fireStorage('unrelated.key');
  assert.match(elements.boardStats.innerHTML, /<\/span> rounds recorded/);
  storage.clear();
  win.fireStorage(null);
  assert.match(elements.boardChampion.innerHTML, /The crown is open/);
  assert.match(elements.boardLive.innerHTML, /No scores yet/);
  assert.equal(elements.boardStats.innerHTML, '');

  const interval = [...win.intervals.values()][0];
  assert.equal(interval.delay, 5000);
  storage.setItem(CHAMPION_KEY, JSON.stringify(champion('Poll')));
  interval.callback();
  assert.match(elements.boardChampion.innerHTML, /Poll holds the crown/);
});

test('kiosk day reset clears board, tally, and crown; blocked storage still requests an in-memory reset', () => {
  const today = new Date(2027, 0, 1, 0, 0, 1);
  const keys = { day: 'tsd.boardDay.v1', board: BOARD_KEY, tally: TALLY_KEY, champion: CHAMPION_KEY };
  const storage = memoryStorage();
  storage.setItem(keys.day, '2026-12-31');
  storage.setItem(keys.board, '[]');
  storage.setItem(keys.tally, '{}');
  storage.setItem(keys.champion, JSON.stringify(champion()));

  assert.equal(resetDailyData(storage, keys, today), true);
  assert.equal(storage.getItem(keys.board), null);
  assert.equal(storage.getItem(keys.tally), null);
  assert.equal(storage.getItem(keys.champion), null);
  assert.equal(storage.getItem(keys.day), boardDay(today));
  assert.equal(resetDailyData(storage, keys, today), false);

  const startupStorage = memoryStorage();
  startupStorage.setItem(keys.champion, JSON.stringify(champion()));
  assert.equal(resetDailyData(startupStorage, keys, today), true);
  assert.equal(startupStorage.getItem(keys.champion), null);

  const snapshot = champion();
  const matchStorage = memoryStorage();
  matchStorage.setItem(keys.day, '2026-12-31');
  matchStorage.setItem(keys.champion, JSON.stringify(snapshot));
  const state = { champion: snapshot, opponent: snapshot };
  if (resetDailyData(matchStorage, keys, today)) state.champion = null;
  assert.equal(settleChampion(matchStorage, state.champion, { mode: 'champion', name: 'Ravi', blue: heroes, won: true, at: 2000 }), null);
  assert.equal(state.opponent, snapshot);
  assert.equal(matchStorage.getItem(keys.champion), null);

  const blocked = { getItem() { throw new Error('blocked'); }, removeItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } };
  const blockedState = { champion: champion() };
  if (resetDailyData(blocked, keys, today)) blockedState.champion = null;
  assert.equal(blockedState.champion, null);
});