// Screenshot scenes (?shot=cover|map|vehicle|quest): each stages the real game state —
// player, cart, Miso the fox, quest, contract, weather, discoveries, achievements and
// time of day — so every frame is a true render of play: dusk cover with festival
// lanterns and fireworks, fog-of-war map, rainy contract board, achievements panel.
import { LANDMARKS } from './config.js';

export function stageShot(name, state, helpers) {
  const byId = Object.fromEntries(LANDMARKS.map((l) => [l.id, l]));
  state.started = true;
  state.discovered = new Set(['post', 'windmill', 'arch', 'market', 'lighthouse', 'h2', 'h3', 'h8', 'h10']);
  state.upgrades = { horseshoes: true, lantern: true, satchel: true };
  // Achievements honestly earned by the staged stats below (no toast on staging).
  state.achievements = new Set(['first-delivery', 's-rating', 'explorer', 'well-equipped']);
  state.contractsDone = 2; state.lostFound = 1;
  state.talkedTo = new Set(['Mabel', 'Tomas', 'Ivy']);
  // Seed live firework sparks so dusk frames sparkle from the first render.
  const seedFireworks = (cx, cy) => {
    const colors = ['#ffcf3f', '#ff5e8a', '#4fd8ff', '#c39bff'];
    for (let b = 0; b < 3; b++) {
      for (let i = 0; i < 26; i++) {
        const a = i / 26 * Math.PI * 2;
        state.fireworks.push({
          x: cx + (b - 1) * 7 + Math.cos(a) * 1.9, y: cy - b * 2.5 + Math.sin(a) * 0.8,
          z: 118 + b * 24 + Math.sin(a) * 36,
          vx: Math.cos(a) * 0.7, vy: Math.sin(a) * 0.3, vz: Math.sin(a) * 16,
          t: 0.12 + b * 0.18, life: 2.6, color: colors[(b + i) % colors.length], r: 3.7,
        });
      }
    }
  };
  if (name === 'map') {
    state.questIndex = 3;
    state.player.x = 52; state.player.y = 40;
    state.dayPhase = 0.42;
    state.mapOpen = true;
    state.pet.x = 50.4; state.pet.y = 41.6;
    state.coins = 340; state.starsCollected = 21; state.reputation = 18; state.deliveries = 3;
  } else if (name === 'vehicle') {
    // Rainy dusk at Bramble Market: contract board open, fragile contract on the card.
    state.questIndex = 5;
    state.player.x = byId.market.x - 3;
    state.player.y = byId.market.y + 3.5;
    state.player.inCart = true;
    state.dayPhase = 0.74;
    state.weather = { kind: 'rain', t: 999 };
    state.pet.x = state.player.x + 2.3; state.pet.y = state.player.y + 1.4;
    state.achievements.add('contract-pro');
    state.coins = 385; state.starsCollected = 23; state.reputation = 24; state.deliveries = 5;
    state.ratings = { S: 2, A: 2, B: 1, C: 0 };
    helpers.refreshQuest();
    helpers.makeContracts();
    state.contractBoard[0] = {
      from: 'market', to: 'lighthouse', kind: 'fragile',
      item: 'a wedding cake, three tiers', reward: 210,
      text: 'Contract: carry it to Gullcry Lighthouse',
    };
    state.overlay = 'contracts';
  } else if (name === 'quest') {
    // Festival night at the post office: achievements panel (10/12 earned by the
    // staged stats), Miso at heel, lanterns and fireworks behind the panel.
    state.questIndex = 8;
    state.player.x = byId.post.x - 5;
    state.player.y = byId.post.y + 5;
    state.player.inCart = false;
    state.pet.x = state.player.x + 2.2; state.pet.y = state.player.y + 1.5;
    state.dayPhase = 0.97;
    state.coins = 640; state.starsCollected = 41; state.reputation = 46; state.deliveries = 11;
    state.ratings = { S: 5, A: 4, B: 2, C: 0 };
    state.discovered = new Set(['post', 'windmill', 'arch', 'falls', 'castle', 'observatory', 'lighthouse', 'market', 'h1', 'h2', 'h3', 'h4', 'h6', 'h10', 'h11']);
    state.contractsDone = 4; state.lostFound = 2;
    state.talkedTo = new Set(['Mabel', 'Tomas', 'Ivy', 'Rowan', 'Pip']);
    state.achievements = new Set(['first-delivery', 's-rating', 'contract-pro', 'explorer',
      'hidden-hunter', 'star-gatherer', 'well-equipped', 'vale-friend', 'kind-courier', 'festival-hero']);
    state.finaleGrade = 'S';
    seedFireworks(state.player.x, state.player.y - 6);
    state.overlay = 'achievements';
  } else {
    // Cover: blue-hour dusk on the lighthouse causeway, courier by pony cart,
    // Miso trotting alongside, festival lanterns strung over the lighthouse,
    // fireworks overhead, route dots glowing ahead, fireflies in the air.
    state.questIndex = 5;
    state.player.x = byId.lighthouse.x - 11;
    state.player.y = byId.lighthouse.y + 1;
    state.player.inCart = true;
    state.player.moving = true;
    state.pet.x = state.player.x + 4.3; state.pet.y = state.player.y + 2.7;
    state.pet.moving = true;
    state.particles.push({ x: state.pet.x, y: state.pet.y, vx: 0, vy: 0, life: 3.2, t: 0.2, color: '#ef6f9c', r: 16, shape: 'heart' });
    seedFireworks(state.player.x + 3, state.player.y - 8);
    state.dayPhase = 0.98;
    state.coins = 265; state.starsCollected = 14; state.reputation = 24; state.deliveries = 5;
    state.ratings = { S: 1, A: 0, B: 0, C: 0 };
  }
  helpers.refreshQuest();
  if (name === 'vehicle') {
    state.contract = {
      from: 'market', to: 'lighthouse', kind: 'fragile',
      item: 'a wedding cake, three tiers', reward: 210,
      text: 'Contract: carry it to Gullcry Lighthouse',
    };
    state.contractParcel = { t: 31, limit: 95, integrity: 86 };
    helpers.refreshQuest();
  }
  helpers.refreshRoute();
}
