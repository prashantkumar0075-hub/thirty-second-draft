// Original roster for Thirty-Second Draft. All names, roles and kits are original.
// Stats are 1-5. Tags drive synergy and counter logic.
export const ROLES = ['Vanguard', 'Striker', 'Arcanist', 'Warden', 'Skirmisher'];

export const HEROES = [
  { id: 'brine',    name: 'Monsoon',    role: 'Vanguard',   early: 3, late: 3, engage: 5, peel: 2, damage: 2, tags: ['engage', 'frontline'],      blurb: 'Storm-front tank who drags a whole fight onto his terms.' },
  { id: 'quarry',   name: 'Citadel',   role: 'Vanguard',   early: 2, late: 4, engage: 2, peel: 5, damage: 2, tags: ['anti-dive', 'frontline'],   blurb: 'Stone bulwark. Divers bounce off him.' },
  { id: 'kestrel',  name: 'Skybolt',  role: 'Striker',    early: 2, late: 5, engage: 1, peel: 1, damage: 5, tags: ['scaling', 'poke'],          blurb: 'Long-range marksman who owns the late game.' },
  { id: 'marrow',   name: 'Bloodfang',   role: 'Striker',    early: 4, late: 3, engage: 2, peel: 1, damage: 4, tags: ['sustain', 'early'],         blurb: 'Lifestealing brawler who wins lane early.' },
  { id: 'gale',     name: 'Cyclone',     role: 'Striker',    early: 3, late: 4, engage: 2, peel: 1, damage: 4, tags: ['mobility', 'skirmish'],     blurb: 'Dash-heavy gunner who never stands still.' },
  { id: 'vantage',  name: 'Meteor',  role: 'Arcanist',   early: 3, late: 4, engage: 1, peel: 2, damage: 4, tags: ['poke', 'siege'],            blurb: 'Artillery caster who chips towers and teams.' },
  { id: 'tallow',   name: 'Nightshade',   role: 'Arcanist',   early: 3, late: 3, engage: 3, peel: 1, damage: 5, tags: ['burst', 'pick'],            blurb: 'Poison witch who deletes one target per fight.' },
  { id: 'halcyon',  name: 'Tempest',  role: 'Arcanist',   early: 2, late: 5, engage: 3, peel: 3, damage: 4, tags: ['zone', 'scaling'],          blurb: 'Weather mage whose storms split late teamfights.' },
  { id: 'ironleaf', name: 'Banyan', role: 'Warden',     early: 2, late: 4, engage: 1, peel: 5, damage: 1, tags: ['peel', 'sustain'],          blurb: 'Ancient-root guardian who keeps carries alive.' },
  { id: 'wren',     name: 'Harpoon',     role: 'Warden',     early: 4, late: 2, engage: 4, peel: 2, damage: 2, tags: ['engage', 'roam'],           blurb: 'Hook-and-roam support who starts fights.' },
  { id: 'sable',    name: 'Umbra',    role: 'Skirmisher', early: 3, late: 3, engage: 4, peel: 1, damage: 4, tags: ['dive', 'burst'],            blurb: 'Shadow assassin who jumps the backline.' },
  { id: 'cinder',   name: 'Firebrand',   role: 'Skirmisher', early: 5, late: 2, engage: 3, peel: 1, damage: 4, tags: ['early', 'skirmish'],        blurb: 'Ember duelist who snowballs the first minutes.' },
];

// Tag pairs that work together on the same team (weight = bonus).
export const SYNERGIES = [
  { a: 'engage', b: 'burst',     w: 3, why: 'engage sets up burst' },
  { a: 'engage', b: 'zone',      w: 2, why: 'engage lands inside zones' },
  { a: 'peel',   b: 'scaling',   w: 3, why: 'peel protects a scaling carry' },
  { a: 'poke',   b: 'siege',     w: 2, why: 'poke plus siege breaks towers' },
  { a: 'anti-dive', b: 'scaling', w: 2, why: 'anti-dive keeps the carry safe' },
  { a: 'early',  b: 'roam',      w: 2, why: 'roams snowball early leads' },
  { a: 'dive',   b: 'engage',    w: 2, why: 'double engage collapses fast' },
  { a: 'sustain', b: 'frontline', w: 1, why: 'sustain keeps the front line up' },
];

// Tag on team X that punishes tag on team Y (weight = bonus to X).
export const COUNTERS = [
  { a: 'anti-dive', b: 'dive',    w: 3, why: 'anti-dive shuts down divers' },
  { a: 'peel',      b: 'dive',    w: 2, why: 'peel blunts dive' },
  { a: 'dive',      b: 'poke',    w: 2, why: 'divers reach fragile poke' },
  { a: 'early',     b: 'scaling', w: 2, why: 'early pressure ends games before scaling' },
  { a: 'engage',    b: 'siege',   w: 2, why: 'hard engage catches siege comps' },
  { a: 'poke',      b: 'sustain', w: -1, why: 'sustain heals off poke' },
  { a: 'zone',      b: 'engage',  w: 2, why: 'zones punish clumped engages' },
  { a: 'pick',      b: 'scaling', w: 2, why: 'picks kill carries before they scale' },
];

export const byId = Object.fromEntries(HEROES.map(h => [h.id, h]));
