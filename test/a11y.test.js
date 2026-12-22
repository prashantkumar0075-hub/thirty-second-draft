import test from 'node:test';
import assert from 'node:assert/strict';
import { HEROES } from '../src/heroes.js';
import { HERO_KEYS, heroIndexForKey, pickAnnouncement } from '../src/a11y.js';
import { cueNotes, createSound } from '../src/sound.js';

test('keys 1-9, 0, -, = map to all 12 heroes; other keys do nothing', () => {
  assert.equal(HERO_KEYS.length, HEROES.length);
  assert.deepEqual(HERO_KEYS.map(heroIndexForKey), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  for (const k of ['a', 'Enter', ' ', '+', '']) assert.equal(heroIndexForKey(k), -1);
});

test('pickAnnouncement names side, hero, role and what comes next', () => {
  assert.equal(pickAnnouncement('blue', HEROES[0], 1), 'You picked Monsoon, Vanguard. Pick 2 of 10.');
  assert.equal(pickAnnouncement('red', HEROES[1], 10), 'AI Coach picked Citadel, Vanguard. Draft complete.');
});

test('cueNotes: every cue is short and audible; unknown cue is silent', () => {
  for (const t of ['pick', 'lock', 'win', 'lose']) {
    const n = cueNotes(t);
    assert.ok(n.length >= 1);
    for (const x of n) { assert.ok(x.freq > 100 && x.freq < 2000); assert.ok(x.at + x.dur <= 0.5); }
  }
  assert.deepEqual(cueNotes('nope'), []);
});

test('mute toggle persists through storage', () => {
  const mem = new Map(); const storage = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
  const a = createSound(storage);
  assert.equal(a.muted, false);
  assert.equal(a.toggle(), true);
  assert.equal(createSound(storage).muted, true);
  a.play('pick'); // no AudioContext in Node: must not throw
});
