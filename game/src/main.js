// Ember Vale Courier main loop — open-world postal RPG systems:
// 8-chapter story with parcel conditions (timed / fragile / heavy / scenic) and
// S/A/B/C delivery ratings, a contract board of generated side quests, a coin
// shop with 6 upgrades, 12 hidden places to discover, landmark discovery with
// parchment-map fog, dynamic weather (clear / rain / fog), roadside lost-parcel
// events, courier ranks, stage-aware NPC dialogue and localStorage saving.
// v3 adds Miso the fox companion, 12 achievements (V), festival lanterns and fireworks.
import { ACHIEVEMENTS, CONTRACT_ITEMS, DAY_SECONDS, FESTIVAL, HIDDEN_PLACES, LANDMARKS, NPC_NAMES, NPC_STAGE_LINES, PET, QUESTS, RANKS, UPGRADES, ZOOM, achievementProgress } from './config.js';
import { drawFullMap, drawWorld, elevationAt, iso } from './render.js';
import { drawHud, drawOverlay, drawTitle } from './hud.js';
import { createInput } from './input.js';
import { findRoute, generateWorld, makeRng, tileAt, walkable, T } from './world.js';
import { playCart, playDeliver, playHop, playStar, playTalk, toggleAudio, unlockAudio } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 20261224);
const SAVE_KEY = 'ember-vale-courier-v2';

const state = {
  world: generateWorld(seed),
  player: { x: 33.5, y: 59.5, moving: false, inCart: false, hop: 0 },
  npcs: [], animals: [], route: [], quest: null, questIndex: 0, questTarget: null,
  coins: 0, starsCollected: 0, stamina: 1, time: 0, dayPhase: 0.34, dayFactor: 1,
  started: false, mapOpen: false, banner: null, toast: null, toastT: 0,
  clickTarget: null, routeTimer: 0,
  // v2 systems
  overlay: null, upgrades: {}, discovered: new Set(['post']),
  contract: null, contractBoard: [], reputation: 0, deliveries: 0,
  ratings: { S: 0, A: 0, B: 0, C: 0 }, parcel: { t: 0, limit: 0, integrity: 100 },
  weather: { kind: 'clear', t: 50 }, lostParcel: null, lostTimer: 35,
  particles: [], talkedTo: new Set(), finaleGrade: null, resetArm: 0,
  // v3: fox companion, achievements, festival fireworks (hard-capped).
  pet: { x: 31.8, y: 61.4, moving: false, phase: 0, heartT: 2.4 },
  achievements: new Set(), contractsDone: 0, lostFound: 0,
  fireworks: [], fireworkT: 0.5,
};
const rng = makeRng(seed ^ 0x9e3779b9);
const npcColors = ['#2a9d8f', '#7d5ba6', '#e9c46a', '#457b9d', '#b56576', '#588157', '#bc6c25', '#6d6875'];
NPC_NAMES.forEach((name, i) => {
  const home = LANDMARKS[i % LANDMARKS.length];
  state.npcs.push({
    name, x: home.x + (rng() - 0.5) * 8, y: home.y + (rng() - 0.5) * 8,
    tx: home.x, ty: home.y, wait: rng() * 4, moving: false,
    color: npcColors[i], hair: ['#2b2118', '#6d4c2f', '#c9a227', '#555555'][i % 4], phase: rng() * 6,
  });
});
for (let i = 0; i < 14; i++) {
  state.animals.push({
    kind: i % 3 === 0 ? 'deer' : 'rabbit',
    x: 14 + rng() * 84, y: 14 + rng() * 84,
    tx: 0, ty: 0, wait: rng() * 5, phase: rng() * 6,
  });
}

export function rankOf(s) {
  const pts = s.deliveries * 10 + s.discovered.size * 4 + s.starsCollected + s.reputation;
  let title = RANKS[0].title;
  for (const r of RANKS) if (pts >= r.at) title = r.title;
  return { title, points: pts };
}

function parcelFor(quest) {
  const target = LANDMARKS.find((l) => l.id === quest.to);
  const dist = Math.hypot(target.x - state.player.x, target.y - state.player.y);
  return { t: 0, limit: Math.max(25, dist / 2.6), integrity: 100 };
}
function refreshQuest() {
  state.quest = QUESTS[state.questIndex] || null;
  state.questTarget = state.contract ? state.contract.to : (state.quest ? state.quest.to : null);
  if (state.quest) state.parcel = parcelFor(state.quest);
}
function refreshRoute() {
  const dest = state.contract || state.quest;
  if (!dest) { state.route = []; return; }
  const target = LANDMARKS.find((l) => l.id === dest.to);
  state.route = findRoute(state.world, state.player.x, state.player.y, target.x + 0.5, target.y + 0.5);
}
refreshQuest(); refreshRoute();

function showBanner(title, sub) { state.banner = { title, sub, t: 0, life: 4.2 }; }
function showToast(text) { state.toast = text; state.toastT = 3.4; statusEl.textContent = text; }
function burst(x, y, color, n = 14) {
  for (let i = 0; i < n; i++) state.particles.push({
    x, y, vx: (rng() - 0.5) * 3, vy: (rng() - 0.5) * 3, life: 0.9, t: 0, color, r: 2 + rng() * 2.5,
  });
}

// Unlock any achievement whose real condition now holds; toast + sparkle once.
function checkAchievements() {
  for (const a of ACHIEVEMENTS) {
    if (state.achievements.has(a.id)) continue;
    const [cur, target] = achievementProgress(a.id, state);
    if (cur >= target) {
      state.achievements.add(a.id);
      burst(state.player.x, state.player.y, '#ef6f9c', 18);
      playStar();
      showToast(`🏆 Achievement unlocked: ${a.name} — ${state.achievements.size}/12 (V)`);
      save();
    }
  }
}

function save() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      coins: state.coins, questIndex: state.questIndex, stars: state.starsCollected,
      taken: state.world.stars.map((s, i) => (s.taken ? i : -1)).filter((i) => i >= 0),
      upgrades: state.upgrades, discovered: [...state.discovered],
      reputation: state.reputation, deliveries: state.deliveries, ratings: state.ratings,
      achievements: [...state.achievements], contractsDone: state.contractsDone,
      lostFound: state.lostFound, talkedTo: [...state.talkedTo],
    }));
  } catch { /* private mode: play on without saving */ }
}
function load() {
  try {
    const d = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    if (!d) return;
    state.coins = d.coins | 0; state.questIndex = Math.min(8, d.questIndex | 0);
    state.starsCollected = d.stars | 0;
    (d.taken || []).forEach((i) => { if (state.world.stars[i]) state.world.stars[i].taken = true; });
    state.upgrades = d.upgrades || {}; state.discovered = new Set(d.discovered || ['post']);
    state.reputation = d.reputation | 0; state.deliveries = d.deliveries | 0;
    state.ratings = d.ratings || state.ratings;
    state.achievements = new Set(d.achievements || []);
    state.contractsDone = d.contractsDone | 0; state.lostFound = d.lostFound | 0;
    state.talkedTo = new Set(d.talkedTo || []);
    // Silently credit achievements an older save already earned (no toast storm).
    for (const a of ACHIEVEMENTS) {
      const [cur, target] = achievementProgress(a.id, state);
      if (cur >= target) state.achievements.add(a.id);
    }
    refreshQuest(); refreshRoute();
  } catch { /* corrupted save: start fresh */ }
}
if (!params.get('shot')) load();

function nearLandmark(id, dist = 4.6) {
  const lm = LANDMARKS.find((l) => l.id === id);
  return Math.hypot(lm.x + 0.5 - state.player.x, lm.y + 0.5 - state.player.y) < dist;
}
function nearestLandmark(dist = 5.2) {
  return LANDMARKS.find((l) => nearLandmark(l.id, dist)) || null;
}

function makeContracts() {
  const kinds = ['timed', 'fragile', 'heavy', 'scenic'];
  const here = nearestLandmark() || LANDMARKS[0];
  state.contractBoard = [0, 1, 2].map((i) => {
    let to = LANDMARKS[Math.floor(rng() * LANDMARKS.length)];
    if (to.id === here.id) to = LANDMARKS[(LANDMARKS.indexOf(to) + 3) % LANDMARKS.length];
    const dist = Math.hypot(to.x - here.x, to.y - here.y);
    const kind = kinds[(i + Math.floor(rng() * kinds.length)) % kinds.length];
    return {
      from: here.id, to: to.id, kind,
      item: CONTRACT_ITEMS[Math.floor(rng() * CONTRACT_ITEMS.length)],
      reward: Math.round(30 + dist * 2.2 + (kind === 'heavy' ? 40 : kind === 'fragile' ? 30 : 0)),
      text: `Contract: carry it to ${to.name}`,
    };
  });
}

function deliver(job, isContract) {
  const p = isContract ? state.contractParcel : state.parcel;
  let pay = job.reward;
  if (state.upgrades.satchel) pay = Math.round(pay * 1.25);
  let bonus = 0;
  if (job.kind === 'timed' && p.t < p.limit) bonus = Math.round(pay * 0.5 * (1 - p.t / p.limit));
  if (job.kind === 'fragile') pay = Math.round(pay * (0.4 + 0.6 * p.integrity / 100));
  if (job.kind === 'scenic') bonus = state.discovered.size * 2;
  const score = (job.kind === 'fragile' ? p.integrity : 100) + (p.t < p.limit ? 25 : 0);
  const grade = score >= 120 ? 'S' : score >= 100 ? 'A' : score >= 75 ? 'B' : 'C';
  state.ratings[grade] += 1; state.deliveries += 1; state.reputation += grade === 'S' ? 6 : 3;
  if (isContract) state.contractsDone += 1;
  state.coins += pay + bonus;
  burst(state.player.x, state.player.y, '#ffd95e', 22);
  playDeliver();
  return { pay: pay + bonus, grade };
}

function interact() {
  if (!state.started || state.overlay) return;
  if (state.contract && nearLandmark(state.contract.to)) {
    const done = state.contract; const r = deliver(done, true);
    state.contract = null; refreshQuest(); refreshRoute(); save(); checkAchievements();
    showBanner(`${r.grade} rating! Contract delivered`, `+${r.pay} coins · ${done.item} · press C for more contracts`);
    return;
  }
  if (state.quest && nearLandmark(state.quest.to)) {
    const done = state.quest; const r = deliver(done, false);
    state.questIndex += 1; refreshQuest(); refreshRoute(); save(); checkAchievements();
    if (state.quest) {
      showBanner(`${r.grade} rating! Delivered: ${done.item}`, `+${r.pay} coins · next: ${state.quest.text}`);
    } else {
      const total = state.ratings.S * 3 + state.ratings.A * 2 + state.ratings.B;
      state.finaleGrade = total >= 18 ? 'S' : total >= 13 ? 'A' : total >= 8 ? 'B' : 'C';
      state.overlay = 'finale';
    }
    return;
  }
  state.player.inCart = !state.player.inCart;
  playCart();
  showToast(state.player.inCart
    ? 'On the pony cart: fast on roads, slow across meadows'
    : 'On foot: sprint with Shift, gather stars');
}

function talk() {
  let best = null, bestD = 4.5;
  for (const n of state.npcs) {
    const d = Math.hypot(n.x - state.player.x, n.y - state.player.y);
    if (d < bestD) { bestD = d; best = n; }
  }
  if (!best) { showToast('No one close enough to talk to'); return; }
  playTalk();
  const stage = Math.min(7, state.questIndex);
  let line = NPC_STAGE_LINES[stage][Math.floor(rng() * 2)];
  const hidden = HIDDEN_PLACES.find((h) => !state.discovered.has(h.id));
  if (hidden && rng() < 0.5) {
    const dx = hidden.x - state.player.x, dy = hidden.y - state.player.y;
    const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'east' : 'west') : (dy > 0 ? 'south' : 'north');
    line = `Psst — something glitters ${dir} of here. ${hidden.name}, they call it.`;
  }
  if (!state.talkedTo.has(best.name)) {
    state.talkedTo.add(best.name); state.reputation += 1; checkAchievements();
    showToast(`${best.name}: “${line}” (+1 reputation)`);
  } else showToast(`${best.name}: “${line}”`);
}

function buy(i) {
  const up = UPGRADES[i];
  if (!up) return;
  if (state.upgrades[up.id]) { showToast(`${up.name} already yours`); return; }
  if (state.coins < up.cost) { showToast(`Need ${up.cost} coins for ${up.name} — run contracts (C)`); return; }
  state.coins -= up.cost; state.upgrades[up.id] = true; save(); playDeliver(); checkAchievements();
  showToast(`Bought ${up.name}! ${up.desc}`);
}

const input = createInput(canvas, {
  onKey(k) {
    unlockAudio();
    if (!state.started && (k === 'enter' || k === ' ')) { startGame(); return; }
    if (state.overlay) {
      if (k === 'escape' || k === 'enter' || k === ' ' || k === 'v' || k === 'tab') state.overlay = null;
      else if (state.overlay === 'shop' && k >= '1' && k <= '6') buy(Number(k) - 1);
      else if (state.overlay === 'contracts' && k >= '1' && k <= '3') {
        const c = state.contractBoard[Number(k) - 1];
        if (c) {
          state.contract = c; state.contractParcel = parcelFor(c);
          state.overlay = null; refreshQuest(); refreshRoute();
          showBanner(`Contract accepted: ${c.item}`, `Deliver to ${LANDMARKS.find((l) => l.id === c.to).name} · ${c.reward} coins`);
        }
      }
      return;
    }
    if (k === 'm') state.mapOpen = !state.mapOpen;
    if (k === 'e') interact();
    if (k === 'f') talk();
    if (k === ' ') { state.player.hop = 1; playHop(); }
    if (k === 'n') showToast(toggleAudio() ? 'Sound on' : 'Sound off');
    if (k === 'j') state.overlay = 'journal';
    if (k === 'v' || k === 'tab') state.overlay = 'achievements';
    if (k === 'b') {
      if (nearLandmark('post') || nearLandmark('market')) state.overlay = 'shop';
      else showToast('The shop is at Ember Post Office and Bramble Market (B)');
    }
    if (k === 'c') {
      if (nearestLandmark()) { makeContracts(); state.overlay = 'contracts'; }
      else showToast('Contract boards stand at every landmark (C)');
    }
    if (k === 'r') {
      if (state.time - state.resetArm < 3) {
        try { localStorage.removeItem(SAVE_KEY); } catch { /* ignore */ }
        location.reload();
      } else { state.resetArm = state.time; showToast('Press R again to erase save and restart'); }
    }
  },
  onClick(cx, cy) {
    unlockAudio();
    if (!state.started) { startGame(); return; }
    if (state.overlay) { state.overlay = null; return; }
    if (state.mapOpen) { state.mapOpen = false; return; }
    const view = viewSize();
    const cam = iso(state.player.x, state.player.y, elevationAt(state.world, state.player.x, state.player.y));
    const sx = (cx - view.w / 2) / ZOOM + cam.x;
    const sy = (cy - view.h / 2) / ZOOM - 30 + cam.y;
    const gx = (sx / 32 + sy / 16) / 2;
    const gy = (sy / 16 - sx / 32) / 2;
    if (walkable(state.world, gx, gy, state.player.inCart)) {
      state.clickTarget = { x: gx, y: gy };
      showToast('Walking there — WASD takes over any time');
    }
  },
});

function startGame() {
  state.started = true;
  showBanner('Eight parcels, one living valley', `Miso the fox trots with you · B shop · C contracts · V achievements · M map`);
}

function stepPlayer(dt) {
  const axis = input.axis();
  let vx = 0, vy = 0;
  if (axis.active) { vx = axis.x; vy = axis.y; state.clickTarget = null; }
  else if (state.clickTarget) {
    const dx = state.clickTarget.x - state.player.x;
    const dy = state.clickTarget.y - state.player.y;
    const d = Math.hypot(dx, dy);
    if (d < 0.35) state.clickTarget = null;
    else { vx = dx / d; vy = dy / d; }
  }
  state.player.moving = vx !== 0 || vy !== 0;
  const tile = tileAt(state.world, state.player.x, state.player.y);
  const rough = tile && !tile.road && tile.type !== T.BRIDGE;
  // Fragile parcels crack when you sprint or bounce the cart across rough ground.
  for (const [job, p] of [[state.quest, state.parcel], [state.contract, state.contractParcel]]) {
    if (job && job.kind === 'fragile' && state.player.moving) {
      if ((!state.player.inCart && input.sprinting()) || (state.player.inCart && rough)) {
        p.integrity = Math.max(0, p.integrity - dt * 7);
      }
    }
    if (job) p.t += dt;
  }
  if (!state.player.moving) {
    state.stamina = Math.min(1, state.stamina + dt * 0.16);
    return;
  }
  let speed = state.player.inCart ? 7.2 : 4.6;
  if (state.player.inCart) {
    speed *= tile && tile.road ? 1.45 : 0.55;
    if (state.upgrades.horseshoes) speed *= 1.25;
  } else {
    if (state.upgrades.boots) speed *= 1.15;
    if (tile && tile.type === T.FOREST) speed *= 0.78;
    else if (tile && tile.road) speed *= 1.12;
  }
  const job = state.contract || state.quest;
  if (job && job.kind === 'heavy' && !state.upgrades.satchel) speed *= 0.85;
  if (state.weather.kind === 'rain' && rough && !state.upgrades.cloak) speed *= 0.82;
  if (!state.player.inCart && input.sprinting() && state.stamina > 0.02) {
    speed *= 1.65;
    state.stamina = Math.max(0, state.stamina - dt * (state.upgrades.boots ? 0.12 : 0.24));
  } else {
    state.stamina = Math.min(1, state.stamina + dt * 0.1);
  }
  const nx = state.player.x + vx * speed * dt;
  const ny = state.player.y + vy * speed * dt;
  if (walkable(state.world, nx, state.player.y, state.player.inCart)) state.player.x = nx;
  if (walkable(state.world, state.player.x, ny, state.player.inCart)) state.player.y = ny;
  if (state.player.inCart && rng() < 0.5) {
    state.particles.push({ x: state.player.x - vx, y: state.player.y - vy, vx: -vx * 0.6, vy: -vy * 0.6, life: 0.7, t: 0, color: 'rgba(216,190,150,0.8)', r: 3 + rng() * 3 });
  }
  const magnet = state.upgrades.magnet ? 2.6 : 1.15;
  for (const s of state.world.stars) {
    if (!s.taken && Math.hypot(s.x - state.player.x, s.y - state.player.y) < magnet) {
      s.taken = true; state.starsCollected += 1; state.coins += 5; playStar();
      burst(s.x, s.y, '#ffd95e', 8);
      showToast(`Fallen star gathered · ${state.starsCollected}/60 · +5 coins`);
      save(); checkAchievements();
    }
  }
  state.routeTimer -= dt;
  if (state.routeTimer <= 0) { state.routeTimer = 1.6; refreshRoute(); }
}

function stepWorld(dt) {
  // Discovery: landmarks and hidden places reward explorers who leave the road.
  for (const place of [...LANDMARKS, ...HIDDEN_PLACES]) {
    if (state.discovered.has(place.id)) continue;
    if (Math.hypot(place.x + 0.5 - state.player.x, place.y + 0.5 - state.player.y) < 4.6) {
      state.discovered.add(place.id);
      const hidden = HIDDEN_PLACES.includes(place);
      const coins = hidden ? 40 : 25;
      state.coins += coins; state.reputation += 2;
      burst(place.x + 0.5, place.y + 0.5, '#b8a9e8', 18);
      showBanner(`Discovered: ${place.name}`, `+${coins} coins · ${state.discovered.size}/20 places found · J journal`);
      playStar(); save(); checkAchievements();
    }
  }
  // Weather fronts roll over the vale.
  state.weather.t -= dt;
  if (state.weather.t <= 0) {
    const roll = rng();
    state.weather.kind = roll < 0.55 ? 'clear' : roll < 0.82 ? 'rain' : 'fog';
    state.weather.t = 40 + rng() * 35;
    if (state.weather.kind === 'rain') showToast('Rain sweeps the vale — meadows turn slow, roads stay true');
    if (state.weather.kind === 'fog') showToast('Fog rolls in — follow the glowing route dots');
  }
  // Roadside event: a lost parcel waits for a kind courier.
  state.lostTimer -= dt;
  if (!state.lostParcel && state.lostTimer <= 0) {
    const a = rng() * 6.28, d = 14 + rng() * 10;
    const x = Math.max(4, Math.min(106, state.player.x + Math.cos(a) * d));
    const y = Math.max(4, Math.min(106, state.player.y + Math.sin(a) * d));
    if (walkable(state.world, x, y, false)) {
      state.lostParcel = { x, y };
      showToast('A lost parcel glints somewhere nearby…');
    }
    state.lostTimer = 60 + rng() * 40;
  }
  if (state.lostParcel && Math.hypot(state.lostParcel.x - state.player.x, state.lostParcel.y - state.player.y) < 1.6) {
    state.lostParcel = null; state.coins += 30; state.reputation += 2; state.lostFound += 1;
    burst(state.player.x, state.player.y, '#7ed957', 16);
    showBanner('Lost parcel recovered!', '+30 coins · +2 reputation · the vale thanks you');
    playDeliver(); save(); checkAchievements();
  }
  for (const p of state.particles) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; }
  state.particles = state.particles.filter((p) => p.t < p.life).slice(-140);
}

function stepActors(dt) {
  for (const n of state.npcs) {
    const dx = n.tx - n.x, dy = n.ty - n.y, d = Math.hypot(dx, dy);
    if (d < 0.4) {
      n.moving = false; n.wait -= dt;
      if (n.wait <= 0) {
        n.wait = 2 + rng() * 5;
        const home = LANDMARKS[Math.floor(rng() * LANDMARKS.length)];
        n.tx = home.x + (rng() - 0.5) * 10; n.ty = home.y + (rng() - 0.5) * 10;
      }
    } else {
      n.moving = true;
      const nx = n.x + dx / d * dt * 1.5, ny = n.y + dy / d * dt * 1.5;
      if (walkable(state.world, nx, ny, false)) { n.x = nx; n.y = ny; }
      else { n.tx = n.x; n.ty = n.y; }
    }
  }
  for (const a of state.animals) {
    // Wildlife startles and flees a courier who charges close.
    const pd = Math.hypot(a.x - state.player.x, a.y - state.player.y);
    if (pd < 4) { a.tx = a.x + (a.x - state.player.x) * 3; a.ty = a.y + (a.y - state.player.y) * 3; a.wait = 0; }
    const dx = a.tx - a.x, dy = a.ty - a.y, d = Math.hypot(dx, dy);
    if (d < 0.5 || a.wait > 0) {
      a.wait -= dt;
      if (a.wait <= 0) {
        a.wait = 1 + rng() * 4;
        a.tx = Math.max(4, Math.min(106, a.x + (rng() - 0.5) * 22));
        a.ty = Math.max(4, Math.min(106, a.y + (rng() - 0.5) * 22));
      }
    } else {
      const sp = (a.kind === 'deer' ? 2.6 : 3.4) * (pd < 4 ? 1.7 : 1);
      const nx = a.x + dx / d * dt * sp, ny = a.y + dy / d * dt * sp;
      if (walkable(state.world, nx, ny, false)) { a.x = nx; a.y = ny; }
      else a.wait = 0.5;
    }
  }
}

// Miso follows at a trot: smooth approach, settle radius, teleport only if left far behind.
function stepPet(dt) {
  const pet = state.pet, p = state.player;
  const dx = p.x - pet.x, dy = p.y - pet.y, d = Math.hypot(dx, dy);
  if (d > 15) { pet.x = p.x - 1.6; pet.y = p.y + 1.2; }
  else if (d > 1.7) {
    const speed = Math.min(7.4, 1.6 + d * 1.9);
    const nx = pet.x + dx / d * speed * dt, ny = pet.y + dy / d * speed * dt;
    if (walkable(state.world, nx, ny, false)) { pet.x = nx; pet.y = ny; }
    else { pet.x += dx / d * speed * dt * 0.6; pet.y += dy / d * speed * dt * 0.6; }
    pet.moving = true;
  } else pet.moving = false;
  pet.phase += dt * (pet.moving ? 11 : 3);
  pet.heartT -= dt;
  if (pet.heartT <= 0) {
    pet.heartT = 2.8 + rng() * 2.6;
    if (d < 5) state.particles.push({
      x: pet.x, y: pet.y, vx: 0, vy: 0, life: 1.5, t: 0,
      color: '#ef6f9c', r: 13, shape: 'heart',
    });
  }
}

// Festival fireworks over the rooftops at dusk/night, hard-capped particle count.
function stepFireworks(dt) {
  state.fireworkT -= dt;
  if (state.dayFactor < 0.68 && state.fireworkT <= 0) {
    state.fireworkT = 1.7 + rng() * 1.6;
    const cx = state.player.x + (rng() - 0.5) * 26;
    const cy = state.player.y - 4 - rng() * 8;
    const color = ['#ffd95e', '#ef6f9c', '#7fd1e8', '#b8a9e8', '#7ed957'][Math.floor(rng() * 5)];
    for (let i = 0; i < 26; i++) {
      const a = i / 26 * Math.PI * 2, sp = 26 + rng() * 22;
      state.fireworks.push({
        x: cx, y: cy, z: 150 + rng() * 50,
        vx: Math.cos(a) * sp * 0.028, vy: Math.sin(a) * sp * 0.014, vz: Math.sin(a) * sp * 0.55,
        t: 0, life: 1.5 + rng() * 0.5, color, r: 2.6,
      });
    }
    if (state.fireworks.length > FESTIVAL.fireworkCap) {
      state.fireworks.splice(0, state.fireworks.length - FESTIVAL.fireworkCap);
    }
  }
  for (const f of state.fireworks) {
    f.t += dt; f.x += f.vx * dt * 8; f.y += f.vy * dt * 8;
    f.z += f.vz * dt; f.vz -= 42 * dt;
  }
  state.fireworks = state.fireworks.filter((f) => f.t < f.life);
}

function viewSize() { return { w: canvas.clientWidth, h: canvas.clientHeight }; }
function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(canvas.clientWidth * dpr);
  canvas.height = Math.round(canvas.clientHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

if (params.get('shot')) stageShot(params.get('shot'), state, { refreshQuest, refreshRoute, makeContracts });

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  state.time += dt;
  if (state.started && !state.mapOpen && !state.overlay) {
    stepPlayer(dt);
    stepActors(dt);
    stepPet(dt);
    stepWorld(dt);
    state.dayPhase = (state.dayPhase + dt / DAY_SECONDS) % 1;
  }
  state.dayFactor = 0.35 + 0.65 * Math.max(0, Math.sin(state.dayPhase * Math.PI));
  if (state.started) stepFireworks(dt);
  if (state.banner) {
    state.banner.t += dt;
    if (state.banner.t > state.banner.life) state.banner = null;
  }
  if (state.toastT > 0) {
    state.toastT -= dt;
    if (state.toastT <= 0) state.toast = null;
  }
  const view = viewSize();
  drawWorld(ctx, view, state);
  if (state.started) drawHud(ctx, view, state);
  else drawTitle(ctx, view, state);
  if (state.mapOpen) drawFullMap(ctx, view, state);
  if (state.overlay) drawOverlay(ctx, view, state, rankOf(state));
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
