import { HEROES, byId } from './heroes.js';
import { portrait, ROLE_COLORS } from './art.js';
import { playArena, loadArt } from './arena.js';
import { heroIndexForKey, HERO_KEYS, pickAnnouncement } from './a11y.js';
import { createSound } from './sound.js';
import { championPick, championLine, cleanChampion } from './champion.js';
import { readChampion, settleChampion } from './champion-store.js';
import { isKiosk, boardDay, needsReset, msUntilMidnight, attractIndex, addRound, tallySummary, cleanBoard, cleanTally, KIOSK_IDLE_MS, ATTRACT_MS } from './booth.js';
import {
  PICK_ORDER, PICK_SECONDS, COACHES, coachRank, aiPick, autoPick, simulate, draftScore, explainDraft, explainLine,
  pickHints, findRewind, rewindLine, encodeDraft, decodeDraft,
} from './engine.js';
import qrcode from '../vendor/qrcode.mjs';

const $ = id => document.getElementById(id);
const BOARD_KEY = 'tsd.leaderboard.v1';
const getStorage = () => { try { return window.localStorage; } catch { return null; } };
const sound = createSound(getStorage());
const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
function announce(text) { const a = $('announcer'); a.textContent = ''; setTimeout(() => { a.textContent = text; }, 30); }
const PUBLIC_URL = 'https://prashantkumar0075-hub.github.io/thirty-second-draft/';
const TALLY_KEY = 'tsd.booth.v1';
// mode: 'solo' plays a coach, 'champion' challenges the crown, 'duel' is two people on one screen, 'rewind' replays from one changed pick.
const state = { mode: 'solo', coach: 0, name: '', blue: [], red: [], turn: 0, timer: null, left: PICK_SECONDS, seed: 1, result: null, stopArena: null, suggest: null, rewind: null, before: null, challenge: null, champion: null, opponent: null };
state.champion = readChampion(getStorage());
const rival = () => state.mode === 'duel' ? 'Player 2' : state.mode === 'champion' ? state.opponent.name : COACHES[state.coach].name;
const pct = x => `${Math.round(x * 100)}%`;

function show(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.toggle('active', s.id === id));
  window.scrollTo(0, 0);
}

function esc(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

function renderChampion() {
  const champion = state.champion;
  $('champion-details').innerHTML = champion
    ? `<h2>${esc(champion.name)} holds the crown</h2><p>${esc(championLine(champion))} ${champion.defences} ${champion.defences === 1 ? 'defence' : 'defences'}.</p><div class="champion-heroes">${champion.heroes.map(id => `<span>${portrait(byId[id])}<b>${byId[id].name}</b></span>`).join('')}</div>`
    : '<h2>The crown is open</h2><p>Win a solo round to become the champion.</p>';
  $('btn-champion').hidden = !champion;
}

function saveChampion(raw) {
  state.champion = cleanChampion(raw);
  renderChampion();
}

const humanTurn = () => PICK_ORDER[state.turn] === 'blue' || state.mode === 'duel';

// At most two short reasons per card, so they can be read inside six seconds.
function hintHtml(h) {
  if (!humanTurn()) return '';
  const side = PICK_ORDER[state.turn], me = state[side], foe = state[side === 'blue' ? 'red' : 'blue'];
  const k = pickHints(h.id, me, foe), names = list => [...new Set(list.map(x => x.hero).filter(Boolean))].slice(0, 2).map(id => byId[id].name).join(', ');
  const out = [];
  if (names(k.links)) out.push(`<span class="hint link">Links with ${names(k.links)}</span>`);
  if (names(k.beats)) out.push(`<span class="hint beats">Beats ${names(k.beats)}</span>`);
  if (out.length < 2 && names(k.fears)) out.push(`<span class="hint fears">Weak to ${names(k.fears)}</span>`);
  return out.join('');
}

function renderPool() {
  const taken = [...state.blue, ...state.red], yours = humanTurn();
  $('pool').innerHTML = HEROES.map((h, i) => {
    const gone = taken.includes(h.id), hint = gone ? '' : hintHtml(h);
    const cls = [gone ? 'taken' : '', !yours && !gone ? 'wait' : '', state.suggest === h.id && !gone && yours ? 'suggest' : ''].join(' ');
    const label = `${h.name}, ${h.role}. ${hint.replace(/<\/span>/g, '. ').replace(/<[^>]+>/g, '') || h.blurb} Key ${HERO_KEYS[i]}.`;
    return `<button class="hero ${cls}" style="--rc:${ROLE_COLORS[h.role]}" data-id="${h.id}" ${gone || !yours ? 'disabled' : ''} aria-label="${esc(label)}" aria-keyshortcuts="${HERO_KEYS[i]}">
      <span class="face">${portrait(h)}</span><span class="body"><span class="name">${h.name}</span><br><span class="role">${gone ? (state.blue.includes(h.id) ? `Taken by ${esc(state.name)}` : `Taken by ${esc(rival())}`) : h.role}</span>${hint}</span>
      <kbd class="key" aria-hidden="true">${HERO_KEYS[i]}</kbd></button>`;
  }).join('');
}

function renderSlots() {
  const side = PICK_ORDER[state.turn], last = PICK_ORDER[state.turn - 1];
  for (const s of ['blue', 'red']) {
    $(`${s}-slots`).innerHTML = [0, 1, 2, 3, 4].map(i => (state[s][i]
      ? `<li class="filled ${s === last && i === state[s].length - 1 ? 'new' : ''}">${portrait(byId[state[s][i]], { title: true })}</li>`
      : `<li class="${s === side && i === state[s].length ? 'next' : ''}"></li>`)).join('');
  }
  $('blue-name').textContent = state.name; $('red-name').textContent = rival();
  $('pick-count').textContent = `Pick ${Math.min(state.turn + 1, 10)} of 10`;
}

function runBar(on) {
  const bar = $('time-fill'); bar.className = ''; bar.style.setProperty('--secs', `${PICK_SECONDS}s`);
  if (on) { void bar.offsetWidth; bar.className = 'run'; }
}

// Use monotonic wall-clock time rather than counting interval callbacks. Hidden
// tabs and a busy event loop may delay callbacks; they cannot buy extra picks.
function cancelClock() {
  clearInterval(state.timer); state.timer = null; state.clock = null;
}
function clockIsCurrent(clock) {
  return clock && state.clock === clock && clock.token === state.token &&
    clock.turn === state.turn && $('screen-draft').classList.contains('active');
}
function expireClock(clock) {
  if (!clockIsCurrent(clock)) return false;
  if (performance.now() < clock.deadline) return false;
  const side = clock.side;
  cancelClock();
  const id = autoPick(state[side], state[side === 'blue' ? 'red' : 'blue'], [...state.blue, ...state.red]);
  $('ai-note').textContent = `Time ran out, so ${byId[id].name} was locked in.`;
  commit(side, id);
  return true;
}
function startClock(side) {
  cancelClock();
  const clock = { token: state.token, turn: state.turn, side, deadline: performance.now() + PICK_SECONDS * 1000 };
  state.clock = clock;
  state.left = PICK_SECONDS;
  $('timer').textContent = state.left;
  $('timer').className = side === 'red' ? 'timer ai' : 'timer';
  runBar(true);
  const update = () => {
    if (!clockIsCurrent(clock)) return;
    const left = Math.max(0, Math.ceil((clock.deadline - performance.now()) / 1000));
    if (left !== state.left) {
      state.left = left;
      $('timer').textContent = left;
      $('timer').classList.toggle('low', left <= 2);
      if (left <= 2 && left > 0) sound.play('tick');
    }
    expireClock(clock);
  };
  state.timer = setInterval(update, 100);
}
function humanCommit(id) {
  if (!humanTurn() || !clockIsCurrent(state.clock)) return;
  // A user action can arrive before a delayed timer callback; enforce the same deadline here.
  if (expireClock(state.clock)) return;
  commit(PICK_ORDER[state.turn], id);
}
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) expireClock(state.clock);
});

function nextTurn() {
  renderSlots();
  if (state.turn >= PICK_ORDER.length) return finishDraft();
  const side = PICK_ORDER[state.turn];
  renderPool();
  if (humanTurn()) {
    $('turn-label').textContent = state.mode === 'duel' ? `${side === 'blue' ? state.name : 'Player 2'} picks` : 'Your pick';
    startClock(side);
    const first = $('pool').querySelector('.hero.suggest') || $('pool').querySelector('.hero:not(:disabled)');
    if (first && !$('pool').contains(document.activeElement)) first.focus({ preventScroll: true });
  } else {
    cancelClock(); runBar(false);
    $('turn-label').textContent = `${rival()} picks`;
    $('timer').textContent = '?'; $('timer').className = 'timer ai';
    const token = state.token;
    setTimeout(() => {
      if (token !== state.token) return;
      const taken = [...state.blue, ...state.red];
      const id = state.mode === 'champion'
        ? championPick(state.opponent, state.red, state.blue, taken)
        : aiPick(state.red, state.blue, taken, 1, coachRank(state.coach, state.seed, state.turn));
      const k = pickHints(id, state.red, state.blue), hit = k.beats[0], link = k.links.find(l => l.hero);
      const why = hit ? `to beat your ${byId[hit.hero].name}: ${hit.why}.` : link ? `to pair with ${byId[link.hero].name}: ${link.why}.` : `on raw strength. ${byId[id].blurb}`;
      $('ai-note').textContent = `${rival()} takes ${byId[id].name} ${why}`;
      commit('red', id);
    }, 900);
  }
}

function commit(side, id) {
  if (!id || state.blue.includes(id) || state.red.includes(id) || PICK_ORDER[state.turn] !== side) return;
  cancelClock();
  state[side].push(id);
  state.turn += 1; state.suggest = null;
  sound.play(side === 'blue' ? 'pick' : 'lock');
  announce(pickAnnouncement(side, byId[id], state.turn, 10, side === 'blue' ? (state.mode === 'duel' ? state.name : 'You') : rival()));
  nextTurn();
}

const PHASE_NAMES = ['Early skirmish', 'Fight for the beacon', 'Final teamfight'];
function finishDraft() {
  cancelClock(); runBar(false);
  state.result = simulate(state.blue, state.red, state.seed);
  const r = state.result, you = state.mode === 'duel' ? state.name : 'You';
  $('phases').innerHTML = r.phases.map((p, i) => `<div class="phase" id="ph-${i}"><b>${PHASE_NAMES[i]}</b>
    <div class="bar"><i></i></div><div class="verdict">${esc(you)} ${p.blueChance}%, ${esc(rival())} ${100 - p.blueChance}%</div></div>`).join('');
  show('screen-battle');
  const verdict = i => { const p = r.phases[i]; const el = $(`ph-${i}`); el.querySelector('.verdict').textContent = p.winner === 'blue' ? `${state.mode === 'duel' ? `${state.name} takes it` : 'You take it'}` : `${rival()} takes it`; };
  const phaseMs = reducedMotion() ? 1600 : 3200;
  state.stopArena = playArena($('arena'), {
    blue: state.blue, red: state.red, result: r, reduced: reducedMotion(), phaseMs,
    onPhase(i, moments) {
      if (i > 0) verdict(i - 1);
      $('phase-title').textContent = PHASE_NAMES[i];
      const el = $(`ph-${i}`); el.classList.add('on'); el.querySelector('i').style.width = `${r.phases[i].blueChance}%`;
      $('phase-caption').innerHTML = moments.map(m => `<span class="${m.side === 'blue' ? 'y' : 'a'}">${byId[m.from].name} ${m.kind === 'link' ? 'with' : 'on'} ${byId[m.to].name}</span>: ${esc(m.why)}`).join('<br>') || 'Raw strength decides this one.';
      sound.play('clash');
      const token = state.token;
      setTimeout(() => { if (token === state.token && !r.shown) { verdict(i); announce(`${PHASE_NAMES[i]}: ${$(`ph-${i}`).querySelector('.verdict').textContent}.`); } }, phaseMs * 0.65);
    },
    onDone: showResult,
  });
}

function loadBoard() {
  try { return cleanBoard(JSON.parse(localStorage.getItem(BOARD_KEY))); } catch { return []; }
}
function loadTally() {
  try { return cleanTally(JSON.parse(localStorage.getItem(TALLY_KEY))); } catch { return null; }
}

function saveScore(name, score) {
  const board = loadBoard();
  const entry = { name, score, at: Date.now() };
  board.push(entry);
  board.sort((a, b) => b.score - a.score || a.at - b.at);
  const top = board.slice(0, 10);
  try { localStorage.setItem(BOARD_KEY, JSON.stringify(top)); } catch { /* storage full or blocked: board stays in memory */ }
  return { top, entry };
}

function renderBoard(el, top, mine) {
  if (!top.length) { el.innerHTML = ''; return; }
  const n = mine ? 10 : 5;
  el.innerHTML = `<h3>Device top scores</h3><ol>${top.slice(0, n).map(e => `<li class="${e === mine ? 'me' : ''}"><b>${esc(e.name)}</b><span>${e.score}</span></li>`).join('')}</ol>`;
}

function showResult() {
  state.stopArena?.();
  const r = state.result;
  if (!r || r.shown) return;
  r.shown = true;
  const won = r.winner === 'blue', solo = state.mode === 'solo', duel = state.mode === 'duel', championRound = state.mode === 'champion';
  const score = draftScore(r, state.coach);
  state.score = score;
  if (solo || championRound) {
    const nextChampion = settleChampion(getStorage(), state.champion, {
      mode: championRound ? 'champion' : 'solo', challenge: solo && Boolean(state.challenge),
      name: state.name, blue: [...state.blue], won, at: Date.now(),
    });
    if (nextChampion !== state.champion) saveChampion(nextChampion);
  }
  $('result-title').textContent = championRound
    ? won ? `You beat ${rival()}` : `${rival()} wins`
    : duel ? `${won ? state.name : 'Player 2'} wins`
      : won ? `You beat the ${COACHES[state.coach].name}` : `${COACHES[state.coach].name} wins`;
  $('result-crown').textContent = state.champion ? `Crown holder: ${championLine(state.champion)}` : 'The crown is open.';
  let board = loadBoard(), entry = null;
  if (solo) {
    ({ top: board, entry } = saveScore(state.name, score));
    try { localStorage.setItem(TALLY_KEY, JSON.stringify(addRound(loadTally(), state.blue, won))); } catch { /* storage blocked: the round still counts for the player */ }
  }
  const beat = state.challenge && solo ? (score > state.challenge.score ? `<small>beats ${esc(state.challenge.name)}'s ${state.challenge.score}</small>` : `<small>${esc(state.challenge.name)} has ${state.challenge.score}</small>`) : solo && state.coach ? `<small>x${COACHES[state.coach].bonus} ${COACHES[state.coach].short} bonus</small>` : '';
  $('result-score').innerHTML = solo ? `${score}${beat}` : '';
  $('result-tip').textContent = duel && !won ? `${state.name} lost this one. ${r.tip}` : r.tip;
  renderRewind();
  const row = (label, team, color) => `<div><h3 style="color:var(--${color})">${esc(label)}</h3><div class="row">${team.map(id => `<div>${portrait(byId[id])}<span>${byId[id].name}</span></div>`).join('')}</div></div>`;
  $('result-teams').innerHTML = row(state.name, state.blue, 'you') + row(rival(), state.red, 'ai');
  renderWhy();
  renderTakeHome(solo, score);
  $('btn-again').textContent = championRound ? 'Back to title' : !solo ? 'New game' : won && state.coach < COACHES.length - 1 ? `Face the ${COACHES[state.coach + 1].name}` : 'Draft again';
  $('btn-card').hidden = !solo;
  sound.play(won || duel ? 'win' : 'lose');
  announce(`${$('result-title').textContent}. ${solo ? `Score ${score}. ` : ''}${r.tip}`);
  renderBoard($('board-result'), board, entry);
  show('screen-result');
  $('btn-again').focus({ preventScroll: true });
  armIdle();
}

// The coach's one correction: the pick that would have helped most, playable.
function renderRewind() {
  const el = $('rewind');
  el.hidden = false;
  if (state.mode === 'duel' || state.mode === 'champion') { el.hidden = true; return; }
  if (state.mode === 'rewind') {
    const now = findRewind(state.blue, state.red, state.coach, state.seed).before, was = state.before;
    el.innerHTML = `<h3>${now > was ? 'That pick was worth it' : 'The coach found another answer'}</h3><p>Your odds with the first draft were ${pct(was)}. With this one they are ${pct(now)}. Practice rounds stay off the board.</p>`;
    return;
  }
  const rw = state.rewind = findRewind(state.blue, state.red, state.coach, state.seed);
  if (rw.gain < 0.01) { el.innerHTML = `<h3>Nothing to fix</h3><p>${esc(rewindLine(rw))}</p>`; return; }
  el.innerHTML = `<h3>Rewind one pick</h3><div class="swap"><span class="out">${portrait(byId[rw.from])}</span><b>swap for</b><span>${portrait(byId[rw.to])}</span><span class="num">${pct(rw.before)} to ${pct(rw.after)}<small>your odds</small></span></div>
    <p>${esc(rewindLine(rw))}</p><button id="btn-rewind" type="button">Play it from pick ${rw.pick + 1}</button>`;
  $('btn-rewind').addEventListener('click', playRewind);
}

function playRewind() {
  const rw = state.rewind; if (!rw) return;
  const reds = rw.slot - rw.pick;
  Object.assign(state, { mode: 'rewind', before: rw.before, blue: state.blue.slice(0, rw.pick), red: state.red.slice(0, reds), turn: rw.slot, suggest: rw.to, result: null, rewind: null, token: {} });
  clearTimeout(kiosk.idle); clearCardDownload();
  $('ai-note').textContent = `Back at pick ${rw.pick + 1}. ${byId[rw.to].name} is marked; the coach will answer whatever you take.`;
  show('screen-draft'); nextTurn();
}

function renderTakeHome(solo, score) {
  const el = $('take-home');
  if (!solo) { el.innerHTML = ''; return; }
  const link = `${PUBLIC_URL}#${encodeDraft({ blue: state.blue, seed: state.seed, name: state.name, score, coach: state.coach })}`;
  const qr = qrcode(0, 'L'); qr.addData(link); qr.make();
  el.innerHTML = `<div class="qr">${qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true })}</div><div><p>Scan to take this draft home and dare a friend to beat ${score}.</p><a href="${esc(link)}">Open the challenge link</a></div>`;
  el.querySelector('svg').setAttribute('role', 'img'); el.querySelector('svg').setAttribute('aria-label', 'QR code for the challenge link');
}

function renderWhy() {
  const ex = explainDraft(state.blue, state.red);
  $('why-list').innerHTML = ex.map(e => {
    const gained = [...e.synergies, ...e.counters].map(x => x[0].toUpperCase() + x.slice(1)).join('. ');
    const reply = e.answer ? `${esc(rival())} answered with <b>${esc(e.answer.name)}</b>${e.answer.counters.length ? `: ${esc(e.answer.counters[0])}` : ''}.` : 'Last word was yours.';
    return `<li aria-label="${esc(explainLine(e, rival()))}">${portrait(byId[e.id])}<div class="why-gain"><b>${esc(e.name)}</b> ${gained ? `${esc(gained)}.` : `Raw strength for the ${esc(e.phaseLabel)}.`}</div><div class="why-reply">${reply}</div></li>`;
  }).join('');
}

async function drawCard(snapshot) {
  loadArt(); await document.fonts?.ready;
  const c = document.createElement('canvas'); c.width = 720; c.height = 1280;
  const g = c.getContext('2d'), r = snapshot.result, W = 720;
  g.fillStyle = '#160b2e'; g.fillRect(0, 0, W, 1280);
  g.fillStyle = '#ffd23f'; g.beginPath(); g.moveTo(0, 0); g.lineTo(W, 0); g.lineTo(W, 250); g.lineTo(0, 330); g.fill();
  g.fillStyle = '#160b2e'; g.font = '58px Bungee, sans-serif'; g.fillText('Hero Draft Arena', 40, 110, 640);
  g.font = '700 27px Figtree, sans-serif'; g.fillText('30-Second AI Showdown', 42, 156);
  g.font = '34px Bungee, sans-serif'; g.fillText(r.winner === 'blue' ? `${snapshot.name} beat the ${COACHES[snapshot.coach].name}` : `${snapshot.name} v ${COACHES[snapshot.coach].name}`, 40, 226, 640);
  g.fillStyle = '#fff4e0'; g.font = '150px Bungee, sans-serif'; g.fillText(String(snapshot.score), 36, 500);
  const img = id => new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(portrait(byId[id], { size: 200 }))}`; });
  const faces = await Promise.all([...snapshot.blue, ...snapshot.red].map(img));
  faces.forEach((f, i) => { const row = i < 5 ? 0 : 1, x = 40 + (i % 5) * 130, y = 560 + row * 200; g.fillStyle = row ? '#2ee6c5' : '#ffd23f'; g.fillRect(x - 4, y - 4, 128, 128); if (f) g.drawImage(f, x, y, 120, 120); g.fillStyle = '#fff4e0'; g.font = '700 20px Figtree, sans-serif'; g.fillText(byId[[...snapshot.blue, ...snapshot.red][i]].name, x, y + 152, 120); });
  g.fillStyle = '#fff4e0'; g.font = '600 30px Figtree, sans-serif'; wrap(g, r.tip, 40, 1000, 640, 42);
  g.fillStyle = '#2ee6c5'; g.font = '700 25px Figtree, sans-serif'; g.fillText('prashantkumar0075-hub.github.io/thirty-second-draft', 40, 1230, 640);
  return c.toDataURL('image/png');
}

function wrap(g, text, x, y, max, lh) {
  let line = '';
  for (const w of text.split(' ')) {
    if (g.measureText(line + w).width > max) { g.fillText(line, x, y); line = ''; y += lh; }
    line += w + ' ';
  }
  g.fillText(line, x, y);
}

function start(mode = 'solo') {
  const field = $('player-name'), name = field.value.trim() || (mode === 'duel' ? 'Player 1' : '');
  if (!name) { field.focus(); field.reportValidity(); return; }
  const opponent = mode === 'champion' ? cleanChampion(state.champion) : null;
  if (mode === 'champion' && !opponent) return;
  cancelClock();
  const c = mode === 'solo' ? state.challenge : null;
  const seed = c ? c.seed : Date.now() >>> 0;
  Object.assign(state, { mode, name, blue: [], red: [], turn: 0, seed, coach: c ? c.coach : mode === 'solo' ? state.coach : 0, opponent, result: null, suggest: null, rewind: null, token: {} });
  $('ai-note').textContent = mode === 'duel' ? `${name} is yellow and Player 2 is teal. Pass the screen after each pick.` : '';
  show('screen-draft');
  nextTurn();
}

$('start-form').addEventListener('submit', e => { e.preventDefault(); start('solo'); });
$('btn-duel').addEventListener('click', () => start('duel'));
$('btn-champion').addEventListener('click', () => start('champion'));
$('pool').addEventListener('click', e => {
  const b = e.target.closest('.hero');
  if (b && !b.disabled) humanCommit(b.dataset.id);
});
$('btn-skip').addEventListener('click', showResult);
let cardGeneration = 0;
function clearCardDownload() {
  cardGeneration += 1;
  const previous = $('card-download-link');
  if (previous) {
    URL.revokeObjectURL(previous.href);
    previous.remove();
  }
}
function toTitle() {
  cancelClock();
  clearCardDownload();
  clearTimeout(kiosk.idle);
  state.coach = 0; state.mode = 'solo'; state.token = {};
  state.opponent = null;
  if (kiosk.on) $('player-name').value = '';
  show('screen-title');
  renderChampion();
  renderBoard($('board-title'), loadBoard(), null);
  $('player-name').select();
}
$('btn-again').addEventListener('click', () => {
  const next = state.mode === 'solo' && state.result?.winner === 'blue' && state.coach < COACHES.length - 1;
  if (state.mode !== 'solo') { state.coach = 0; toTitle(); return; }
  if (next) { state.coach += 1; state.challenge = null; $('challenge').hidden = true; }
  clearCardDownload(); clearTimeout(kiosk.idle); start('solo');
});
$('btn-card').addEventListener('click', async () => {
  if (!state.result || !$('screen-result').classList.contains('active')) return;
  clearCardDownload();
  const generation = cardGeneration;
  const snapshot = { name: state.name, score: state.score, coach: state.coach,
    blue: [...state.blue], red: [...state.red], result: state.result };
  try {
    const png = await drawCard(snapshot);
    if (generation !== cardGeneration || state.result !== snapshot.result ||
        !$('screen-result').classList.contains('active')) return;
    const bytes = Uint8Array.from(atob(png.split(',')[1]), ch => ch.charCodeAt(0));
    const a = document.createElement('a');
    a.id = 'card-download-link';
    a.href = URL.createObjectURL(new Blob([bytes], { type: 'image/png' }));
    a.download = `hero-draft-arena-${snapshot.name}.png`;
    a.textContent = 'Download PNG if the card did not save';
    $('btn-card').insertAdjacentElement('afterend', a);
    a.click();
    announce('Result card ready. If it did not save, use the download PNG link.');
  } catch {
    if (generation === cardGeneration) announce('Result card could not be prepared. Try again.');
  }
});

renderChampion();
renderBoard($('board-title'), loadBoard(), null);
$('roster').innerHTML = HEROES.map(h => `<figure data-id="${h.id}">${portrait(h, { title: true })}<figcaption>${h.name}</figcaption></figure>`).join('');
loadArt();

// A scanned challenge link: same coach and same battle rolls as the friend who sent it.
state.challenge = decodeDraft(location.hash);
if (state.challenge) {
  $('challenge').hidden = false;
  $('challenge').textContent = `${state.challenge.name} scored ${state.challenge.score} against the ${COACHES[state.challenge.coach].name} with ${state.challenge.blue.map(id => byId[id].name).join(', ')}. Same coach, same dice. Beat it.`;
}

// Keyboard play: 1-9, 0, -, = pick heroes in roster order on your turn.
document.addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.target.matches?.('input, textarea')) return;
  if (!$('screen-draft').classList.contains('active') || !humanTurn()) return;
  const i = heroIndexForKey(e.key);
  if (i < 0) return;
  const id = HEROES[i].id;
  if (state.blue.includes(id) || state.red.includes(id)) { announce(`${HEROES[i].name} is already taken.`); return; }
  e.preventDefault(); humanCommit(id);
});

// Mute toggle
function renderMute() {
  const b = $('btn-mute');
  b.setAttribute('aria-pressed', String(sound.muted));
  b.textContent = sound.muted ? 'Sound off' : 'Sound on';
}
$('btn-mute').addEventListener('click', () => { sound.toggle(); renderMute(); if (!sound.muted) sound.play('pick'); });
renderMute();

// Booth second monitor: ?board=1 shows only the live top 10, updated from
// the game window on the same machine through localStorage (no Wi-Fi needed).
if (new URLSearchParams(location.search).get('board') === '1') {
  document.body.classList.add('board-mode');
  show('screen-board');
  const paint = () => {
    const top = loadBoard();
    $('board-live').innerHTML = top.length
      ? `<ol>${top.map((e, i) => `<li class="${i === 0 ? 'lead' : ''}"><span>${i + 1}</span><b>${esc(e.name)}</b><em>${e.score}</em></li>`).join('')}</ol>`
      : '<p class="empty">No scores yet on this device. Be the first.</p>';
    const t = tallySummary(loadTally());
    $('board-stats').innerHTML = t ? `${portrait(byId[t.topHero])}<p>${byId[t.topHero].name} is the most drafted hero on this device.</p><p><span class="num">${t.rounds}</span> ${t.rounds === 1 ? 'round' : 'rounds'} recorded</p><p><span class="num">${t.beatRate}%</span> of them beat the coach</p>` : '';
  };
  paint();
  window.addEventListener('storage', e => { if (e.key === BOARD_KEY || e.key === null) paint(); });
  setInterval(paint, 5000);
}

// Booth kiosk mode: ?kiosk=1
const DAY_KEY = 'tsd.boardDay.v1';
const kiosk = { on: isKiosk(location.search), idle: null, tick: 0 };
function armIdle() {
  clearTimeout(kiosk.idle);
  if (kiosk.on && $('screen-result').classList.contains('active')) kiosk.idle = setTimeout(toTitle, KIOSK_IDLE_MS);
}
function resetBoardIfNewDay() {
  let day = null; try { day = localStorage.getItem(DAY_KEY); } catch { /* ignore */ }
  const now = new Date();
  if (needsReset(day, now)) {
    try { localStorage.removeItem(BOARD_KEY); localStorage.removeItem(TALLY_KEY); localStorage.setItem(DAY_KEY, boardDay(now)); } catch { /* ignore */ }
    if ($('screen-title').classList.contains('active')) renderBoard($('board-title'), [], null);
  }
  setTimeout(resetBoardIfNewDay, msUntilMidnight(new Date()) + 1000);
}
function attract() {
  const h = HEROES[attractIndex(kiosk.tick++, HEROES.length)];
  document.querySelectorAll('#roster figure').forEach(f => f.classList.toggle('lit', f.dataset.id === h.id));
  $('attract').innerHTML = `<b>${h.name}</b>, ${h.role}. ${h.blurb}`;
}
if (kiosk.on) {
  document.body.classList.add('kiosk');
  $('attract').hidden = false;
  attract();
  setInterval(() => { if ($('screen-title').classList.contains('active')) attract(); }, ATTRACT_MS);
  ['pointerdown', 'keydown'].forEach(ev => document.addEventListener(ev, armIdle));
  resetBoardIfNewDay();
}

// Test hook: lets automated QA read state without touching the game.
window.__tsd = state;
window.__tsdKiosk = kiosk;
