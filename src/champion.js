import { HEROES } from './heroes.js';
import { aiPick } from './engine.js';

const knownHeroes = new Set(HEROES.map(hero => hero.id));

export function championPick(champion, red, blue, taken) {
  const ownPick = champion.heroes.find(id => !taken.includes(id));
  return ownPick ?? aiPick(red, blue, taken, 1, 1);
}

export function settleRound(champion, round) {
  if (!round || typeof round !== 'object' || round.challenge) return champion;

  if (!champion && round.mode === 'solo' && round.won) {
    return { name: round.name, heroes: [...round.blue], defences: 0, at: round.at };
  }

  if (!champion || round.mode !== 'champion') return champion;
  if (round.won) return { name: round.name, heroes: [...round.blue], defences: 0, at: round.at };
  return { ...champion, defences: champion.defences + 1 };
}

export function cleanChampion(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw) ||
    typeof raw.name !== 'string' || !raw.name.trim() || raw.name.length > 14 ||
    !Array.isArray(raw.heroes) || raw.heroes.length !== 5 ||
    !Number.isSafeInteger(raw.defences) || raw.defences < 0 ||
    !Number.isSafeInteger(raw.at) || raw.at < 0) return null;

  const heroes = new Set(raw.heroes);
  if (heroes.size !== 5 || raw.heroes.some(id => !knownHeroes.has(id))) return null;

  return { name: raw.name, heroes: [...raw.heroes], defences: raw.defences, at: raw.at };
}

export function championLine(champion) {
  if (champion.defences === 0) return `${champion.name} is the new champion.`;
  if (champion.defences === 1) return `${champion.name} has defended the crown once.`;
  return `${champion.name} has defended the crown ${champion.defences} times.`;
}