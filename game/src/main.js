// Ember Vale Courier main loop: movement, quests, NPCs, animals, day cycle and delivery rules.
import { DAY_SECONDS, LANDMARKS, NPC_LINES, NPC_NAMES, QUESTS } from './config.js';
import { drawFullMap, drawWorld, elevationAt, iso } from './render.js';
import { drawHud, drawTitle } from './hud.js';
import { createInput } from './input.js';
import { findRoute, generateWorld, makeRng, tileAt, walkable, T } from './world.js';
import { playCart, playDeliver, playHop, playStar, playTalk, toggleAudio, unlockAudio } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 20261224);

const state = {
  world: generateWorld(seed),
  player: { x: 33.5, y: 59.5, moving: false, inCart: false, hop: 0 },
  npcs: [], animals: [], route: [], quest: null, questIndex: 0, questTarget: null,
  coins: 0, starsCollected: 0, stamina: 1, time: 0, dayPhase: 0.34, dayFactor: 1,
  started: false, mapOpen: false, banner: null, toast: null, toastT: 0,
  clickTarget: null, routeTimer: 0,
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

function refreshQuest() {
  state.quest = QUESTS[state.questIndex] || null;
  state.questTarget = state.quest ? state.quest.to : null;
}
function refreshRoute() {
  if (!state.quest) { state.route = []; return; }
  const target = LANDMARKS.find((l) => l.id === state.quest.to);
  state.route = findRoute(state.world, state.player.x, state.player.y, target.x + 0.5, target.y + 0.5);
}
refreshQuest(); refreshRoute();

function showBanner(title, sub) {
  state.banner = { title, sub, t: 0, life: 4.2 };
}
function showToast(text) {
  state.toast = text; state.toastT = 3.4;
  statusEl.textContent = text;
}

const input = createInput(canvas, {
  onKey(k) {
    unlockAudio();
    if (!state.started && (k === 'enter' || k === ' ')) { startGame(); return; }
    if (k === 'm') state.mapOpen = !state.mapOpen;
    if (k === 'e') interact();
    if (k === 'f') talk();
    if (k === ' ') { state.player.hop = 1; playHop(); }
    if (k === 'n') showToast(toggleAudio() ? 'Sound on' : 'Sound off');
  },
  onClick(cx, cy) {
    unlockAudio();
    if (!state.started) { startGame(); return; }
    if (state.mapOpen) { state.mapOpen = false; return; }
    // Invert the isometric projection around the camera to a ground target.
    const view = viewSize();
    const cam = iso(state.player.x, state.player.y, elevationAt(state.world, state.player.x, state.player.y));
    const sx = cx - view.w / 2 + cam.x;
    const sy = cy - view.h / 2 - 30 + cam.y;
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
  showBanner('Eight parcels, one valley', 'Follow the dotted route to Petal Windmill');
}

function nearLandmark(id, dist = 4.2) {
  const lm = LANDMARKS.find((l) => l.id === id);
  return Math.hypot(lm.x + 0.5 - state.player.x, lm.y + 0.5 - state.player.y) < dist;
}

function interact() {
  if (!state.started) return;
  // Deliver first when standing at the quest target.
  if (state.quest && nearLandmark(state.quest.to)) {
    const done = state.quest;
    state.coins += done.reward;
    state.questIndex += 1;
    refreshQuest(); refreshRoute();
    playDeliver();
    if (state.quest) {
      showBanner(`Delivered: ${done.item}`, `+${done.reward} coins · next: ${state.quest.text}`);
    } else {
      showBanner('The festival banner is home!', `All 8 parcels delivered · ${state.coins} coins · free roam`);
    }
    return;
  }
  // Otherwise mount or leave the pony cart (it waits by every landmark and road).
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
  if (best) {
    playTalk();
    showToast(`${best.name}: “${NPC_LINES[Math.floor(rng() * NPC_LINES.length)]}”`);
  } else {
    showToast('No one close enough to talk to');
  }
}

function stepPlayer(dt) {
  const axis = input.axis();
  let vx = 0, vy = 0;
  if (axis.active) {
    vx = axis.x; vy = axis.y; state.clickTarget = null;
  } else if (state.clickTarget) {
    const dx = state.clickTarget.x - state.player.x;
    const dy = state.clickTarget.y - state.player.y;
    const d = Math.hypot(dx, dy);
    if (d < 0.35) state.clickTarget = null;
    else { vx = dx / d; vy = dy / d; }
  }
  state.player.moving = vx !== 0 || vy !== 0;
  if (!state.player.moving) {
    state.stamina = Math.min(1, state.stamina + dt * 0.16);
    return;
  }
  const tile = tileAt(state.world, state.player.x, state.player.y);
  let speed = state.player.inCart ? 7.2 : 4.6;
  if (state.player.inCart) speed *= tile && tile.road ? 1.45 : 0.55;
  else if (tile && tile.type === T.FOREST) speed *= 0.78;
  else if (tile && tile.road) speed *= 1.12;
  if (!state.player.inCart && input.sprinting() && state.stamina > 0.02) {
    speed *= 1.65;
    state.stamina = Math.max(0, state.stamina - dt * 0.24);
  } else {
    state.stamina = Math.min(1, state.stamina + dt * 0.1);
  }
  const nx = state.player.x + vx * speed * dt;
  const ny = state.player.y + vy * speed * dt;
  if (walkable(state.world, nx, state.player.y, state.player.inCart)) state.player.x = nx;
  if (walkable(state.world, state.player.x, ny, state.player.inCart)) state.player.y = ny;
  // Gather fallen stars.
  for (const s of state.world.stars) {
    if (!s.taken && Math.hypot(s.x - state.player.x, s.y - state.player.y) < 1.15) {
      s.taken = true; state.starsCollected += 1; state.coins += 5; playStar();
      showToast(`Fallen star gathered · ${state.starsCollected}/60 · +5 coins`);
    }
  }
  state.routeTimer -= dt;
  if (state.routeTimer <= 0) { state.routeTimer = 1.6; refreshRoute(); }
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
    const dx = a.tx - a.x, dy = a.ty - a.y, d = Math.hypot(dx, dy);
    if (d < 0.5 || a.wait > 0) {
      a.wait -= dt;
      if (a.wait <= 0) {
        a.wait = 1 + rng() * 4;
        a.tx = Math.max(4, Math.min(106, a.x + (rng() - 0.5) * 22));
        a.ty = Math.max(4, Math.min(106, a.y + (rng() - 0.5) * 22));
      }
    } else {
      const sp = a.kind === 'deer' ? 2.6 : 3.4;
      const nx = a.x + dx / d * dt * sp, ny = a.y + dy / d * dt * sp;
      if (walkable(state.world, nx, ny, false)) { a.x = nx; a.y = ny; }
      else a.wait = 0.5;
    }
  }
}

function viewSize() {
  return { w: canvas.clientWidth, h: canvas.clientHeight };
}

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(canvas.clientWidth * dpr);
  canvas.height = Math.round(canvas.clientHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

if (params.get('shot')) stageShot(params.get('shot'), state, { refreshQuest, refreshRoute });

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  state.time += dt;
  if (state.started && !state.mapOpen) {
    stepPlayer(dt);
    stepActors(dt);
    state.dayPhase = (state.dayPhase + dt / DAY_SECONDS) % 1;
  }
  state.dayFactor = 0.35 + 0.65 * Math.max(0, Math.sin(state.dayPhase * Math.PI));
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
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
