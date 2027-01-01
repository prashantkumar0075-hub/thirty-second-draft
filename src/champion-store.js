import { cleanChampion, settleRound } from './champion.js';

export const CHAMPION_KEY = 'tsd.champion.v1';

export function readChampion(storage) {
  try { return cleanChampion(JSON.parse(storage?.getItem(CHAMPION_KEY) ?? 'null')); } catch { return null; }
}

export function writeChampion(storage, champion) {
  if (!storage) return false;
  try {
    storage.setItem(CHAMPION_KEY, JSON.stringify(champion));
    return true;
  } catch {
    return false;
  }
}

export function settleChampion(storage, champion, round) {
  const next = settleRound(champion, round);
  if (next !== champion) writeChampion(storage, next);
  return next;
}