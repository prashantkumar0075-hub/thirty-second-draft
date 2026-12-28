// Original hero portraits, drawn as flat vector busts on a 100 x 100 grid.
// One function per hero keeps every silhouette different, so the roster can be
// read from across a booth. The same art is used on cards, in the arena, on the
// result card and on the leaderboard screen.
const INK = '#160b2e';
const PAPER = '#fff4e0';

export const ROLE_COLORS = {
  Vanguard: '#3f7bff', Striker: '#ff5a36', Arcanist: '#a24bff', Warden: '#1fb57a', Skirmisher: '#ff3f8e',
};

const eye = (x, y, r = 4, fill = PAPER) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const shoulders = (fill, y = 78) => `<path d="M8 100 Q12 ${y} 34 ${y - 2} L66 ${y - 2} Q88 ${y} 92 100Z" fill="${fill}"/>`;

const BUSTS = {
  // Monsoon: a cloud for a helm, a lightning bolt for a visor.
  brine: () => `${shoulders('#26408f')}<rect x="32" y="40" width="36" height="40" rx="10" fill="#7fb2ff"/>
    <path d="M18 48a14 14 0 0 1 8-26 20 20 0 0 1 38-4 15 15 0 0 1 20 30Z" fill="${PAPER}"/>
    <path d="M30 56h22l-6 8h26L40 84l6-13H32Z" fill="#ffd23f"/><path d="M14 58l-4 12M22 60l-4 12M84 56l-4 12M92 58l-4 12" stroke="#7fb2ff" stroke-width="4" stroke-linecap="round"/>`,
  // Citadel: a castle tower with two arrow slits.
  quarry: () => `${shoulders('#5a6480', 74)}<path d="M24 82V26h11v9h10v-9h10v9h10v-9h11v56Z" fill="#c3cbe0"/>
    <path d="M24 46h52M24 62h52M40 46v16M60 62v20M50 35v11" stroke="#8d98b8" stroke-width="3"/>
    <rect x="35" y="48" width="8" height="13" rx="2" fill="${INK}"/><rect x="57" y="48" width="8" height="13" rx="2" fill="${INK}"/>
    <rect x="38" y="51" width="3" height="6" fill="#ffd23f"/><rect x="60" y="51" width="3" height="6" fill="#ffd23f"/>`,
  // Skybolt: a feathered hood and one bright scope.
  kestrel: () => `${shoulders('#8b2c12')}<path d="M50 8 82 44Q80 78 50 86 20 78 18 44Z" fill="#ffb02e"/><path d="M50 24 70 46q-2 24-20 30-18-6-20-30Z" fill="${INK}"/>
    <circle cx="59" cy="50" r="11" fill="#2ee6c5"/><circle cx="59" cy="50" r="4" fill="${INK}"/><path d="M59 35v7M59 58v7M44 50h7M67 50h9" stroke="${PAPER}" stroke-width="2.5"/>
    ${eye(40, 50, 3.5)}<path d="M80 18 94 6l-3 17-10 4Z" fill="${PAPER}"/><path d="M72 32 88 14" stroke="${PAPER}" stroke-width="3"/>`,
  // Bloodfang: a wolf jaw worn as a mask.
  marrow: () => `${shoulders('#5e0f1c')}<path d="M20 20 36 34h28L80 20l2 34-14 28H32L18 54Z" fill="#b3202e"/><path d="M28 46l16 6-14 5ZM72 46l-16 6 14 5Z" fill="#ffd23f"/>
    <path d="M30 64h40l-8 20H38Z" fill="${INK}"/><path d="M33 64l4 12 5-12ZM45 64l5 9 5-9ZM58 64l5 12 4-12Z" fill="${PAPER}"/><path d="M50 34v22" stroke="#7a1420" stroke-width="4"/>`,
  // Cyclone: racing goggles and a scarf caught mid-spin.
  gale: () => `${shoulders('#0c6b62')}<circle cx="50" cy="46" r="26" fill="#ffcf9e"/><path d="M22 42Q26 10 58 14q28 4 20 30L68 32 54 38 44 28 32 42Z" fill="#12a594"/>
    <rect x="24" y="40" width="52" height="8" fill="${INK}"/><circle cx="39" cy="46" r="11" fill="${PAPER}"/><circle cx="62" cy="46" r="11" fill="${PAPER}"/><circle cx="39" cy="46" r="7" fill="#ff7a1a"/><circle cx="62" cy="46" r="7" fill="#ff7a1a"/>
    <path d="M22 72q28 14 56-2 16-8 18-26-4 34-24 42-24 8-50-4Z" fill="#ffd23f"/>`,
  // Meteor: a cratered rock with a burning tail.
  vantage: () => `${shoulders('#3a1d6e')}<path d="M44 20Q66 2 94 6 82 16 88 30 76 30 78 46Z" fill="#ff7a1a"/><path d="M54 24Q70 12 84 14 74 22 76 36Z" fill="#ffd23f"/>
    <circle cx="46" cy="50" r="29" fill="#7d5ba6"/><circle cx="32" cy="38" r="6" fill="#5f4386"/><circle cx="58" cy="34" r="4" fill="#5f4386"/><circle cx="58" cy="68" r="6" fill="#5f4386"/>
    <path d="M28 52l14 3-3 7H29ZM64 52l-14 3 3 7h10Z" fill="#ffd23f"/>`,
  // Nightshade: a bent witch hat with one poisonous berry.
  tallow: () => `${shoulders('#2c1250')}<path d="M32 46h36v22q-4 16-18 18-14-2-18-18Z" fill="#b8e986"/><path d="M8 48q42-14 84 0-42 14-84 0Z" fill="#4c1d95"/>
    <path d="M28 44Q34 8 72 6q-8 8-2 38-20-6-42 0Z" fill="#6d28d9"/><path d="M29 40q20-7 40 0l1 6q-22-7-42 0Z" fill="#ff3f8e"/>
    <path d="M36 58l10 3-9 4ZM64 58l-10 3 9 4Z" fill="${INK}"/><path d="M43 73q7 5 14 0" stroke="${INK}" stroke-width="3" fill="none"/><circle cx="74" cy="9" r="7" fill="#ff3f8e"/><circle cx="72" cy="7" r="2" fill="${PAPER}"/>`,
  // Tempest: half clear sky, half storm.
  halcyon: () => `${shoulders('#1b2f6b')}<path d="M50 18a30 30 0 0 0 0 60Z" fill="#ffd23f"/><path d="M50 18a30 30 0 0 1 0 60Z" fill="#33418f"/>
    <path d="M14 48H4M20 26l-8-8M20 70l-8 8M42 12 40 2" stroke="#ffd23f" stroke-width="5" stroke-linecap="round"/>
    <path d="M66 14a10 10 0 0 1 18 6 9 9 0 0 1 4 17H66Z" fill="#c8d4ff"/><path d="M78 40l-8 14h8l-4 14 14-18h-8l6-10Z" fill="#2ee6c5"/>${eye(38, 48, 5, INK)}${eye(61, 48, 5, PAPER)}<path d="M38 62q12 8 24 0" stroke="${INK}" stroke-width="3" fill="none"/>`,
  // Banyan: a canopy for hair, hanging roots for a beard.
  ironleaf: () => `${shoulders('#4a2c12')}<rect x="32" y="36" width="36" height="36" rx="8" fill="#b07a45"/><path d="M12 44a16 16 0 0 1 8-26 22 22 0 0 1 38-8 20 20 0 0 1 28 18 13 13 0 0 1 0 18Q50 34 12 44Z" fill="#0b5c3c"/>
    <circle cx="30" cy="26" r="5" fill="#7ee2a8"/><circle cx="62" cy="20" r="6" fill="#7ee2a8"/><circle cx="76" cy="36" r="4" fill="#7ee2a8"/>
    <path d="M34 66v24M42 68v28M50 68v26M58 68v28M66 66v24" stroke="#7a4a1f" stroke-width="5" stroke-linecap="round"/>${eye(42, 54, 4, '#ffd23f')}${eye(58, 54, 4, '#ffd23f')}`,
  // Harpoon: a brass diving helmet and the hook over one shoulder.
  wren: () => `${shoulders('#0f4c5c')}<path d="M84 96V34q0-16-12-16" stroke="${PAPER}" stroke-width="5" fill="none"/><path d="M78 12 64 20l14 7Z" fill="${PAPER}"/>
    <circle cx="46" cy="48" r="29" fill="#e0a030"/><circle cx="46" cy="48" r="19" fill="#0b2f3a"/><circle cx="46" cy="48" r="19" fill="none" stroke="#8f5f12" stroke-width="4"/>
    <path d="M46 29v38M27 48h38" stroke="#8f5f12" stroke-width="3"/>${eye(39, 43, 4, '#2ee6c5')}${eye(54, 43, 4, '#2ee6c5')}<circle cx="20" cy="66" r="4" fill="#8f5f12"/><circle cx="72" cy="66" r="4" fill="#8f5f12"/>`,
  // Umbra: a crescent hood with nothing inside but two eyes.
  sable: () => `<path d="M6 100Q14 66 34 62l32 0Q86 66 94 100Z" fill="#2a1240"/><path d="M50 6Q90 18 84 60 78 86 50 88 22 86 16 60 10 18 50 6Z" fill="#7a2a8f"/><path d="M50 22Q76 30 72 58 68 78 50 80 32 78 28 58 24 30 50 22Z" fill="${INK}"/>
    <path d="M34 50q9-2 13 6-10 3-13-6ZM66 50q-9-2-13 6 10 3 13-6Z" fill="#ff3f8e"/><path d="M50 6q-6 10 0 18 6-8 0-18Z" fill="#ff3f8e"/>`,
  // Firebrand: a head of live flame.
  cinder: () => `${shoulders('#4a0d1d')}<path d="M50 2q6 14 18 16 0-6-3-10 24 16 19 44-4 26-34 28-30-2-34-28-3-20 12-32 0 8 5 12 4-20 17-30Z" fill="#ff5a36"/><path d="M50 26q18 12 20 32-2 18-20 20-18-2-20-20 2-10 8-14 2 6 6 6 0-14 6-24Z" fill="#ffd23f"/>
    <path d="M36 56l12 4-10 5ZM64 56l-12 4 10 5Z" fill="${INK}"/><path d="M42 71h16" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>`,
};

export function portrait(hero, { size = 100, title = false } = {}) {
  const color = ROLE_COLORS[hero.role];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="${size}" height="${size}" ${title ? `role="img" aria-label="${hero.name}"` : 'aria-hidden="true"'}><rect width="100" height="100" fill="${color}"/><path d="M0 100 100 0v100Z" fill="#160b2e" opacity=".16"/>${BUSTS[hero.id]()}</svg>`;
}

export const portraitUrl = hero => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(portrait(hero, { size: 200 }))}`;
export const hasArt = id => typeof BUSTS[id] === 'function';
