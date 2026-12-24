// Ember Vale Courier: shared constants for the valley, its landmarks and its delivery route.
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
  { from: 'post', to: 'windmill', item: 'a sack of golden flour', reward: 40,
    text: 'Carry golden flour to Petal Windmill' },
  { from: 'windmill', to: 'arch', item: 'a wind-chime of river glass', reward: 55,
    text: 'Hang the river-glass chime at Sun Arch' },
  { from: 'arch', to: 'falls', item: 'a sealed jar of sunlight', reward: 70,
    text: 'Take the jar of sunlight to Mistfall' },
  { from: 'falls', to: 'castle', item: 'a map of the old river road', reward: 90,
    text: 'Deliver the river-road map to Thornwatch Keep' },
  { from: 'castle', to: 'observatory', item: 'a brass star compass', reward: 110,
    text: 'Bring the star compass to the Observatory' },
  { from: 'observatory', to: 'lighthouse', item: 'a lens polished with moon sand', reward: 140,
    text: 'Carry the moon-sand lens to Gullcry Lighthouse' },
  { from: 'lighthouse', to: 'market', item: 'a crate of singing shells', reward: 160,
    text: 'Bring the singing shells to Bramble Market' },
  { from: 'market', to: 'post', item: 'the Vale festival banner', reward: 220,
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
