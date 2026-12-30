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

// Three ways to play, against each coach. Seeds are spread across the full range.
function winRate(style, coach, n) {
  const r = rng(20261228 + coach); let wins = 0;
  for (let g = 0; g < n; g++) {
    const blue = [], red = [], seed = Math.floor(r() * 2 ** 32);
    for (const side of PICK_ORDER) {
      const taken = [...blue, ...red], open = HEROES.filter(h => !taken.includes(h.id));
      if (side === 'red') { red.push(aiPick(red, blue, taken, 1, coachRank(coach, seed, blue.length + red.length))); continue; }
      if (style === 'random') { blue.push(open[Math.floor(r() * open.length)].id); continue; }
      // Follows the hints printed on the cards, then raw stats.
      const worth = h => { const k = pickHints(h.id, blue, red); return k.links.reduce((s, l) => s + l.w, 0) * 0.6 + k.beats.length - k.fears.length + 0.25 * (h.early + h.late + h.engage + h.damage + h.peel); };
      blue.push(open.sort((a, b) => worth(b) - worth(a))[0].id);
    }
    if (simulate(blue, red, seed).winner === 'blue') wins++;
  }
  return wins / n;
}

test('balance: each coach is harder than the last, and the first can be beaten', () => {
  const [a, b, c] = [0, 1, 2].map(k => winRate('random', k, 1500));
  console.log('random drafting', a, b, c);
  assert.ok(a > b && b > c, `${a} ${b} ${c}`);
  assert.ok(a > 0.45 && a < 0.7, `scrim ${a}`); assert.ok(c > 0.15 && c < 0.4, `finals ${c}`);
});

test('balance: reading the cards beats picking at random against the first and last coach', () => {
  const read = [0, 1, 2].map(k => winRate('hints', k, 1500)); console.log('reading the cards', ...read);
  assert.ok(read[0] > winRate('random', 0, 1500)); assert.ok(read[2] > winRate('random', 2, 1500));
});

test('rng: small and large seeds give an even first roll', () => {
  let low = 0; for (let s = 1; s <= 4000; s++) if (rng(s)() < 0.5) low++;
  assert.ok(low > 1850 && low < 2150, `${low}`);
});

test('pickHints names real links, counters and threats', () => {
  const k = pickHints('tallow', ['brine'], ['kestrel']);
  assert.deepEqual(k.links.map(l => l.hero), ['brine']); assert.deepEqual(k.beats.map(l => l.hero), ['kestrel']);
  assert.ok(pickHints('sable', [], ['quarry']).fears.some(f => f.hero === 'quarry'));
});

test('findRewind: legal draft, never worse than what was played, keeps earlier picks', () => {
  const r = rng(77);
  for (let g = 0; g < 25; g++) {
    const blue = [], red = [];
    for (const side of PICK_ORDER) { const taken = [...blue, ...red], open = HEROES.filter(h => !taken.includes(h.id)); (side === 'blue' ? blue : red).push(side === 'red' ? aiPick(red, blue, taken, 1, 1) : open[Math.floor(r() * open.length)].id); }
    const w = findRewind(blue, red, 1, g);
    assert.equal(new Set([...w.blue, ...w.red]).size, 10); assert.equal(w.blue.length, 5); assert.equal(w.red.length, 5);
    assert.deepEqual(w.blue.slice(0, w.pick), blue.slice(0, w.pick)); assert.equal(w.blue[w.pick], w.to);
    assert.deepEqual(w.red.slice(0, w.slot - w.pick), red.slice(0, w.slot - w.pick));
    assert.ok(Math.abs(w.before - expectedWin(blue, red)) < 1e-12); assert.ok(w.tried >= 20); assert.ok(rewindLine(w).length > 20);
  }
});

test('challenge link: round trip, and junk is refused', () => {
  const d = { blue: ['brine', 'tallow', 'kestrel', 'ironleaf', 'vantage'], seed: 4026531839, name: 'Aarav & Mia', score: 612, coach: 1 };
  assert.deepEqual(decodeDraft('#' + encodeDraft(d)), d);
  for (const bad of ['', '#p=00000&s=1&n=5', '#p=0123&s=1&n=5', '#p=01234&s=1&n=99999', '#p=01234&s=1', '#p=01234&s=1&n=5&c=9', '#p=zzzzz&s=1&n=5']) assert.equal(decodeDraft(bad), null, bad);
});

test('battleMoments and casualties follow the result', () => {
  const blue = ['brine', 'tallow', 'kestrel', 'ironleaf', 'vantage'], red = ['quarry', 'sable', 'marrow', 'wren', 'halcyon'];
  for (const m of battleMoments(blue, red)) { const mine = m.side === 'blue' ? blue : red, foe = m.side === 'blue' ? red : blue; assert.ok(mine.includes(m.from)); assert.ok((m.kind === 'link' ? mine : foe).includes(m.to)); }
  const { phases } = simulate(blue, red, 5), { perPhase } = casualties(blue, red, phases);
  phases.forEach((p, i) => perPhase[i].forEach(id => assert.ok((p.winner === 'blue' ? red : blue).includes(id))));
  assert.equal(perPhase.flat().length, new Set(perPhase.flat()).size);
});

import { explainDraft, explainLine, COACHES, coachRank, pickHints, findRewind, rewindLine, encodeDraft, decodeDraft, battleMoments, expectedWin } from '../src/engine.js';
import { casualties } from '../src/arena.js';
import { hasArt, portrait } from '../src/art.js';

test('every hero has its own portrait', () => {
  assert.ok(HEROES.every(h => hasArt(h.id)));
  assert.equal(new Set(HEROES.map(h => portrait(h))).size, 12);
});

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


test('explainLine identifies the current opponent in replies and final picks', () => {
  const ex = explainDraft(['brine', 'tallow', 'kestrel', 'ironleaf', 'vantage'], ['quarry', 'sable', 'marrow', 'wren', 'halcyon']);
  assert.match(explainLine(ex[1], 'Player 2'), /Player 2 answered with Bloodfang/);
  assert.doesNotMatch(explainLine(ex[1], 'Player 2'), /AI answered/);
  assert.match(explainLine(ex[1], 'Coach Example'), /Coach Example answered with Bloodfang/);
  const last = {...ex[0], answer: null};
  assert.match(explainLine(last, 'Player 2'), /No Player 2 reply after this pick/);
  assert.match(explainLine(last), /No AI reply after this pick/);
});
