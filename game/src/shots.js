// Screenshot scenes (?shot=cover|map|vehicle|quest): each stages the real game state —
// player, cart, quest, route and time of day — so the frame is a true render of play.
import { LANDMARKS } from './config.js';

export function stageShot(name, state, helpers) {
  const byId = Object.fromEntries(LANDMARKS.map((l) => [l.id, l]));
  state.started = true;
  if (name === 'map') {
    state.questIndex = 3;
    state.player.x = 52; state.player.y = 40;
    state.dayPhase = 0.42;
    state.mapOpen = true;
  } else if (name === 'vehicle') {
    state.questIndex = 5;
    state.player.x = byId.lighthouse.x - 10;
    state.player.y = byId.lighthouse.y + 0.5;
    state.player.inCart = true;
    state.player.moving = true;
    state.dayPhase = 0.58;
    state.coins = 385; state.starsCollected = 23;
    state.banner = { title: 'By pony cart to Gullcry Lighthouse', sub: 'Roads are fast, meadows are slow — choose your route', t: 1.2, life: 9 };
  } else if (name === 'quest') {
    state.questIndex = 3;
    state.player.x = byId.castle.x - 5;
    state.player.y = byId.castle.y + 8;
    state.player.inCart = false;
    state.dayPhase = 0.86;
    state.coins = 240; state.starsCollected = 17;
    state.banner = { title: 'Parcel delivered to Thornwatch Keep', sub: '+90 coins · next: the brass star compass', t: 1.2, life: 9 };
  } else {
    // Cover: the courier leaves Ember Post Office toward the windmill, route dotted ahead.
    state.questIndex = 0;
    state.player.x = byId.post.x + 3.5;
    state.player.y = byId.post.y - 2.5;
    state.player.moving = true;
    state.dayPhase = 0.36;
    state.coins = 25; state.starsCollected = 4;
  }
  helpers.refreshQuest();
  helpers.refreshRoute();
}
