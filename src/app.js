import { HEROES, byId } from './heroes.js';
import { heroIndexForKey, HERO_KEYS, pickAnnouncement } from './a11y.js';
import { createSound } from './sound.js';
import { isKiosk, boardDay, needsReset, msUntilMidnight, attractIndex, KIOSK_IDLE_MS, ATTRACT_MS } from './booth.js';
import { PICK_ORDER, PICK_SECONDS, aiPick, autoPick, simulate, draftScore, explainDraft, explainLine } from './engine.js';

const $ = id => document.getElementById(id);
const BOARD_KEY = 'tsd.leaderboard.v1';
const sound = createSound(window.localStorage);
const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
function announce(text) { const a = $('announcer'); a.textContent = ''; setTimeout(() => { a.textContent = text; }, 30); }
const state = { name: '', blue: [], red: [], turn: 0, timer: null, left: PICK_SECONDS, seed: 1, result: null, battleTimers: [] };

function show(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.toggle('active', s.id === id));
}

function initials(name) { return name.slice(0, 2).toUpperCase(); }
function esc(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

function renderPool() {
  const taken = [...state.blue, ...state.red];
  const yourTurn = PICK_ORDER[state.turn] === 'blue';
  $('pool').innerHTML = HEROES.map((h, i) => {
    const side = state.blue.includes(h.id) ? 'taken-blue' : state.red.includes(h.id) ? 'taken-red' : '';
    const disabled = taken.includes(h.id) || !yourTurn ? 'disabled' : '';
    return `<button class="hero ${side}" data-id="${h.id}" role="listitem" ${disabled} aria-label="${h.name}, ${h.role}. ${h.blurb} Key ${HERO_KEYS[i]}." aria-keyshortcuts="${HERO_KEYS[i]}"><kbd class="key" aria-hidden="true">${HERO_KEYS[i]}</kbd>
      <div class="emblem" style="background:var(--${h.role})">${initials(h.name)}</div>
      <div class="name">${h.name}</div><div class="role">${h.role}</div>
      <div class="tags">${h.tags.join(' · ')}</div></button>`;
  }).join('');
}

function renderSlots() {
  const slot = (team, i) => team[i] ? `<li class="filled">${byId[team[i]].name}</li>` : '<li></li>';
  $('blue-slots').innerHTML = [0, 1, 2, 3, 4].map(i => slot(state.blue, i)).join('');
  $('red-slots').innerHTML = [0, 1, 2, 3, 4].map(i => slot(state.red, i)).join('');
  $('pick-count').textContent = `Pick ${Math.min(state.turn + 1, 10)} of 10`;
}

function startClock() {
  clearInterval(state.timer);
  state.left = PICK_SECONDS;
  $('timer').textContent = state.left;
  $('timer').classList.remove('low');
  state.timer = setInterval(() => {
    state.left -= 1;
    $('timer').textContent = Math.max(0, state.left);
    $('timer').classList.toggle('low', state.left <= 2);
    if (state.left <= 0) {
      clearInterval(state.timer);
      const id = autoPick(state.blue, state.red, [...state.blue, ...state.red]);
      $('ai-note').textContent = `Time ran out, so ${byId[id].name} was locked in for you.`;
      commit('blue', id);
    }
  }, 1000);
}

function nextTurn() {
  renderSlots();
  if (state.turn >= PICK_ORDER.length) return finishDraft();
  const side = PICK_ORDER[state.turn];
  renderPool();
  if (side === 'blue') {
    $('turn-label').textContent = 'Your pick';
    startClock();
    const first = $('pool').querySelector('.hero:not(:disabled)');
    if (first && !$('pool').contains(document.activeElement)) first.focus({ preventScroll: true });
  } else {
    clearInterval(state.timer);
    $('turn-label').textContent = 'AI Coach picking';
    $('timer').textContent = '…';
    setTimeout(() => {
      const id = aiPick(state.red, state.blue, [...state.blue, ...state.red]);
      $('ai-note').textContent = `AI Coach takes ${byId[id].name}: ${byId[id].blurb}`;
      commit('red', id);
    }, 700);
  }
}

function commit(side, id) {
  if (!id || state.blue.includes(id) || state.red.includes(id) || PICK_ORDER[state.turn] !== side) return;
  state[side].push(id);
  state.turn += 1;
  sound.play(side === 'blue' ? 'pick' : 'lock');
  announce(pickAnnouncement(side, byId[id], state.turn));
  nextTurn();
}

function finishDraft() {
  clearInterval(state.timer);
  state.result = simulate(state.blue, state.red, state.seed);
  show('screen-battle');
  const r = state.result;
  const step = reducedMotion() ? 1500 : 3000;
  $('phases').innerHTML = r.phases.map((p, i) => `<div class="phase" id="ph-${i}"><b>${p.label}</b>
    <div class="bar"><i style="width:50%"></i></div>
    <div class="verdict">&nbsp;</div><small>Your odds: ${p.blueChance}%</small></div>`).join('');
  state.battleTimers = r.phases.map((p, i) => setTimeout(() => {
    const el = $(`ph-${i}`);
    el.classList.add('on');
    el.querySelector('i').style.width = `${p.blueChance}%`;
    el.querySelector('.verdict').textContent = p.winner === 'blue' ? 'You take it' : 'AI Coach takes it';
    announce(`${p.label}: ${p.winner === 'blue' ? 'you take it' : 'AI Coach takes it'}.`);
  }, 600 + i * step));
  state.battleTimers.push(setTimeout(showResult, 600 + r.phases.length * step + 400));
}

function loadBoard() {
  try { return JSON.parse(localStorage.getItem(BOARD_KEY)) || []; } catch { return []; }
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
  el.innerHTML = `<h3>Today's board</h3><ol>${top.map(e => `<li class="${e === mine ? 'me' : ''}">${esc(e.name)} · ${e.score}</li>`).join('')}</ol>`;
}

function showResult() {
  state.battleTimers.forEach(clearTimeout);
  const r = state.result;
  if (!r || r.shown) return;
  r.shown = true;
  const score = draftScore(r);
  const { top, entry } = saveScore(state.name, score);
  $('result-title').textContent = r.winner === 'blue' ? 'Your draft wins' : 'AI Coach wins';
  $('result-score').textContent = score;
  $('result-tip').textContent = r.tip;
  const list = team => team.map(id => `${byId[id].name} <small>(${byId[id].role})</small>`).join('<br>');
  $('result-teams').innerHTML = `<div><b style="color:var(--blue)">You</b><br>${list(state.blue)}</div><div><b style="color:var(--red)">AI Coach</b><br>${list(state.red)}</div>`;
  renderWhy();
  sound.play(r.winner === 'blue' ? 'win' : 'lose');
  announce(`${r.winner === 'blue' ? 'Your draft wins' : 'AI Coach wins'}. Score ${score}. ${r.tip}`);
  renderBoard($('board-result'), top, entry);
  show('screen-result');
  armIdle();
}

function renderWhy() {
  const ex = explainDraft(state.blue, state.red);
  $('why-list').innerHTML = ex.map(e => {
    const gained = [...e.synergies.map(s => `<span class="chip syn">${esc(s)}</span>`), ...e.counters.map(c => `<span class="chip ctr">${esc(c)}</span>`)];
    const reply = e.answer ? `AI answer: <b>${esc(e.answer.name)}</b>${e.answer.counters.length ? ` <small>(${esc(e.answer.counters.join('; '))})</small>` : ''}` : 'No AI reply after this pick';
    return `<li aria-label="${esc(explainLine(e))}"><div class="why-pick"><b>${esc(e.name)}</b> <small>${esc(e.role)}</small><span class="phase-tag">${esc(e.phaseLabel)}</span></div>
      <div class="why-gain">${gained.length ? gained.join('') : '<span class="chip none">raw stats only</span>'}</div>
      <div class="why-reply">${reply}</div></li>`;
  }).join('');
}

function drawCard() {
  const c = $('card'), g = c.getContext('2d'), r = state.result;
  g.fillStyle = '#0b1020'; g.fillRect(0, 0, 720, 1280);
  g.fillStyle = '#ffd166'; g.font = 'bold 64px system-ui'; g.fillText('Hero Draft Arena', 48, 140); g.font = 'bold 28px system-ui'; g.fillText('30-Second AI Showdown', 48, 182);
  g.fillStyle = '#eef2ff'; g.font = 'bold 48px system-ui';
  g.fillText(r.winner === 'blue' ? `${state.name} beat the AI Coach` : `${state.name} vs the AI Coach`, 48, 240);
  g.fillStyle = '#ffd166'; g.font = 'bold 120px system-ui'; g.fillText(String(draftScore(r)), 48, 400);
  g.font = '32px system-ui'; g.fillStyle = '#9aa5c8';
  state.blue.forEach((id, i) => g.fillText(`${byId[id].name} · ${byId[id].role}`, 48, 500 + i * 48));
  g.fillStyle = '#eef2ff'; g.font = '30px system-ui';
  wrap(g, r.tip, 48, 800, 620, 40);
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

function start() {
  const name = $('player-name').value.trim();
  if (!name) { $('player-name').focus(); $('player-name').reportValidity(); return; }
  Object.assign(state, { name, blue: [], red: [], turn: 0, seed: Date.now() & 0xffffffff, result: null });
  $('ai-note').textContent = '';
  show('screen-draft');
  nextTurn();
}

$('btn-start').addEventListener('click', start);
$('player-name').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); start(); } });
$('pool').addEventListener('click', e => {
  const b = e.target.closest('.hero');
  if (b && !b.disabled) { clearInterval(state.timer); commit('blue', b.dataset.id); }
});
$('btn-skip').addEventListener('click', showResult);
function clearCardDownload() {
  const previous = $('card-download-link');
  if (previous) {
    URL.revokeObjectURL(previous.href);
    previous.remove();
  }
}
function toTitle() {
  clearCardDownload();
  clearTimeout(kiosk.idle);
  show('screen-title');
  renderBoard($('board-title'), loadBoard(), null);
  $('player-name').select();
}
$('btn-again').addEventListener('click', toTitle);
$('btn-card').addEventListener('click', () => {
  clearCardDownload();
  // Keep a real, accessible download link available if automatic saving is blocked.
  const png = drawCard();
  const bytes = Uint8Array.from(atob(png.split(',')[1]), ch => ch.charCodeAt(0));
  const a = document.createElement('a');
  a.id = 'card-download-link';
  a.href = URL.createObjectURL(new Blob([bytes], { type: 'image/png' }));
  a.download = `hero-draft-arena-${state.name}.png`;
  a.textContent = 'Download PNG if the card did not save';
  a.style.color = 'var(--blue)';
  a.style.textAlign = 'center';
  $('btn-card').insertAdjacentElement('afterend', a);
  a.click();
  announce('Result card ready. If it did not save, use the download PNG link.');
});
renderBoard($('board-title'), loadBoard(), null);

// Keyboard play: 1-9, 0, -, = pick heroes in roster order on your turn.
document.addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.target.matches?.('input, textarea')) return;
  if (!$('screen-draft').classList.contains('active') || PICK_ORDER[state.turn] !== 'blue') return;
  const i = heroIndexForKey(e.key);
  if (i < 0) return;
  const id = HEROES[i].id;
  if (state.blue.includes(id) || state.red.includes(id)) { announce(`${HEROES[i].name} is already taken.`); return; }
  e.preventDefault(); clearInterval(state.timer); commit('blue', id);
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
      : '<p class="empty">No scores yet today. Be the first.</p>';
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
    try { localStorage.removeItem(BOARD_KEY); localStorage.setItem(DAY_KEY, boardDay(now)); } catch { /* ignore */ }
    if ($('screen-title').classList.contains('active')) renderBoard($('board-title'), [], null);
  }
  setTimeout(resetBoardIfNewDay, msUntilMidnight(new Date()) + 1000);
}
function attract() {
  const h = HEROES[attractIndex(kiosk.tick++, HEROES.length)];
  $('attract').innerHTML = `<div class="emblem" style="background:var(--${h.role})">${initials(h.name)}</div><div><b>${h.name}</b> <small>${h.role}</small><br><span>${h.blurb}</span></div>`;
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
