// Ember Vale Courier — open-world postal RPG: shared constants for the valley, its
// 8 landmarks, 12 hidden places, 8-chapter story, contract board, shop upgrades,
// courier ranks, the fox companion Miso, 12 achievements and the festival lanterns.
export const WORLD_W = 110;
export const WORLD_H = 110;
export const TILE_W = 64;
export const TILE_H = 32;
export const DAY_SECONDS = 360;

export const LANDMARKS = [
  { id: 'post', name: 'Ember Post Office', x: 30, y: 62, kind: 'post', color: '#e4572e' },
  { id: 'windmill', name: 'Petal Windmill', x: 22, y: 46, kind: 'windmill', color: '#f2c14e' },
  { id: 'lighthouse', name: 'Gullcry Lighthouse', x: 88, y: 82, kind: 'lighthouse', color: '#f4f1de' },
  { id: 'castle', name: 'Thornwatch Keep', x: 78, y: 24, kind: 'castle', color: '#8d99ae' },
  { id: 'arch', name: 'Sun Arch', x: 55, y: 38, kind: 'arch', color: '#e9c46a' },
  { id: 'falls', name: 'Mistfall', x: 44, y: 18, kind: 'falls', color: '#7fd1e8' },
  { id: 'observatory', name: 'Starling Observatory', x: 94, y: 44, kind: 'observatory', color: '#b8a9e8' },
  { id: 'market', name: 'Bramble Market', x: 58, y: 74, kind: 'market', color: '#ef8354' },
];

export const QUESTS = [
  { from: 'post', to: 'windmill', item: 'a sack of golden flour', reward: 40, kind: 'timed',
    text: 'Carry golden flour to Petal Windmill' },
  { from: 'windmill', to: 'arch', item: 'a wind-chime of river glass', reward: 55, kind: 'fragile',
    text: 'Hang the river-glass chime at Sun Arch' },
  { from: 'arch', to: 'falls', item: 'a sealed jar of sunlight', reward: 70, kind: 'scenic',
    text: 'Take the jar of sunlight to Mistfall' },
  { from: 'falls', to: 'castle', item: 'a map of the old river road', reward: 90, kind: 'heavy',
    text: 'Deliver the river-road map to Thornwatch Keep' },
  { from: 'castle', to: 'observatory', item: 'a brass star compass', reward: 110, kind: 'fragile',
    text: 'Bring the star compass to the Observatory' },
  { from: 'observatory', to: 'lighthouse', item: 'a lens polished with moon sand', reward: 140, kind: 'timed',
    text: 'Carry the moon-sand lens to Gullcry Lighthouse' },
  { from: 'lighthouse', to: 'market', item: 'a crate of singing shells', reward: 160, kind: 'heavy',
    text: 'Bring the singing shells to Bramble Market' },
  { from: 'market', to: 'post', item: 'the Vale festival banner', reward: 220, kind: 'scenic',
    text: 'Return the festival banner to Ember Post Office' },
];

export const NPC_NAMES = ['Mabel', 'Tomas', 'Ivy', 'Rowan', 'Pip', 'Sera', 'Noor', 'Felix'];
export const NPC_LINES = [
  'The road east is fastest by cart.',
  'Stars are easy to gather after rain.',
  'Mistfall sings if you stand still.',
  'Mind the river ford below the arch.',
  'The lighthouse keeper loves warm bread.',
  'Follow the dotted route, courier!',
];


// ---- v2 systems: discovery, economy, contracts, progression -----------------
export const ZOOM = 1.18;

// 12 hidden places: walk close to discover (+coins, +reputation, journal entry).
export const HIDDEN_PLACES = [
  { id: 'h1', name: 'Whispering Stone Circle', x: 14, y: 30, kind: 'stones' },
  { id: 'h2', name: 'Old Ember Shrine', x: 38, y: 50, kind: 'shrine' },
  { id: 'h3', name: 'Firefly Hollow', x: 66, y: 56, kind: 'grove' },
  { id: 'h4', name: 'Sunken Bell Pond', x: 50, y: 88, kind: 'pond' },
  { id: 'h5', name: 'Giant\'s Doorstep', x: 70, y: 12, kind: 'stones' },
  { id: 'h6', name: 'Hermit\'s Tea Garden', x: 18, y: 84, kind: 'grove' },
  { id: 'h7', name: 'Crystal Grotto Mouth', x: 96, y: 30, kind: 'grotto' },
  { id: 'h8', name: 'Pirate Cache Cove', x: 100, y: 70, kind: 'pond' },
  { id: 'h9', name: 'Singing Pine Stand', x: 34, y: 8, kind: 'grove' },
  { id: 'h10', name: 'Ruined Toll Bridge', x: 60, y: 34, kind: 'stones' },
  { id: 'h11', name: 'Moonmoth Meadow', x: 84, y: 60, kind: 'grove' },
  { id: 'h12', name: 'First Courier\'s Grave', x: 26, y: 70, kind: 'shrine' },
];

// Shop (B at Ember Post Office or Bramble Market): coins finally buy power.
export const UPGRADES = [
  { id: 'horseshoes', name: 'Swift Horseshoes', cost: 120, desc: 'Pony cart +25% speed everywhere' },
  { id: 'satchel', name: 'Big Satchel', cost: 100, desc: '+25% delivery rewards, heavy parcels no longer slow you' },
  { id: 'magnet', name: 'Star Magnet', cost: 80, desc: 'Fallen stars fly to you from twice as far' },
  { id: 'lantern', name: 'Ember Lantern', cost: 60, desc: 'Warm light at night, fireflies gather round' },
  { id: 'boots', name: 'Trail Boots', cost: 90, desc: 'Walk +15%, sprint stamina drains half as fast' },
  { id: 'cloak', name: 'Weather Cloak', cost: 70, desc: 'Rain and fog no longer slow your route' },
];

// Contract board (C at any landmark): pick 1 of 3 generated side contracts.
export const CONTRACT_KINDS = {
  timed: { label: '◷ Timed', desc: 'Beat the clock for a bonus' },
  fragile: { label: '◇ Fragile', desc: 'Sprinting and rough ground crack it' },
  heavy: { label: '▲ Heavy', desc: 'Slows you down, pays extra' },
  scenic: { label: '✦ Scenic', desc: 'A calm run, discovery bonus on the way' },
};
export const CONTRACT_ITEMS = [
  'a crate of dawn peaches', 'a letter sealed with blue wax', 'a clockwork songbird',
  'a bundle of star charts', 'a pot of wild honey', 'a violin in a green case',
  'a sack of river pearls', 'a wedding cake, three tiers', 'a bag of glowing seeds',
  'a brass telescope', 'a quilt stitched with maps', 'a jar of bottled thunder',
];

// v3: Miso the fox companion trots after the courier everywhere (hearts included).
export const PET = { name: 'Miso', species: 'fox' };

// v3 festival dressing: lantern strings over every landmark, capped fireworks at dusk.
export const FESTIVAL = { lanternsPerString: 9, stringsPerLandmark: 2, fireworkCap: 220 };

// v3 achievements (V panel): every one is judged from real play state below.
export const ACHIEVEMENTS = [
  { id: 'first-delivery', icon: '✉', name: 'First Parcel', desc: 'Deliver your first parcel' },
  { id: 's-rating', icon: '★', name: 'Flawless Run', desc: 'Earn an S delivery rating' },
  { id: 'contract-pro', icon: '✦', name: 'Contract Pro', desc: 'Complete 3 contract-board jobs' },
  { id: 'explorer', icon: '◎', name: 'Vale Explorer', desc: 'Discover 8 of the 20 places' },
  { id: 'hidden-hunter', icon: '❀', name: 'Hidden Hunter', desc: 'Find 6 of the 12 hidden places' },
  { id: 'all-places', icon: '♛', name: 'Every Corner Known', desc: 'Discover all 20 places' },
  { id: 'star-gatherer', icon: '✧', name: 'Star Gatherer', desc: 'Gather 25 fallen stars' },
  { id: 'well-equipped', icon: '⚒', name: 'Well Equipped', desc: 'Own 3 shop upgrades' },
  { id: 'full-kit', icon: '♜', name: 'The Full Kit', desc: 'Own all 6 shop upgrades' },
  { id: 'vale-friend', icon: '♥', name: 'Friend of the Vale', desc: 'Talk with 4 different valley folk' },
  { id: 'kind-courier', icon: '❧', name: 'Kind Courier', desc: 'Recover 2 lost parcels' },
  { id: 'festival-hero', icon: '♫', name: 'Festival Hero', desc: 'Finish the 8-chapter story' },
];

// [current, target] for an achievement, read straight from live game state.
export function achievementProgress(id, s) {
  const hidden = [...s.discovered].filter((d) => d.startsWith('h')).length;
  const upgrades = Object.keys(s.upgrades || {}).filter((k) => s.upgrades[k]).length;
  switch (id) {
    case 'first-delivery': return [Math.min(1, s.deliveries), 1];
    case 's-rating': return [Math.min(1, s.ratings.S), 1];
    case 'contract-pro': return [Math.min(3, s.contractsDone || 0), 3];
    case 'explorer': return [Math.min(8, s.discovered.size), 8];
    case 'hidden-hunter': return [Math.min(6, hidden), 6];
    case 'all-places': return [Math.min(20, s.discovered.size), 20];
    case 'star-gatherer': return [Math.min(25, s.starsCollected), 25];
    case 'well-equipped': return [Math.min(3, upgrades), 3];
    case 'full-kit': return [Math.min(6, upgrades), 6];
    case 'vale-friend': return [Math.min(4, s.talkedTo.size), 4];
    case 'kind-courier': return [Math.min(2, s.lostFound || 0), 2];
    case 'festival-hero': return [Math.min(8, s.questIndex), 8];
    default: return [0, 1];
  }
}

export const RANKS = [
  { at: 0, title: 'Apprentice Courier' }, { at: 60, title: 'Road Runner' },
  { at: 140, title: 'Vale Postrider' }, { at: 260, title: 'Storm Courier' },
  { at: 420, title: 'Legend of the Ember Road' },
];

// NPC dialogue follows your story stage, plus a hint toward undiscovered places.
export const NPC_STAGE_LINES = [
  ['First day on the road? The windmill road is kind.', 'Mind the ford below Sun Arch.'],
  ['Heard the chime ring? The valley is waking up.', 'Stars gather where the grass is darkest.'],
  ['Mistfall at dusk — stand still and listen.', 'The keep pays well for careful couriers.'],
  ['The observatory folk watch more than stars.', 'Rain makes meadows slow. Roads, always roads.'],
  ['A lens of moon sand! Careful with that one.', 'The lighthouse beam points home.'],
  ['Singing shells fetch a price at Bramble Market.', 'Check the contract board, coin is coin.'],
  ['The festival banner — the whole vale is waiting!', 'You have the look of a legend now.'],
  ['Festival day! Best courier the vale ever had.', 'Contracts never end for the willing.'],
];
