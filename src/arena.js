// The battle scene: ten portraits on a stage, three phases, drawn on canvas.
// Everything shown comes from the real result: links and counters are the ones
// the engine scored, and each phase ends the way the engine said it did.
import { HEROES, byId } from './heroes.js';
import { portraitUrl } from './art.js';
import { battleMoments } from './engine.js';

const C = { ink: '#160b2e', floor: '#2b1a52', paper: '#fff4e0', blue: '#ffd23f', red: '#2ee6c5' };
const art = {};
export function loadArt() {
  for (const h of HEROES) if (!art[h.id]) { const i = new Image(); i.src = portraitUrl(h); art[h.id] = i; }
}

const ease = t => (t < 0 ? 0 : t > 1 ? 1 : 1 - (1 - t) ** 3);
const lerp = (a, b, t) => a + (b - a) * t;

// Front line stands closest to the middle, carries furthest back.
const DEPTH = { Vanguard: 0, Skirmisher: 1, Warden: 2, Arcanist: 3, Striker: 4 };
function formation(team, side) {
  const order = [...team].sort((a, b) => DEPTH[byId[a].role] - DEPTH[byId[b].role]);
  const spots = [[0.37, 0.5], [0.29, 0.27], [0.29, 0.73], [0.16, 0.38], [0.16, 0.66]];
  return Object.fromEntries(order.map((id, i) => [id, side === 'blue' ? spots[i] : [1 - spots[i][0], spots[i][1]]]));
}

// Who falls in each phase: the losing side loses its weakest heroes for that phase.
export function casualties(blue, red, phases) {
  const down = {}, out = [];
  const alive = { blue: [...blue], red: [...red] };
  phases.forEach((p, i) => {
    const loser = p.winner === 'blue' ? 'red' : 'blue';
    const n = i === 0 ? 1 : i === 1 ? 1 : alive[loser].length;
    const key = p.key === 'mid' ? 'engage' : p.key;
    const fall = [...alive[loser]].sort((a, b) => byId[a][key] - byId[b][key] || (a < b ? -1 : 1)).slice(0, n);
    for (const id of fall) { down[id] = i; alive[loser] = alive[loser].filter(x => x !== id); }
    out.push(fall);
  });
  return { down, perPhase: out };
}

export function playArena(canvas, { blue, red, result, phaseMs = 3200, reduced = false, onPhase, onDone }) {
  loadArt();
  const g = canvas.getContext('2d');
  const W = canvas.width = 1200, H = canvas.height = 620;
  const home = { ...formation(blue, 'blue'), ...formation(red, 'red') };
  const { down } = casualties(blue, red, result.phases);
  const moments = battleMoments(blue, red);
  const shown = result.phases.map((p, i) => {
    // Lead with the moments that belong to the side that wins this phase.
    const standing = id => down[id] === undefined || down[id] >= i;
    const pool = moments.filter((m, k) => k % 3 === i && standing(m.from) && standing(m.to));
    return pool.sort((a, b) => (b.side === p.winner) - (a.side === p.winner)).slice(0, 2);
  });
  const sparks = [], burst = new Set();
  const sideOf = id => (blue.includes(id) ? 'blue' : 'red');
  let start = null, phase = -1, raf = 0, stopped = false, last = 0;

  function pos(id, i, t) {
    let [x, y] = home[id];
    const dir = sideOf(id) === 'blue' ? 1 : -1;
    const push = Math.sin(Math.PI * Math.min(1, t)) * (i === 2 ? 0.1 : 0.06);
    const winner = result.phases[Math.max(0, i)].winner === sideOf(id);
    x += dir * push * (winner ? 1 : 0.35) + dir * (i === 2 ? 0.02 : 0);
    if (!winner && t > 0.62) x -= dir * 0.03 * ease((t - 0.62) * 5);
    y += reduced ? 0 : Math.sin(t * 9 + x * 20) * 0.006;
    return [x * W, y * H];
  }

  function stage(i, t) {
    g.fillStyle = C.ink; g.fillRect(0, 0, W, H);
    // crowd lights
    for (let k = 0; k < 90; k++) { const x = (k * 137) % W, y = ((k * 53) % 70) + (k % 2 ? 0 : H - 70); g.fillStyle = k % 3 ? 'rgba(255,244,224,.10)' : 'rgba(255,210,63,.22)'; g.beginPath(); g.arc(x, y, 3 + (k % 3), 0, 7); g.fill(); }
    g.save(); g.beginPath(); g.ellipse(W / 2, H / 2, W * 0.49, H * 0.43, 0, 0, 7); g.clip();
    g.fillStyle = C.floor; g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(255,210,63,.16)'; g.beginPath(); g.moveTo(0, 0); g.lineTo(W * 0.56, 0); g.lineTo(W * 0.44, H); g.lineTo(0, H); g.fill();
    g.fillStyle = 'rgba(46,230,197,.13)'; g.beginPath(); g.moveTo(W, 0); g.lineTo(W * 0.56, 0); g.lineTo(W * 0.44, H); g.lineTo(W, H); g.fill();
    g.restore();
    g.lineWidth = 6; g.strokeStyle = C.paper; g.globalAlpha = 0.25; g.beginPath(); g.ellipse(W / 2, H / 2, W * 0.49, H * 0.43, 0, 0, 7); g.stroke(); g.globalAlpha = 1;
    // the beacon the teams fight over, coloured by who holds it
    const held = i < 0 ? null : t > 0.62 ? result.phases[i].winner : i > 0 ? result.phases[i - 1].winner : null;
    g.fillStyle = held ? C[held] : C.paper; const r = 24 + (t > 0.62 && t < 0.8 ? 26 * Math.sin((t - 0.62) / 0.18 * Math.PI) : 0);
    g.beginPath(); for (let k = 0; k < 6; k++) { const a = Math.PI / 3 * k + Math.PI / 6; g.lineTo(W / 2 + Math.cos(a) * r, H / 2 + Math.sin(a) * r); } g.fill();
    if (t > 0.62 && i >= 0) { const q = ease((t - 0.62) * 3); g.strokeStyle = C[result.phases[i].winner]; g.globalAlpha = 1 - q; g.lineWidth = 14; g.beginPath(); g.ellipse(W / 2, H / 2, 40 + q * W * 0.45, 40 + q * H * 0.38, 0, 0, 7); g.stroke(); g.globalAlpha = 1; }
  }

  function moment(m, i, t, k) {
    const a = 0.08 + k * 0.22, u = (t - a) / 0.34; if (u <= 0 || u >= 1.3) return;
    const [x1, y1] = pos(m.from, i, t), [x2, y2] = pos(m.to, i, t), q = ease(u);
    g.strokeStyle = C[m.side]; g.lineCap = 'round'; g.globalAlpha = Math.min(1, (1.3 - u) * 3);
    if (m.kind === 'link') {
      g.lineWidth = 12; g.beginPath(); g.moveTo(x1, y1); const mx = (x1 + x2) / 2, my = (y1 + y2) / 2 - 60;
      for (let s = 0; s <= q; s += 0.05) { const w = 1 - s; g.lineTo(w * w * x1 + 2 * w * s * mx + s * s * x2, w * w * y1 + 2 * w * s * my + s * s * y2); } g.stroke();
    } else {
      const hx = lerp(x1, x2, q), hy = lerp(y1, y2, q); g.lineWidth = 9; g.setLineDash([26, 16]); g.beginPath(); g.moveTo(x1, y1); g.lineTo(hx, hy); g.stroke(); g.setLineDash([]);
      const id = `${i}-${k}`;
      if (!reduced && u > 0.92 && !burst.has(id) && burst.add(id)) for (let s = 0; s < 10; s++) sparks.push({ x: x2, y: y2, a: s * 0.63 + k, v: 5 + (s % 3) * 2, life: 1, c: C[m.side] });
    }
    g.globalAlpha = 1;
  }

  function token(id, i, t) {
    const side = sideOf(id), [x, y] = pos(id, Math.max(0, i), t);
    const fell = down[id] !== undefined && (down[id] < i || (down[id] === i && t > 0.7));
    const s = 96; g.save(); g.translate(x, y);
    if (fell) { g.globalAlpha = 0.28; g.rotate(side === 'blue' ? -0.18 : 0.18); }
    g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(0, s * 0.58, s * 0.5, 12, 0, 0, 7); g.fill();
    g.fillStyle = C[side]; g.beginPath(); g.roundRect(-s / 2 - 6, -s / 2 - 6, s + 12, s + 12, 22); g.fill();
    g.save(); g.beginPath(); g.roundRect(-s / 2, -s / 2, s, s, 17); g.clip(); if (art[id].complete && art[id].naturalWidth) g.drawImage(art[id], -s / 2, -s / 2, s, s); g.restore();
    if (!fell) { g.font = '700 21px Figtree, sans-serif'; g.textAlign = 'center'; g.lineWidth = 6; g.strokeStyle = C.ink; g.strokeText(byId[id].name, 0, s * 0.5 + 27); g.fillStyle = C.paper; g.fillText(byId[id].name, 0, s * 0.5 + 27); }
    g.restore();
  }

  function frame(now) {
    if (stopped) return;
    if (start === null) start = now;
    const el = now - start, i = Math.min(2, Math.floor(el / phaseMs)), t = Math.min(1, el / phaseMs - i);
    if (i !== phase) { phase = i; onPhase?.(i, shown[i]); }
    if (!reduced || now - last > 200) {
      last = now; stage(i, t);
      const order = [...blue, ...red].sort((a, b) => home[a][1] - home[b][1]);
      shown[i].forEach((m, k) => moment(m, i, t, k));
      order.forEach(id => token(id, i, t));
      for (let k = sparks.length - 1; k >= 0; k--) { const p = sparks[k]; p.x += Math.cos(p.a) * p.v; p.y += Math.sin(p.a) * p.v; p.life -= 0.04; if (p.life <= 0) { sparks.splice(k, 1); continue; } g.globalAlpha = p.life; g.fillStyle = p.c; g.beginPath(); g.arc(p.x, p.y, 7 * p.life + 2, 0, 7); g.fill(); g.globalAlpha = 1; }
    }
    if (el >= phaseMs * 3 + 300) { stopped = true; onDone?.(); return; }
    raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);
  return () => { stopped = true; cancelAnimationFrame(raf); };
}
