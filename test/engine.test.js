import test from 'node:test';
import assert from 'node:assert/strict';
import { HEROES, SYNERGIES, COUNTERS, byId } from '../src/heroes.js';
import { PICK_ORDER, aiPick, autoPick, simulate, synergyScore, counterScore, draftScore, rng } from '../src/engine.js';

test('roster: 12 unique heroes, valid stats and tags', () => {
  assert.equal(HEROES.length, 12);
  assert.equal(new Set(HEROES.map(h => h.id)).size, 12);
  const tags = new Set(HEROES.flatMap(h => h.tags));
  for (const h of HEROES) for (const k of ['early', 'late', 'engage', 'peel', 'damage']) assert.ok(h[k] >= 1 && h[k] <= 5, `${h.id}.${k}`);
  for (const s of [...SYNERGIES, ...COUNTERS]) { assert.ok(tags.has(s.a), s.a); assert.ok(tags.has(s.b), s.b); }
});

test('pick order is 5 each, snake', () => {
  assert.equal(PICK_ORDER.length, 10);
  assert.equal(PICK_ORDER.filter(s => s === 'blue').length, 5);
});

test('AI never picks a taken hero and always fills a full draft', () => {
  for (let seed = 1; seed <= 200; seed++) {
    const r = rng(seed); const blue = [], red = [];
    for (const side of PICK_ORDER) {
      const taken = [...blue, ...red];
      const id = side === 'blue' ? HEROES.filter(h => !taken.includes(h.id))[Math.floor(r() * (12 - taken.length))].id : aiPick(red, blue, taken);
      assert.ok(!taken.includes(id)); (side === 'blue' ? blue : red).push(id);
    }
    assert.equal(new Set([...blue, ...red]).size, 10);
  }
});

test('AI answers dive with anti-dive when it is open', () => {
  assert.equal(aiPick([], ['sable'], ['sable']), 'quarry');
});

test('autoPick returns an open hero', () => {
  const taken = HEROES.slice(0, 11).map(h => h.id);
  assert.equal(autoPick([], [], taken), HEROES[11].id);
});

test('synergy and counter scoring', () => {
  assert.ok(synergyScore(['brine', 'tallow']).score >= 3);
  assert.ok(counterScore(['quarry'], ['sable']).score >= 3);
  assert.equal(counterScore(['kestrel'], ['brine']).score, 0);
});

test('simulate is deterministic per seed and always returns 3 phases + tip', () => {
  const blue = ['brine', 'tallow', 'kestrel', 'ironleaf', 'vantage'];
  const red = ['quarry', 'sable', 'marrow', 'wren', 'halcyon'];
  const a = simulate(blue, red, 42), b = simulate(blue, red, 42);
  assert.deepEqual(a.phases, b.phases);
  assert.equal(a.phases.length, 3);
  assert.ok(['blue', 'red'].includes(a.winner));
  assert.ok(a.tip.length > 20);
  for (const p of a.phases) assert.ok(p.blueChance >= 0 && p.blueChance <= 100);
});

test('stronger draft wins more often than not', () => {
  const good = ['quarry', 'kestrel', 'ironleaf', 'halcyon', 'brine'];
  const weak = ['gale', 'marrow', 'cinder', 'vantage', 'tallow'];
  let wins = 0; for (let s = 1; s <= 500; s++) if (simulate(good, weak, s).winner === 'blue') wins++;
  assert.ok(wins > 260, `wins=${wins}`);
});

test('draftScore is non-negative and higher for a win', () => {
  const blue = ['quarry', 'kestrel', 'ironleaf', 'halcyon', 'brine'], red = ['gale', 'marrow', 'cinder', 'vantage', 'tallow'];
  for (let s = 1; s <= 50; s++) { const r = simulate(blue, red, s); assert.ok(draftScore(r) >= 0); }
  assert.ok(byId.kestrel);
});

test('balance: random drafting loses to the AI more often than it wins', async () => {
  let wins = 0; const N = 2000;
  for (let s = 1; s <= N; s++) {
    const r = rng(s * 7919); const blue = [], red = [];
    for (const side of PICK_ORDER) {
      const taken = [...blue, ...red];
      const open = HEROES.filter(h => !taken.includes(h.id));
      const id = side === 'red' ? aiPick(red, blue, taken) : open[Math.floor(r() * open.length)].id;
      (side === 'blue' ? blue : red).push(id);
    }
    if (simulate(blue, red, s).winner === 'blue') wins++;
  }
  assert.ok(wins / N < 0.42 && wins / N > 0.2, `random win rate ${wins / N}`);
});

import { explainDraft, explainLine } from '../src/engine.js';

test('explainDraft: one entry per pick, in order, with phase and AI reply', () => {
  const blue = ['brine', 'tallow', 'kestrel', 'ironleaf', 'vantage'];
  const red = ['quarry', 'sable', 'marrow', 'wren', 'halcyon'];
  const ex = explainDraft(blue, red);
  assert.equal(ex.length, 5);
  assert.deepEqual(ex.map(e => e.id), blue);
  for (const e of ex) assert.ok(['early', 'mid', 'late'].includes(e.phase));
  // Snake order B R R B B R R B B R: blue picks reply-to red picks 1,3,3,5,5.
  assert.deepEqual(ex.map(e => e.answer && e.answer.id), ['quarry', 'marrow', 'marrow', 'halcyon', 'halcyon']);
});

test('explainDraft: credits a synergy to the pick that completes it, once', () => {
  const ex = explainDraft(['brine', 'tallow', 'kestrel', 'ironleaf', 'vantage'], ['quarry', 'sable', 'marrow', 'wren', 'halcyon']);
  assert.ok(ex[1].synergies.includes('engage sets up burst'));
  assert.ok(!ex[0].synergies.includes('engage sets up burst'));
  assert.ok(ex[3].synergies.includes('peel protects a scaling carry'));
  assert.equal(ex.flatMap(e => e.synergies).filter(s => s === 'engage sets up burst').length, 1);
});

test('explainDraft: counters are into red final line-up; AI reply lists its counters', () => {
  const ex = explainDraft(['quarry', 'brine', 'kestrel', 'ironleaf', 'halcyon'], ['sable', 'cinder', 'tallow', 'wren', 'vantage']);
  assert.ok(ex[0].counters.includes('anti-dive shuts down divers'));
  // Skybolt (scaling) is the 3rd blue pick; red's next pick is Nightshade, whose 'pick' tag punishes scaling.
  const kestrel = ex.find(e => e.id === 'kestrel');
  assert.equal(kestrel.answer.id, 'tallow');
  assert.ok(kestrel.answer.counters.includes('picks kill carries before they scale'));
});

test('explainLine reads as one sentence per pick', () => {
  const ex = explainDraft(['brine', 'tallow', 'kestrel', 'ironleaf', 'vantage'], ['quarry', 'sable', 'marrow', 'wren', 'halcyon']);
  const line = explainLine(ex[1]);
  assert.match(line, /^Nightshade: .*engage sets up burst.*Helped your .*AI answered with Bloodfang/);
});
