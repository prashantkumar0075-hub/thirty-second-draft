// Acceptance tests for "Beat the champion", written before the feature. See docs/champion-brief.md.
import test from 'node:test';
import assert from 'node:assert/strict';
import { HEROES } from '../src/heroes.js';
import { PICK_ORDER, aiPick, rng, simulate } from '../src/engine.js';
import { championPick, settleRound, cleanChampion, championLine } from '../src/champion.js';

const five = HEROES.slice(0, 5).map(h => h.id), other = HEROES.slice(5, 10).map(h => h.id);
const asha = { name: 'Asha', heroes: five, defences: 2, at: 1000 };
const round = extra => ({ mode: 'champion', name: 'Ravi', blue: other, won: true, at: 2000, ...extra });

test('championPick: own heroes in order, skipping the ones that are gone', () => {
  assert.equal(championPick(asha, [], [], []), five[0]);
  assert.equal(championPick(asha, [], [five[0]], [five[0]]), five[1]);
  assert.equal(championPick(asha, [five[1]], [five[0], five[2]], [five[0], five[1], five[2]]), five[3]);
});

test('championPick: with none of its heroes left, plays the second-best coach move', () => {
  const blue = [...five].slice(0, 3), red = five.slice(3), taken = [...blue, ...red];
  assert.equal(championPick(asha, red, blue, taken), aiPick(red, blue, taken, 1, 1));
});

test('a whole draft against the champion is legal', () => {
  const r = rng(5);
  for (let g = 0; g < 40; g++) {
    const blue = [], red = [];
    for (const side of PICK_ORDER) {
      const taken = [...blue, ...red], open = HEROES.filter(h => !taken.includes(h.id));
      if (side === 'red') red.push(championPick(asha, red, blue, taken)); else blue.push(open[Math.floor(r() * open.length)].id);
    }
    assert.equal(new Set([...blue, ...red]).size, 10);
  }
});

test('empty crown: a solo win takes it, a loss does not', () => {
  assert.deepEqual(settleRound(null, round({ mode: 'solo' })), { name: 'Ravi', heroes: other, defences: 0, at: 2000 });
  assert.equal(settleRound(null, round({ mode: 'solo', won: false })), null);
});

test('a solo win never takes the crown from a sitting champion', () => {
  assert.deepEqual(settleRound(asha, round({ mode: 'solo' })), asha);
});

test('champion round: a win takes the crown, a loss adds a defence', () => {
  assert.deepEqual(settleRound(asha, round()), { name: 'Ravi', heroes: other, defences: 0, at: 2000 });
  assert.deepEqual(settleRound(asha, round({ won: false })), { ...asha, defences: 3 });
  assert.equal(asha.defences, 2, 'the old champion object is not changed');
});

test('practice, two-player and challenge-link rounds leave the crown alone', () => {
  for (const r of [round({ mode: 'rewind' }), round({ mode: 'duel' }), round({ mode: 'solo', challenge: true })]) {
    assert.equal(settleRound(null, r), null); assert.deepEqual(settleRound(asha, r), asha);
  }
});

test('cleanChampion keeps a good record and rejects anything broken', () => {
  assert.deepEqual(cleanChampion({ ...asha, extra: 1 }), asha);
  const bad = [null, 5, 'x', [], {}, { ...asha, name: '' }, { ...asha, name: '   ' }, { ...asha, name: 'x'.repeat(15) }, { ...asha, heroes: five.slice(1) },
    { ...asha, heroes: [five[0], five[0], five[1], five[2], five[3]] }, { ...asha, heroes: [...five.slice(1), 'nobody'] }, { ...asha, heroes: 'abcde' },
    { ...asha, defences: -1 }, { ...asha, defences: 1.5 }, { ...asha, defences: '2' }, { ...asha, at: NaN }];
  for (const b of bad) assert.equal(cleanChampion(b), null, JSON.stringify(b));
});

test('championLine reads naturally', () => {
  assert.equal(championLine({ ...asha, defences: 0 }), 'Asha is the new champion.');
  assert.equal(championLine({ ...asha, defences: 1 }), 'Asha has defended the crown once.');
  assert.equal(championLine({ ...asha, defences: 4 }), 'Asha has defended the crown 4 times.');
});

test('balance: the champion is beatable but not a walkover', () => {
  const r = rng(77); let won = 0; const games = 400;
  for (let g = 0; g < games; g++) {
    const deck = [...HEROES].sort(() => r() - 0.5).slice(0, 5).map(h => h.id), champ = { ...asha, heroes: deck }, blue = [], red = [];
    for (const side of PICK_ORDER) {
      const taken = [...blue, ...red], open = HEROES.filter(h => !taken.includes(h.id));
      if (side === 'red') red.push(championPick(champ, red, blue, taken)); else blue.push(open[Math.floor(r() * open.length)].id);
    }
    if (simulate(blue, red, Math.floor(r() * 2 ** 32)).winner === 'blue') won += 1;
  }
  assert.ok(won / games > 0.35 && won / games < 0.65, `${won / games}`);
});
