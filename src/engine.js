import { HEROES, SYNERGIES, COUNTERS, byId } from './heroes.js';

// Pro-style snake draft: B, RR, BB, RR, BB, R (5 picks each).
export const PICK_ORDER = ['blue', 'red', 'red', 'blue', 'blue', 'red', 'red', 'blue', 'blue', 'red'];
export const PICK_SECONDS = 6;

// Deterministic PRNG so a given seed always replays the same battle.
// The seed is mixed first: plain xorshift gave small seeds a near-zero first
// roll, which handed the player the opening phase and hid how hard the AI was.
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Three coaches. Each win sends the player on to the next one. `span` is how far
// down its own list of best moves the coach may go, so the first one leaves gaps.
export const COACHES = [
  { name: 'Scrim Coach', short: 'Scrim', span: [1, 4], bonus: 1 },
  { name: 'Playoff Coach', short: 'Playoff', span: [0, 3], bonus: 1.25 },
  { name: 'Finals Coach', short: 'Finals', span: [0, 1], bonus: 1.5 },
];
// The coach's move varies by game but not by replay: same seed, same choices.
export function coachRank(coach, seed, turn) {
  const [lo, hi] = COACHES[coach].span;
  return lo + Math.floor(rng((seed ^ Math.imul(turn + 1, 0x9e3779b1)) >>> 0)() * (hi - lo + 1));
}
const SWING = 6; // how far the drafts must differ before a phase is one-sided

const tagsOf = team => team.flatMap(id => byId[id].tags);
const sum = (team, k) => team.reduce((t, id) => t + byId[id][k], 0);

export function synergyScore(team) {
  const tags = tagsOf(team);
  const hits = [];
  for (const s of SYNERGIES) {
    if (tags.includes(s.a) && tags.includes(s.b)) hits.push(s);
  }
  return { score: hits.reduce((t, s) => t + s.w, 0), hits };
}

export function counterScore(team, enemy) {
  const mine = tagsOf(team), theirs = tagsOf(enemy);
  const hits = [];
  for (const c of COUNTERS) {
    if (mine.includes(c.a) && theirs.includes(c.b)) hits.push(c);
  }
  return { score: hits.reduce((t, c) => t + c.w, 0), hits };
}

export function roleScore(team) {
  const roles = new Set(team.map(id => byId[id].role));
  // Full teams want a front line and a damage source; duplicates cost a little.
  let s = roles.size;
  if (!team.some(id => byId[id].tags.includes('frontline')) && team.length >= 3) s -= 2;
  return s;
}

// Rates one team against another across three phases of a match.
export function evaluate(team, enemy) {
  const syn = synergyScore(team), ctr = counterScore(team, enemy);
  return {
    early: sum(team, 'early') + 0.4 * sum(team, 'engage') + 0.5 * syn.score,
    mid: 0.6 * sum(team, 'damage') + 0.6 * sum(team, 'engage') + 1.4 * syn.score,
    late: sum(team, 'late') + 0.4 * sum(team, 'peel') + 0.4 * sum(team, 'damage') + syn.score,
    synergy: syn, counter: ctr, roles: roleScore(team),
  };
}

const phaseEdge = (a, b, key) => (a[key] + 0.7 * a.counter.score + a.roles * 0.3) - (b[key] + 0.7 * b.counter.score + b.roles * 0.3);

// Expected share of the three phases team wins against enemy (no randomness).
export function expectedWin(team, enemy) {
  const a = evaluate(team, enemy), b = evaluate(enemy, team);
  return ['early', 'mid', 'late'].reduce((t, k) => t + 1 / (1 + Math.exp(-phaseEdge(a, b, k) / SWING)), 0) / 3;
}

// AI pick: score every open hero by how much it raises the AI's expected win,
// minus half the best single reply the player could make. `rank` picks how
// far down that list to play; 0 is the best move.
export function aiPick(aiTeam, playerTeam, taken, lookahead = 1, rank = 0) {
  const open = HEROES.filter(h => !taken.includes(h.id));
  const scored = open.map(h => {
    const team = [...aiTeam, h.id];
    let value = expectedWin(team, playerTeam);
    if (lookahead && playerTeam.length < 5) {
      let reply = 0;
      for (const o of open) if (o.id !== h.id) reply = Math.max(reply, expectedWin([...playerTeam, o.id], team));
      value -= 0.5 * reply;
    }
    return { id: h.id, value };
  }).sort((x, y) => y.value - x.value || (x.id < y.id ? -1 : 1));
  return scored[Math.min(rank, scored.length - 1)]?.id ?? null;
}

// Timeout pick for the player: the highest-value open hero for their own team.
export function autoPick(team, enemy, taken) {
  return aiPick(team, enemy, taken, 0);
}

// 10-second auto-battle: three phases, each a weighted coin flip from the phase gap.
export function simulate(blue, red, seed = 1) {
  const r = rng(seed);
  const b = evaluate(blue, red), d = evaluate(red, blue);
  const phases = [];
  let blueGold = 0;
  for (const [key, label] of [['early', 'Early skirmish'], ['mid', 'Objective fight'], ['late', 'Final teamfight']]) {
    const gap = phaseEdge(b, d, key);
    const lead = blueGold * 0.05;
    const p = 1 / (1 + Math.exp(-(gap + lead) / SWING));
    const blueWins = r() < p;
    blueGold += blueWins ? 3 : -3;
    phases.push({ key, label, blueChance: Math.round(p * 100), winner: blueWins ? 'blue' : 'red' });
  }
  const blueWins = phases.filter(p => p.winner === 'blue').length;
  const winner = blueWins >= 2 ? 'blue' : 'red';
  return { winner, phases, blue: b, red: d, tip: coachingTip(blue, red, b, d, winner) };
}

// One plain coaching line, picked from the biggest gap that decided the game.
export function coachingTip(blue, red, b, d, winner) {
  const lost = winner === 'red';
  if (lost && d.counter.hits.length) {
    const h = d.counter.hits.sort((x, y) => y.w - x.w)[0];
    return `Their draft countered yours: ${h.why}. Pick around that threat next time.`;
  }
  if (lost && b.synergy.hits.length === 0) {
    return 'Your five never connected. Pair an engager with burst, or peel with a scaling carry.';
  }
  if (lost && !blue.some(id => byId[id].tags.includes('frontline'))) {
    return 'No front line. Draft a Vanguard so your damage has room to work.';
  }
  if (lost) return d.late > b.late ? 'They out-scaled you. Draft early pressure to end it sooner.' : 'They won the early game. Answer early threats with sustain or anti-dive.';
  if (b.synergy.hits.length) {
    const h = b.synergy.hits.sort((x, y) => y.w - x.w)[0];
    return `Clean draft: ${h.why}. That combo carried the fights.`;
  }
  return 'You won on raw stats. Add a synergy pair to make the win repeatable.';
}

export function draftScore(result, coach = 2) {
  const margin = result.phases.filter(p => p.winner === 'blue').length;
  const quality = result.blue.synergy.score * 10 + result.blue.counter.score * 12 + result.blue.roles * 5;
  return Math.max(0, Math.round((quality + margin * 100 + (result.winner === 'blue' ? 200 : 0)) * COACHES[coach].bonus));
}

const PHASES = [['early', 'early game'], ['mid', 'objective fights'], ['late', 'late teamfights']];

// Pick-by-pick replay for the result screen. For each of blue's five picks,
// in draft order: what it added (new synergy pairs, counters into red's final
// line-up, the phase it lifted most) and the AI's next pick in reply.
export function explainDraft(blue, red) {
  const redSlots = PICK_ORDER.map((s, i) => (s === 'red' ? i : -1)).filter(i => i >= 0);
  const blueSlots = PICK_ORDER.map((s, i) => (s === 'blue' ? i : -1)).filter(i => i >= 0);
  const key = h => `${h.a}|${h.b}`;
  return blue.map((id, n) => {
    const before = blue.slice(0, n), after = blue.slice(0, n + 1);
    const synBefore = new Set(synergyScore(before).hits.map(key));
    const synergies = synergyScore(after).hits.filter(h => !synBefore.has(key(h))).map(h => h.why);
    const ctrBefore = new Set(counterScore(before, red).hits.map(key));
    const counters = counterScore(after, red).hits.filter(h => !ctrBefore.has(key(h)) && h.w > 0).map(h => h.why);
    const a = evaluate(after, red), b = evaluate(before, red);
    let phase = PHASES[0], gain = -Infinity;
    for (const p of PHASES) { const d = a[p[0]] - b[p[0]]; if (d > gain + 1e-9) { gain = d; phase = p; } }
    const slot = blueSlots[n];
    const replyIndex = redSlots.findIndex(i => i > slot);
    const replyId = replyIndex >= 0 ? red[replyIndex] : undefined;
    let answer = null;
    if (replyId) {
      const hits = counterScore([replyId], [id]).hits.filter(h => h.w > 0).map(h => h.why);
      answer = { id: replyId, name: byId[replyId].name, counters: hits };
    }
    return { id, name: byId[id].name, role: byId[id].role, synergies, counters, phase: phase[0], phaseLabel: phase[1], answer };
  });
}

// One readable line per pick, used by the UI and the screen reader.
export function explainLine(e, opponent = 'AI') {
  const gained = [...e.synergies, ...e.counters];
  const what = gained.length ? gained.join('; ') : 'raw stats only, no new synergy or counter';
  let reply = `No ${opponent} reply after this pick.`;
  if (e.answer) reply = e.answer.counters.length ? `${opponent} answered with ${e.answer.name} (${e.answer.counters[0]}).` : `${opponent} answered with ${e.answer.name}.`;
  return `${e.name}: ${what}. Helped your ${e.phaseLabel}. ${reply}`;
}

// ---------------------------------------------------------------- coaching

const holder = (team, tag, not) => team.find(id => id !== not && byId[id].tags.includes(tag)) ?? team.find(id => byId[id].tags.includes(tag));

// What an open hero would do for a team right now: teammates it links with,
// enemies it beats and enemies that beat it. Shown on the cards while drafting.
export function pickHints(id, team, enemy) {
  const links = [], beats = [], fears = [];
  const had = new Set(synergyScore(team).hits);
  for (const s of synergyScore([...team, id]).hits) {
    if (had.has(s)) continue;
    const mate = team.find(t => (byId[t].tags.includes(s.a) && byId[id].tags.includes(s.b)) || (byId[t].tags.includes(s.b) && byId[id].tags.includes(s.a)));
    links.push({ hero: mate ?? null, why: s.why, w: s.w });
  }
  for (const c of COUNTERS) {
    if (c.w <= 0) continue;
    if (byId[id].tags.includes(c.a)) for (const e of enemy) if (byId[e].tags.includes(c.b)) beats.push({ hero: e, why: c.why });
    if (byId[id].tags.includes(c.b)) for (const e of enemy) if (byId[e].tags.includes(c.a)) fears.push({ hero: e, why: c.why });
  }
  return { links, beats, fears };
}

// Finish a draft from the current position. The player keeps their later picks
// when those heroes are still open; the AI answers the new board from scratch.
function playOut(blue, red, turn, later, coach, seed) {
  const b = [...blue], r = [...red], plan = [...later];
  for (let t = turn; t < PICK_ORDER.length; t++) {
    const taken = [...b, ...r];
    if (PICK_ORDER[t] === 'red') { r.push(aiPick(r, b, taken, 1, coachRank(coach, seed, t))); continue; }
    let id = null;
    while (plan.length && !id) { const n = plan.shift(); if (!taken.includes(n)) id = n; }
    b.push(id ?? autoPick(b, r, taken));
  }
  return { blue: b, red: r };
}

// Rewind: the single pick that would have helped most. Every other hero open at
// each of the player's five picks is tried, the rest of the draft is replayed
// with the AI answering again, and the full drafts are compared by expected win.
export function findRewind(blue, red, coach = 2, seed = 1) {
  const before = expectedWin(blue, red);
  let best = null, tried = 0;
  PICK_ORDER.forEach((side, slot) => {
    if (side !== 'blue') return;
    const n = PICK_ORDER.slice(0, slot).filter(s => s === 'blue').length;
    const b = blue.slice(0, n), r = red.slice(0, slot - n);
    for (const h of HEROES) {
      if (h.id === blue[n] || b.includes(h.id) || r.includes(h.id)) continue;
      const line = playOut([...b, h.id], r, slot + 1, blue.slice(n + 1), coach, seed);
      const after = expectedWin(line.blue, line.red);
      tried += 1;
      if (!best || after > best.after + 1e-9) best = { slot, pick: n, from: blue[n], to: h.id, after, blue: line.blue, red: line.red };
    }
  });
  return { ...best, before, tried, gain: best.after - before };
}

export function rewindLine(rw) {
  const pct = x => `${Math.round(x * 100)}%`;
  const h = byId[rw.to];
  if (rw.gain < 0.01) return `No single swap beats this draft. ${rw.tried} were tried.`;
  const hits = pickHints(rw.to, rw.blue.filter(id => id !== rw.to), rw.red);
  const why = hits.links[0]?.why ?? hits.beats[0]?.why ?? `${h.name} is worth more than ${byId[rw.from].name} into that line-up`;
  return `Pick ${rw.pick + 1}: ${h.name} instead of ${byId[rw.from].name}. Your odds go from ${pct(rw.before)} to ${pct(rw.after)}, because ${why}.`;
}

// Moments for the arena: which hero carries each link or counter.
export function battleMoments(blue, red) {
  const out = [];
  const add = (side, team, enemy) => {
    for (const s of synergyScore(team).hits) { const a = holder(team, s.a), b = holder(team, s.b, a); if (a !== b) out.push({ kind: 'link', side, from: a, to: b, why: s.why, w: s.w }); }
    for (const c of counterScore(team, enemy).hits) if (c.w > 0) out.push({ kind: 'hit', side, from: holder(team, c.a), to: holder(enemy, c.b), why: c.why, w: c.w });
  };
  add('blue', blue, red); add('red', red, blue);
  return out.sort((x, y) => y.w - x.w);
}

// ---------------------------------------------------------- take-home links

const CODE = '0123456789ab';
// A finished draft as a short text code for the link behind the QR code.
export function encodeDraft({ blue, seed, name, score, coach = 0 }) {
  const picks = blue.map(id => CODE[HEROES.findIndex(h => h.id === id)]).join('');
  return new URLSearchParams({ p: picks, s: (seed >>> 0).toString(36), t: name.slice(0, 14), n: String(score), c: String(coach) }).toString();
}

export function decodeDraft(text) {
  const q = new URLSearchParams(String(text).replace(/^#/, ''));
  const picks = q.get('p') ?? '', seed = parseInt(q.get('s') ?? '', 36), score = Number(q.get('n') || NaN), coach = Number(q.get('c') ?? 0);
  const blue = [...picks].map(c => HEROES[CODE.indexOf(c)]?.id);
  if (blue.length !== 5 || blue.some(id => !id) || new Set(blue).size !== 5) return null;
  if (!Number.isFinite(seed) || !Number.isInteger(score) || score < 0 || score > 5000 || !COACHES[coach]) return null;
  return { blue, seed: seed >>> 0, name: (q.get('t') || 'A friend').slice(0, 14), score, coach };
}
