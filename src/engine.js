import { HEROES, SYNERGIES, COUNTERS, byId } from './heroes.js';

// Pro-style snake draft: B, RR, BB, RR, BB, R (5 picks each).
export const PICK_ORDER = ['blue', 'red', 'red', 'blue', 'blue', 'red', 'red', 'blue', 'blue', 'red'];
export const PICK_SECONDS = 6;

// Deterministic PRNG so a given seed always replays the same battle.
export function rng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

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
    early: sum(team, 'early') + 0.5 * sum(team, 'engage'),
    mid: 0.6 * sum(team, 'damage') + 0.6 * sum(team, 'engage') + syn.score,
    late: sum(team, 'late') + 0.5 * sum(team, 'peel') + 0.5 * sum(team, 'damage'),
    synergy: syn, counter: ctr, roles: roleScore(team),
  };
}

const phaseEdge = (a, b, key) => (a[key] + a.counter.score + a.roles * 0.3) - (b[key] + b.counter.score + b.roles * 0.3);

// Expected share of the three phases team wins against enemy (no randomness).
export function expectedWin(team, enemy) {
  const a = evaluate(team, enemy), b = evaluate(enemy, team);
  return ['early', 'mid', 'late'].reduce((t, k) => t + 1 / (1 + Math.exp(-phaseEdge(a, b, k) / 4)), 0) / 3;
}

// AI pick: take the open hero that most raises the AI's expected win, then
// subtract the best reply the player could make with one more pick.
export function aiPick(aiTeam, playerTeam, taken, lookahead = 1) {
  const open = HEROES.filter(h => !taken.includes(h.id));
  let best = null;
  for (const h of open) {
    const team = [...aiTeam, h.id];
    let value = expectedWin(team, playerTeam);
    if (lookahead && playerTeam.length < 5) {
      const replies = open.filter(o => o.id !== h.id);
      let worst = 0;
      for (const o of replies) worst = Math.max(worst, expectedWin([...playerTeam, o.id], team));
      value -= 0.5 * worst;
    }
    if (!best || value > best.value + 1e-9 || (Math.abs(value - best.value) <= 1e-9 && h.id < best.id)) best = { id: h.id, value };
  }
  return best ? best.id : null;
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
    const p = 1 / (1 + Math.exp(-(gap + lead) / 4));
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

export function draftScore(result) {
  const margin = result.phases.filter(p => p.winner === 'blue').length;
  const quality = result.blue.synergy.score * 10 + result.blue.counter.score * 12 + result.blue.roles * 5;
  return Math.max(0, Math.round(quality + margin * 100 + (result.winner === 'blue' ? 200 : 0)));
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
export function explainLine(e) {
  const gained = [...e.synergies, ...e.counters];
  const what = gained.length ? gained.join('; ') : 'raw stats only, no new synergy or counter';
  let reply = 'No AI reply after this pick.';
  if (e.answer) reply = e.answer.counters.length ? `AI answered with ${e.answer.name} (${e.answer.counters[0]}).` : `AI answered with ${e.answer.name}.`;
  return `${e.name}: ${what}. Helped your ${e.phaseLabel}. ${reply}`;
}
