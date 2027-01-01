import test from 'node:test';
import assert from 'node:assert/strict';
import { HEROES } from '../src/heroes.js';
import { CHAMPION_KEY, readChampion, settleChampion, writeChampion } from '../src/champion-store.js';

const heroes = HEROES.slice(0, 5).map(hero => hero.id);
const other = HEROES.slice(5, 10).map(hero => hero.id);
const champion = { name: 'Asha', heroes, defences: 2, at: 1000 };
const round = extra => ({ mode: 'champion', name: 'Ravi', blue: other, won: true, at: 2000, ...extra });
const memoryStorage = () => {
  const values = new Map();
  return {
    values,
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
};

test('champion storage validates reads and writes only the supported record', () => {
  const storage = memoryStorage();
  assert.equal(readChampion(storage), null);
  storage.setItem(CHAMPION_KEY, JSON.stringify({ ...champion, extra: true }));
  assert.deepEqual(readChampion(storage), champion);
  storage.setItem(CHAMPION_KEY, '{broken');
  assert.equal(readChampion(storage), null);
  assert.equal(writeChampion(storage, champion), true);
  assert.deepEqual(JSON.parse(storage.getItem(CHAMPION_KEY)), champion);
  assert.equal(writeChampion(null, champion), false);
});

test('settling completed eligible rounds persists crown changes but preserves excluded rounds', () => {
  const storage = memoryStorage();
  const first = settleChampion(storage, null, round({ mode: 'solo' }));
  assert.deepEqual(first, { name: 'Ravi', heroes: other, defences: 0, at: 2000 });
  assert.deepEqual(readChampion(storage), first);

  const defended = settleChampion(storage, first, round({ won: false }));
  assert.deepEqual(defended, { ...first, defences: 1 });
  assert.deepEqual(readChampion(storage), defended);

  assert.equal(settleChampion(storage, defended, round({ mode: 'rewind' })), defended);
  assert.equal(settleChampion(storage, defended, round({ mode: 'duel' })), defended);
  assert.equal(settleChampion(storage, defended, round({ mode: 'solo', challenge: true })), defended);
  assert.deepEqual(readChampion(storage), defended);
});

test('blocked storage does not prevent an in-memory crown change', () => {
  const storage = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } };
  assert.equal(readChampion(storage), null);
  assert.deepEqual(settleChampion(storage, null, round({ mode: 'solo' })), {
    name: 'Ravi', heroes: other, defences: 0, at: 2000,
  });
});