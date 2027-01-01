import { championLine } from './champion.js';
import { readChampion, CHAMPION_KEY } from './champion-store.js';
import { cleanBoard, cleanTally, tallySummary } from './booth.js';

export const BOARD_KEY = 'tsd.leaderboard.v1';
export const TALLY_KEY = 'tsd.booth.v1';

function readJson(storage, key) {
  try { return JSON.parse(storage?.getItem(key) ?? 'null'); } catch { return null; }
}

export function championMarkup(champion, { byId, portrait, esc }, emptyMessage) {
  if (!champion) return `<h2>The crown is open</h2><p>${esc(emptyMessage)}</p>`;
  const defence = `${champion.defences} ${champion.defences === 1 ? 'defence' : 'defences'}.`;
  return `<h2>${esc(champion.name)} holds the crown</h2><p>${esc(championLine(champion))} ${defence}</p><div class="champion-heroes">${champion.heroes.map(id => `<span>${portrait(byId[id])}<b>${byId[id].name}</b></span>`).join('')}</div>`;
}

export function paintBoardScreen({ storage, elements, byId, portrait, esc }) {
  const top = cleanBoard(readJson(storage, BOARD_KEY));
  elements.boardLive.innerHTML = top.length
    ? `<ol>${top.map((entry, i) => `<li class="${i === 0 ? 'lead' : ''}"><span>${i + 1}</span><b>${esc(entry.name)}</b><em>${entry.score}</em></li>`).join('')}</ol>`
    : '<p class="empty">No scores yet on this device. Be the first.</p>';

  const tally = tallySummary(cleanTally(readJson(storage, TALLY_KEY)));
  elements.boardStats.innerHTML = tally
    ? `${portrait(byId[tally.topHero])}<p>${byId[tally.topHero].name} is the most drafted hero on this device.</p><p><span class="num">${tally.rounds}</span> ${tally.rounds === 1 ? 'round' : 'rounds'} recorded</p><p><span class="num">${tally.beatRate}%</span> of them beat the coach</p>`
    : '';

  elements.boardChampion.innerHTML = championMarkup(readChampion(storage), { byId, portrait, esc }, 'Win a solo round to claim the crown.');
}

export function startBoardUpdates(window, paint) {
  const keys = new Set([BOARD_KEY, TALLY_KEY, CHAMPION_KEY, null]);
  const onStorage = event => { if (keys.has(event.key)) paint(); };
  window.addEventListener('storage', onStorage);
  const interval = window.setInterval(paint, 5000);
  return () => {
    window.removeEventListener('storage', onStorage);
    window.clearInterval(interval);
  };
}