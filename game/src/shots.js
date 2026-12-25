// Screenshot scenes (?shot=cover|map|vehicle|quest): each stages the real game state —
// player, cart, quest, contract, weather, discoveries and time of day — so every frame
// is a true render of play: dusk cover, fog-of-war map, rainy contract board, finale.
import { LANDMARKS } from './config.js';

export function stageShot(name, state, helpers) {
  const byId = Object.fromEntries(LANDMARKS.map((l) => [l.id, l]));
  state.started = true;
  state.discovered = new Set(['post', 'windmill', 'arch', 'market', 'lighthouse', 'h2', 'h3', 'h8', 'h10']);
  state.upgrades = { horseshoes: true, lantern: true, satchel: true };
  if (name === 'map') {
    state.questIndex = 3;
    state.player.x = 52; state.player.y = 40;
    state.dayPhase = 0.42;
    state.mapOpen = true;
    state.coins = 340; state.starsCollected = 21; state.reputation = 18; state.deliveries = 3;
  } else if (name === 'vehicle') {
    // Rainy dusk at Bramble Market: contract board open, fragile contract on the card.
    state.questIndex = 5;
    state.player.x = byId.market.x - 3;
    state.player.y = byId.market.y + 3.5;
    state.player.inCart = true;
    state.dayPhase = 0.74;
    state.weather = { kind: 'rain', t: 999 };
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
    // Festival finale at the post office, lantern-lit night, S grade.
    state.questIndex = 8;
    state.player.x = byId.post.x - 7;
    state.player.y = byId.post.y + 7;
    state.player.inCart = false;
    state.dayPhase = 0.97;
    state.coins = 640; state.starsCollected = 41; state.reputation = 46; state.deliveries = 11;
    state.ratings = { S: 5, A: 4, B: 2, C: 0 };
    state.discovered = new Set(['post', 'windmill', 'arch', 'falls', 'castle', 'observatory', 'lighthouse', 'market', 'h1', 'h2', 'h3', 'h4', 'h6', 'h10', 'h11']);
    state.finaleGrade = 'S';
    state.overlay = 'finale';
  } else {
    // Cover: blue-hour dusk on the lighthouse causeway, courier by pony cart,
    // route dots glowing ahead over the sea road, fireflies in the air.
    state.questIndex = 5;
    state.player.x = byId.lighthouse.x - 11;
    state.player.y = byId.lighthouse.y + 1;
    state.player.inCart = true;
    state.player.moving = true;
    state.dayPhase = 0.9;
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
