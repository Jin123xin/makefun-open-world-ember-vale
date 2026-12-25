// Isometric renderer: zoomed camera, textured terrain, 8 landmarks, 12 hidden places,
// character and pony cart, Miso the fox companion, NPCs, wildlife, particles, festival
// lantern strings and fireworks, rain/fog weather, day/night lighting with lantern
// glow, and the fog-of-war parchment map.
import { FESTIVAL, HIDDEN_PLACES, LANDMARKS, PET, TILE_H, TILE_W, WORLD_H, WORLD_W, ZOOM } from './config.js';
import { T } from './world.js';

const TILE_COLORS = {
  [T.DEEP]: '#1d6f9f', [T.WATER]: '#3aa7c9', [T.SAND]: '#eed9a4', [T.GRASS]: '#79c25f',
  [T.MEADOW]: '#93d16e', [T.FOREST]: '#5da653', [T.ROCK]: '#9a938c', [T.SNOW]: '#f4f7f7',
  [T.ROAD]: '#d9b380', [T.BRIDGE]: '#a9744f',
};

export function iso(x, y, z = 0) {
  return { x: (x - y) * TILE_W / 2, y: (x + y) * TILE_H / 2 - z };
}

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.max(0, Math.round(((n >> 16) & 255) * f)));
  const g = Math.min(255, Math.max(0, Math.round(((n >> 8) & 255) * f)));
  const b = Math.min(255, Math.max(0, Math.round((n & 255) * f)));
  return `rgb(${r},${g},${b})`;
}

function diamond(ctx, cx, cy, w, h, fill) {
  ctx.beginPath();
  ctx.moveTo(cx, cy - h / 2); ctx.lineTo(cx + w / 2, cy);
  ctx.lineTo(cx, cy + h / 2); ctx.lineTo(cx - w / 2, cy);
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
}

export function drawWorld(ctx, view, state) {
  const { world, player, time, route, npcs, animals, questTarget } = state;
  const sky = ctx.createLinearGradient(0, 0, 0, view.h);
  const dayF = state.dayFactor;
  sky.addColorStop(0, dayF > 0.5 ? '#8ec9e8' : '#35406e');
  sky.addColorStop(1, dayF > 0.5 ? '#dff3e2' : '#7a5a7e');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, view.w, view.h);
  drawSunAndClouds(ctx, view, state);
  ctx.save();
  ctx.translate(view.w / 2, view.h / 2); ctx.scale(ZOOM, ZOOM); ctx.translate(-view.w / 2, -view.h / 2);
  const cam = iso(player.x, player.y, elevationAt(world, player.x, player.y));
  const ox = view.w / 2 - cam.x, oy = view.h / 2 - cam.y + 30;
  const range = 26;
  const x0 = Math.max(0, Math.floor(player.x - range)), x1 = Math.min(WORLD_W - 1, Math.ceil(player.x + range));
  const y0 = Math.max(0, Math.floor(player.y - range)), y1 = Math.min(WORLD_H - 1, Math.ceil(player.y + range));
  // Terrain pass.
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const t = world.tiles[y][x];
    const z = tileZ(t);
    const p = iso(x + 0.5, y + 0.5, z);
    const cx = p.x + ox, cy = p.y + oy;
    if (cx < -80 || cx > view.w + 80 || cy < -80 || cy > view.h + 80) continue;
    const wobble = (t.type === T.WATER || t.type === T.DEEP) ? Math.sin(time * 2 + x * 0.7 + y) * 1.6 : 0;
    diamond(ctx, cx, cy + wobble, TILE_W + 2, TILE_H + 2, shade(TILE_COLORS[t.type], 0.92 + t.e * 0.22));
    if (t.type === T.GRASS || t.type === T.MEADOW || t.type === T.SAND || t.type === T.FOREST) {
      const hsh = ((x * 73856093) ^ (y * 19349663)) >>> 0;
      ctx.fillStyle = t.type === T.SAND ? 'rgba(190,150,90,0.35)' : 'rgba(46,110,52,0.30)';
      for (let i = 0; i < 3; i++) {
        const dx = ((hsh >> (i * 5)) % 25) - 12, dy = ((hsh >> (i * 5 + 2)) % 11) - 5;
        ctx.beginPath(); ctx.ellipse(cx + dx, cy + dy, 3.2, 1.5, 0, 0, 6.29); ctx.fill();
      }
    }
    if ((t.type === T.WATER || t.type === T.DEEP) && ((x + y) % 4 === 0)) {
      ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(cx - 12, cy + wobble); ctx.quadraticCurveTo(cx, cy - 4 + wobble, cx + 12, cy + wobble); ctx.stroke();
    }
    if (t.type === T.BRIDGE) drawBridgePlanks(ctx, cx, cy);
    if (t.type === T.ROAD && ((x + y) % 3 === 0)) diamond(ctx, cx, cy, 10, 5, 'rgba(120,84,50,0.35)');
  }
  // Route dots.
  if (route && route.length > 1) {
    for (let i = 2; i < route.length; i += 2) {
      const p = iso(route[i].x, route[i].y, elevationAt(world, route[i].x, route[i].y) + 3);
      const pulse = 4.2 + Math.sin(time * 4 - i * 0.5) * 1.3;
      ctx.fillStyle = '#ffdf6b'; ctx.strokeStyle = '#b3541e'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(p.x + ox, p.y + oy, pulse, 0, 6.29); ctx.fill(); ctx.stroke();
    }
  }
  // Sorted object pass: decor, houses, landmarks, actors.
  const drawables = [];
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const t = world.tiles[y][x];
    if (t.decor && t.decor !== 'house') drawables.push({ d: x + y, fn: () => drawDecor(ctx, world, x, y, ox, oy, time) });
  }
  for (const h of world.houses) {
    if (Math.abs(h.x - player.x) < range && Math.abs(h.y - player.y) < range) {
      drawables.push({ d: h.x + h.y + 0.4, fn: () => drawHouse(ctx, world, h, ox, oy, state) });
    }
  }
  for (const lm of LANDMARKS) {
    if (Math.abs(lm.x - player.x) < range + 6 && Math.abs(lm.y - player.y) < range + 6) {
      drawables.push({ d: lm.x + lm.y + 0.6, fn: () => drawLandmark(ctx, world, lm, ox, oy, time, questTarget === lm.id, view, state) });
    }
  }
  for (const s of world.stars) {
    if (!s.taken && Math.abs(s.x - player.x) < range && Math.abs(s.y - player.y) < range) {
      drawables.push({ d: s.x + s.y, fn: () => drawStar(ctx, world, s, ox, oy, time) });
    }
  }
  for (const lm of LANDMARKS) {
    if (Math.abs(lm.x - player.x) < range + 6 && Math.abs(lm.y - player.y) < range + 6) {
      drawables.push({ d: lm.x + lm.y + 0.55, fn: () => drawLanternStrings(ctx, world, lm, ox, oy, time, state) });
    }
  }
  for (const a of animals) drawables.push({ d: a.x + a.y, fn: () => drawAnimal(ctx, world, a, ox, oy, time) });
  if (state.pet) drawables.push({ d: state.pet.x + state.pet.y + 0.15, fn: () => drawPet(ctx, world, state.pet, ox, oy, time) });
  for (const n of npcs) drawables.push({ d: n.x + n.y, fn: () => drawNpc(ctx, world, n, ox, oy, time) });
  drawables.push({ d: player.x + player.y + 0.2, fn: () => drawPlayer(ctx, world, player, ox, oy, time) });
  for (const h of HIDDEN_PLACES) {
    if (Math.abs(h.x - player.x) < range && Math.abs(h.y - player.y) < range) {
      drawables.push({ d: h.x + h.y + 0.3, fn: () => drawHiddenPlace(ctx, world, h, ox, oy, time, state.discovered.has(h.id)) });
    }
  }
  if (state.lostParcel) {
    drawables.push({ d: state.lostParcel.x + state.lostParcel.y + 0.4, fn: () => drawLostParcel(ctx, world, state, ox, oy, time) });
  }
  drawables.sort((a, b) => a.d - b.d).forEach((d) => d.fn());
  drawParticles(ctx, world, state, ox, oy);
  drawFireworks(ctx, world, state, ox, oy);
  ctx.restore();
  drawWeather(ctx, view, state);
  if (dayF < 0.75) {
    const lantern = state.upgrades && state.upgrades.lantern;
    ctx.fillStyle = `rgba(24,28,72,${(0.75 - dayF) * (lantern ? 0.34 : 0.5)})`;
    ctx.fillRect(0, 0, view.w, view.h);
    if (lantern) {
      const glow = ctx.createRadialGradient(view.w / 2, view.h / 2, 30, view.w / 2, view.h / 2, 330);
      glow.addColorStop(0, 'rgba(255,190,90,0.34)'); glow.addColorStop(1, 'rgba(255,190,90,0)');
      ctx.fillStyle = glow; ctx.fillRect(0, 0, view.w, view.h);
    }
  }
  // Soft vignette for a storybook frame.
  const vig = ctx.createRadialGradient(view.w / 2, view.h / 2, view.h * 0.42, view.w / 2, view.h / 2, view.h * 0.95);
  vig.addColorStop(0, 'rgba(20,16,8,0)'); vig.addColorStop(1, 'rgba(20,16,8,0.30)');
  ctx.fillStyle = vig; ctx.fillRect(0, 0, view.w, view.h);
}

function tileZ(t) {
  if (t.type === T.WATER || t.type === T.DEEP) return 0;
  return Math.max(0, (t.e - 0.24)) * 46;
}

export function elevationAt(world, x, y) {
  const tx = Math.max(0, Math.min(WORLD_W - 1, Math.floor(x)));
  const ty = Math.max(0, Math.min(WORLD_H - 1, Math.floor(y)));
  return tileZ(world.tiles[ty][tx]);
}

function drawSunAndClouds(ctx, view, state) {
  const sx = view.w * (0.15 + state.dayPhase * 0.7), sy = 70 + Math.sin(state.dayPhase * Math.PI) * -34;
  ctx.fillStyle = state.dayFactor > 0.5 ? '#ffd95e' : '#e8ecf7';
  ctx.beginPath(); ctx.arc(sx, Math.max(46, sy), 26, 0, 6.29); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.82)';
  for (let i = 0; i < 7; i++) {
    const cx = ((i * 263 + state.time * (6 + i)) % (view.w + 240)) - 120;
    const cy = 44 + (i % 3) * 42;
    for (const [dx, dy, r] of [[0, 0, 30], [26, 4, 22], [-26, 5, 20], [8, -10, 20]]) {
      ctx.beginPath(); ctx.arc(cx + dx, cy + dy, r, 0, 6.29); ctx.fill();
    }
  }
}

function drawBridgePlanks(ctx, cx, cy) {
  ctx.strokeStyle = 'rgba(70,44,24,0.65)'; ctx.lineWidth = 2;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath(); ctx.moveTo(cx - 26, cy + i * 5); ctx.lineTo(cx + 26, cy + i * 5 - 8); ctx.stroke();
  }
}

function groundPoint(world, x, y, ox, oy, lift = 0) {
  const p = iso(x, y, elevationAt(world, x, y) + lift);
  return { x: p.x + ox, y: p.y + oy };
}

function drawDecor(ctx, world, x, y, ox, oy, time) {
  const t = world.tiles[y][x];
  const p = groundPoint(world, x + 0.5, y + 0.5, ox, oy);
  const s = 0.8 + (t.decorSeed || 0.5) * 0.55;
  ctx.fillStyle = 'rgba(40,70,35,0.25)';
  ctx.beginPath(); ctx.ellipse(p.x, p.y + 3, 15 * s, 6 * s, 0, 0, 6.29); ctx.fill();
  if (t.decor === 'pine') {
    ctx.fillStyle = '#6d4c2f'; ctx.fillRect(p.x - 3, p.y - 14 * s, 6, 14 * s);
    for (let i = 0; i < 3; i++) {
      const w = (30 - i * 7) * s, top = p.y - (34 + i * 15) * s;
      ctx.fillStyle = ['#2f7d4f', '#35945c', '#43a866'][i];
      ctx.beginPath(); ctx.moveTo(p.x, top); ctx.lineTo(p.x + w / 2, top + 24 * s);
      ctx.lineTo(p.x - w / 2, top + 24 * s); ctx.closePath(); ctx.fill();
    }
  } else if (t.decor === 'oak') {
    const sway = Math.sin(time * 1.4 + x) * 1.6;
    ctx.fillStyle = '#7a5230'; ctx.fillRect(p.x - 3.5, p.y - 20 * s, 7, 20 * s);
    for (const [dx, dy, r, c] of [[0, -38, 21, '#4c9a4e'], [-14, -28, 15, '#5cab57'], [14, -29, 16, '#3f8f49'], [2, -50, 14, '#6cbc67']]) {
      ctx.fillStyle = c; ctx.beginPath(); ctx.arc(p.x + dx * s + sway, p.y + dy * s, r * s, 0, 6.29); ctx.fill();
    }
    ctx.fillStyle = '#e4572e';
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(p.x + Math.sin(i * 2.4 + x) * 14 * s, p.y - (30 + i * 6) * s, 2.4, 0, 6.29); ctx.fill(); }
  } else if (t.decor === 'flowers') {
    for (let i = 0; i < 7; i++) {
      const fx = p.x + Math.sin(i * 2.7 + x * 3) * 17, fy = p.y + Math.cos(i * 1.9 + y) * 7;
      ctx.fillStyle = ['#ef6f9c', '#ffd166', '#ffffff', '#b8a9e8'][i % 4];
      ctx.beginPath(); ctx.arc(fx, fy - 4, 3.2, 0, 6.29); ctx.fill();
      ctx.strokeStyle = '#3f8f49'; ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx, fy - 4); ctx.stroke();
    }
  } else if (t.decor === 'bush') {
    ctx.fillStyle = '#4c9a4e';
    for (const dx of [-9, 0, 9]) { ctx.beginPath(); ctx.arc(p.x + dx * s, p.y - 8 * s, 10 * s, 0, 6.29); ctx.fill(); }
  } else if (t.decor === 'rock') {
    ctx.fillStyle = '#8d8780';
    ctx.beginPath(); ctx.moveTo(p.x - 15 * s, p.y); ctx.lineTo(p.x - 6 * s, p.y - 17 * s);
    ctx.lineTo(p.x + 7 * s, p.y - 21 * s); ctx.lineTo(p.x + 16 * s, p.y); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#a49d95';
    ctx.beginPath(); ctx.moveTo(p.x - 6 * s, p.y - 17 * s); ctx.lineTo(p.x + 7 * s, p.y - 21 * s);
    ctx.lineTo(p.x + 3 * s, p.y); ctx.lineTo(p.x - 9 * s, p.y); ctx.closePath(); ctx.fill();
  } else if (t.decor === 'shell') {
    ctx.fillStyle = '#f6c6d9'; ctx.beginPath(); ctx.arc(p.x, p.y - 3, 6, Math.PI, 0); ctx.fill();
  }
}

function box(ctx, x, y, w, h, d, wall, roof) {
  // Simple isometric building: two walls and a prism roof.
  ctx.fillStyle = shade(wall, 0.82);
  ctx.beginPath(); ctx.moveTo(x - w, y - d); ctx.lineTo(x, y - d + w / 2); ctx.lineTo(x, y + w / 2); ctx.lineTo(x - w, y); ctx.closePath(); ctx.fill();
  ctx.fillStyle = shade(wall, 1.02);
  ctx.beginPath(); ctx.moveTo(x + w, y - d); ctx.lineTo(x, y - d + w / 2); ctx.lineTo(x, y + w / 2); ctx.lineTo(x + w, y); ctx.closePath(); ctx.fill();
  ctx.fillStyle = roof;
  ctx.beginPath(); ctx.moveTo(x - w - 5, y - d); ctx.lineTo(x, y - d - h); ctx.lineTo(x + w + 5, y - d);
  ctx.lineTo(x, y - d + w / 2 + 4); ctx.closePath(); ctx.fill();
}

function drawHouse(ctx, world, h, ox, oy, state) {
  const p = groundPoint(world, h.x + 0.5, h.y + 0.5, ox, oy);
  // Chimney smoke curls over every village roof.
  for (let i = 0; i < 3; i++) {
    const ph = (state.time * 0.35 + (h.seed || 0) + i / 3) % 1;
    ctx.fillStyle = `rgba(245,245,245,${0.5 * (1 - ph)})`;
    ctx.beginPath();
    ctx.arc(p.x + 13 + ph * 14, p.y - 52 - ph * 34, 4 + ph * 7, 0, 6.29); ctx.fill();
  }
  box(ctx, p.x, p.y, 24, 20, 30, '#f3e2c2', h.roof);
  ctx.fillStyle = '#6d4c2f'; ctx.fillRect(p.x - 4, p.y - 16, 9, 17);
  ctx.fillStyle = state.dayFactor < 0.7 ? '#ffd95e' : '#bfe3ef';
  ctx.fillRect(p.x + 8, p.y - 24, 8, 8); ctx.fillRect(p.x - 17, p.y - 22, 7, 7);
}

function drawLandmark(ctx, world, lm, ox, oy, time, isTarget, view, state) {
  const p = groundPoint(world, lm.x + 0.5, lm.y + 0.5, ox, oy);
  if (isTarget) {
    const beam = ctx.createLinearGradient(0, p.y - 230, 0, p.y);
    beam.addColorStop(0, 'rgba(255,220,90,0)');
    beam.addColorStop(1, 'rgba(255,220,90,0.5)');
    ctx.fillStyle = beam;
    ctx.beginPath(); ctx.moveTo(p.x - 9, p.y); ctx.lineTo(p.x, p.y - 230); ctx.lineTo(p.x + 9, p.y); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#ffd95e'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(p.x, p.y + 4, 42 + Math.sin(time * 3) * 5, 17, 0, 0, 6.29); ctx.stroke();
  }
  if (lm.kind === 'windmill') {
    ctx.fillStyle = '#f3e2c2';
    ctx.beginPath(); ctx.moveTo(p.x - 22, p.y); ctx.lineTo(p.x - 13, p.y - 92); ctx.lineTo(p.x + 13, p.y - 92); ctx.lineTo(p.x + 22, p.y); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c0392b';
    ctx.beginPath(); ctx.moveTo(p.x - 19, p.y - 90); ctx.lineTo(p.x, p.y - 122); ctx.lineTo(p.x + 19, p.y - 90); ctx.closePath(); ctx.fill();
    ctx.save(); ctx.translate(p.x, p.y - 96); ctx.rotate(time * 0.55);
    ctx.fillStyle = '#fff7e0'; ctx.strokeStyle = '#8a6a45'; ctx.lineWidth = 3;
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(9, -52); ctx.lineTo(20, -46); ctx.lineTo(4, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = '#6d4c2f'; ctx.fillRect(p.x - 6, p.y - 26, 12, 26);
  } else if (lm.kind === 'lighthouse') {
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = i % 2 ? '#e4572e' : '#f8f4e6';
      const w0 = 25 - i * 2.4, w1 = 25 - (i + 1) * 2.4, y0 = p.y - i * 27;
      ctx.beginPath(); ctx.moveTo(p.x - w0, y0); ctx.lineTo(p.x - w1, y0 - 27);
      ctx.lineTo(p.x + w1, y0 - 27); ctx.lineTo(p.x + w0, y0); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#35424e'; ctx.fillRect(p.x - 15, p.y - 152, 30, 18);
    ctx.fillStyle = '#ffd95e'; ctx.beginPath(); ctx.arc(p.x, p.y - 143, 8, 0, 6.29); ctx.fill();
    const a = time * 0.7;
    ctx.fillStyle = 'rgba(255,230,130,0.28)';
    ctx.beginPath(); ctx.moveTo(p.x, p.y - 143);
    ctx.lineTo(p.x + Math.cos(a) * 190, p.y - 143 + Math.sin(a) * 52);
    ctx.lineTo(p.x + Math.cos(a + 0.16) * 190, p.y - 143 + Math.sin(a + 0.16) * 52);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#35424e';
    ctx.beginPath(); ctx.moveTo(p.x - 19, p.y - 152); ctx.lineTo(p.x, p.y - 176); ctx.lineTo(p.x + 19, p.y - 152); ctx.closePath(); ctx.fill();
  } else if (lm.kind === 'castle') {
    box(ctx, p.x, p.y, 42, 30, 62, '#aeb8c4', '#5d6d7e');
    for (const dx of [-44, 44]) {
      ctx.fillStyle = '#98a4b3'; ctx.fillRect(p.x + dx - 13, p.y - 104, 26, 104);
      ctx.fillStyle = '#7d3c4c';
      ctx.beginPath(); ctx.moveTo(p.x + dx - 18, p.y - 102); ctx.lineTo(p.x + dx, p.y - 138); ctx.lineTo(p.x + dx + 18, p.y - 102); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#35424e'; ctx.beginPath(); ctx.moveTo(p.x + dx, p.y - 138); ctx.lineTo(p.x + dx, p.y - 156); ctx.stroke();
      ctx.fillStyle = '#e4572e';
      ctx.beginPath(); ctx.moveTo(p.x + dx, p.y - 156); ctx.lineTo(p.x + dx + 17, p.y - 150 + Math.sin(time * 5 + dx) * 2); ctx.lineTo(p.x + dx, p.y - 144); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#35424e'; ctx.beginPath(); ctx.arc(p.x, p.y - 8, 13, Math.PI, 0); ctx.fill(); ctx.fillRect(p.x - 13, p.y - 8, 26, 12);
  } else if (lm.kind === 'arch') {
    ctx.fillStyle = '#e9c46a';
    ctx.fillRect(p.x - 42, p.y - 76, 15, 76); ctx.fillRect(p.x + 27, p.y - 76, 15, 76);
    ctx.beginPath(); ctx.arc(p.x, p.y - 74, 42, Math.PI, 0); ctx.lineTo(p.x + 27, p.y - 74);
    ctx.arc(p.x, p.y - 74, 27, 0, Math.PI, true); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff3b0'; ctx.beginPath(); ctx.arc(p.x, p.y - 112, 10, 0, 6.29); ctx.fill();
  } else if (lm.kind === 'falls') {
    ctx.fillStyle = '#8d8780';
    ctx.beginPath(); ctx.moveTo(p.x - 52, p.y + 6); ctx.lineTo(p.x - 34, p.y - 104); ctx.lineTo(p.x + 34, p.y - 104); ctx.lineTo(p.x + 52, p.y + 6); ctx.closePath(); ctx.fill();
    const grad = ctx.createLinearGradient(0, p.y - 100, 0, p.y + 8);
    grad.addColorStop(0, '#c9f2ff'); grad.addColorStop(1, '#3aa7c9');
    ctx.fillStyle = grad; ctx.fillRect(p.x - 15, p.y - 102, 30, 106);
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      const yy = p.y - 96 + ((time * 90 + i * 23) % 100);
      ctx.beginPath(); ctx.moveTo(p.x - 11 + i * 5, yy); ctx.lineTo(p.x - 11 + i * 5, yy + 13); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.arc(p.x - 22 + i * 9, p.y + 4 + Math.sin(time * 4 + i) * 2, 7, 0, 6.29); ctx.fill(); }
  } else if (lm.kind === 'observatory') {
    box(ctx, p.x, p.y, 32, 16, 44, '#e8e2f4', '#6c5b9e');
    ctx.fillStyle = '#b8a9e8';
    ctx.beginPath(); ctx.arc(p.x, p.y - 62, 31, Math.PI, 0); ctx.closePath(); ctx.fill();
    ctx.save(); ctx.translate(p.x + 8, p.y - 76); ctx.rotate(-0.62);
    ctx.fillStyle = '#d9a441'; ctx.fillRect(0, -6, 58, 12);
    ctx.fillStyle = '#8a5a1d'; ctx.fillRect(50, -8, 10, 16);
    ctx.restore();
  } else if (lm.kind === 'market') {
    for (const [dx, c] of [[-38, '#e4572e'], [0, '#2a9d8f'], [38, '#e9c46a']]) {
      ctx.fillStyle = '#8a6a45'; ctx.fillRect(p.x + dx - 24, p.y - 26, 48, 26);
      ctx.fillStyle = c;
      ctx.beginPath(); ctx.moveTo(p.x + dx - 30, p.y - 26); ctx.lineTo(p.x + dx, p.y - 52); ctx.lineTo(p.x + dx + 30, p.y - 26); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fff7e0';
      for (let i = -2; i <= 2; i++) ctx.fillRect(p.x + dx + i * 11 - 3, p.y - 34 + Math.abs(i) * 3, 6, 9);
    }
  } else {
    box(ctx, p.x, p.y, 34, 26, 48, '#fdf0d5', '#e4572e');
    ctx.fillStyle = '#35424e'; ctx.fillRect(p.x - 7, p.y - 30, 14, 30);
    ctx.fillStyle = '#fff7e0'; ctx.fillRect(p.x - 30, p.y - 66, 60, 17);
    ctx.fillStyle = '#8a3b12'; ctx.font = 'bold 12px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText('POST', p.x, p.y - 53);
    ctx.strokeStyle = '#35424e'; ctx.beginPath(); ctx.moveTo(p.x + 26, p.y - 74); ctx.lineTo(p.x + 26, p.y - 104); ctx.stroke();
    ctx.fillStyle = '#f2c14e';
    ctx.beginPath(); ctx.moveTo(p.x + 26, p.y - 104); ctx.lineTo(p.x + 48, p.y - 98 + Math.sin(time * 5) * 2); ctx.lineTo(p.x + 26, p.y - 91); ctx.closePath(); ctx.fill();
  }
  // Name plate only for the target, discovered, or nearby landmarks (less clutter).
  const nearPlayer = state && Math.hypot(lm.x - state.player.x, lm.y - state.player.y) < 20;
  if (!isTarget && !nearPlayer && !(state && state.discovered.has(lm.id))) return;
  ctx.font = '600 13px Georgia, serif';
  const w = ctx.measureText(lm.name).width + 18;
  let plateX = p.x, plateY = p.y - 196;
  if (view && plateY < 262 && plateX + w / 2 > view.w - 228) plateX = view.w - 228 - w / 2;
  if (plateY < 150 && plateX - w / 2 < 396) plateY = 150;
  plateY = Math.max(70, plateY);
  ctx.fillStyle = 'rgba(38,34,28,0.72)';
  roundRect(ctx, plateX - w / 2, plateY, w, 22, 11); ctx.fill();
  ctx.fillStyle = '#fff7e0'; ctx.textAlign = 'center';
  ctx.fillText(lm.name, plateX, plateY + 15);
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

function drawStar(ctx, world, s, ox, oy, time) {
  const p = groundPoint(world, s.x, s.y, ox, oy, 14 + Math.sin(time * 3 + s.phase) * 4);
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(time * 2 + s.phase);
  ctx.fillStyle = '#ffd95e'; ctx.strokeStyle = '#c98a12'; ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 4.5 : 10, a = i * Math.PI / 5 - Math.PI / 2;
    ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
}

function drawAnimal(ctx, world, a, ox, oy, time) {
  const p = groundPoint(world, a.x, a.y, ox, oy);
  const hop = a.kind === 'rabbit' ? Math.abs(Math.sin(time * 7 + a.phase)) * 7 : 0;
  ctx.fillStyle = 'rgba(40,70,35,0.25)';
  ctx.beginPath(); ctx.ellipse(p.x, p.y + 2, 12, 4.5, 0, 0, 6.29); ctx.fill();
  if (a.kind === 'rabbit') {
    ctx.fillStyle = '#f1e8dc';
    ctx.beginPath(); ctx.ellipse(p.x, p.y - 8 - hop, 11, 8, 0, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.arc(p.x + 10, p.y - 13 - hop, 6, 0, 6.29); ctx.fill();
    ctx.fillRect(p.x + 7, p.y - 30 - hop, 4, 13); ctx.fillRect(p.x + 13, p.y - 29 - hop, 4, 12);
    ctx.fillStyle = '#e8a2b8'; ctx.fillRect(p.x + 8.4, p.y - 28 - hop, 1.6, 9);
  } else {
    ctx.fillStyle = '#b07a45';
    ctx.beginPath(); ctx.ellipse(p.x, p.y - 17, 17, 10, 0, 0, 6.29); ctx.fill();
    ctx.fillRect(p.x - 13, p.y - 13, 4, 13); ctx.fillRect(p.x + 9, p.y - 13, 4, 13);
    ctx.beginPath(); ctx.arc(p.x + 19, p.y - 27, 7.5, 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#7a5230'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(p.x + 18, p.y - 33); ctx.lineTo(p.x + 13, p.y - 44);
    ctx.moveTo(p.x + 21, p.y - 33); ctx.lineTo(p.x + 26, p.y - 44); ctx.stroke();
    ctx.fillStyle = '#fff7e0';
    for (const dx of [-7, 1, 8]) { ctx.beginPath(); ctx.arc(p.x + dx, p.y - 19, 2.2, 0, 6.29); ctx.fill(); }
  }
}

function drawPerson(ctx, p, opts) {
  const bob = opts.moving ? Math.abs(Math.sin(opts.time * 10)) * 3.4 : Math.sin(opts.time * 2) * 0.8;
  const y = p.y - bob;
  ctx.fillStyle = 'rgba(40,50,35,0.3)';
  ctx.beginPath(); ctx.ellipse(p.x, p.y + 3, 13, 5, 0, 0, 6.29); ctx.fill();
  const swing = opts.moving ? Math.sin(opts.time * 10) * 7 : 0;
  ctx.strokeStyle = '#3d405b'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(p.x - 3, y - 16); ctx.lineTo(p.x - 4 + swing, y - 1); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(p.x + 3, y - 16); ctx.lineTo(p.x + 4 - swing, y - 1); ctx.stroke();
  ctx.fillStyle = opts.coat;
  ctx.beginPath(); ctx.moveTo(p.x - 9, y - 14); ctx.lineTo(p.x - 7, y - 38);
  ctx.lineTo(p.x + 7, y - 38); ctx.lineTo(p.x + 9, y - 14); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = opts.coat; ctx.lineWidth = 4.6;
  ctx.beginPath(); ctx.moveTo(p.x - 7, y - 35); ctx.lineTo(p.x - 12 - swing * 0.6, y - 20); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(p.x + 7, y - 35); ctx.lineTo(p.x + 12 + swing * 0.6, y - 20); ctx.stroke();
  ctx.fillStyle = opts.skin;
  ctx.beginPath(); ctx.arc(p.x, y - 46, 9.5, 0, 6.29); ctx.fill();
  ctx.fillStyle = opts.hair;
  ctx.beginPath(); ctx.arc(p.x, y - 49, 9.8, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
  ctx.fillRect(p.x - 9.8, y - 50, 4, 13); ctx.fillRect(p.x + 5.8, y - 50, 4, 13);
  ctx.fillStyle = '#263238';
  ctx.beginPath(); ctx.arc(p.x - 3.4, y - 45, 1.25, 0, 6.29); ctx.arc(p.x + 3.4, y - 45, 1.25, 0, 6.29); ctx.fill();
  ctx.strokeStyle = '#a85b4a'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(p.x, y - 42.5, 3.4, 0.25, Math.PI - 0.25); ctx.stroke();
  if (opts.hat) {
    ctx.fillStyle = opts.hat;
    ctx.beginPath(); ctx.ellipse(p.x, y - 54, 15, 4.6, 0, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.arc(p.x, y - 54, 9, Math.PI, 0); ctx.fill();
  }
}

function drawNpc(ctx, world, n, ox, oy, time) {
  const p = groundPoint(world, n.x, n.y, ox, oy);
  drawPerson(ctx, p, { moving: n.moving, time: time + n.phase, coat: n.color, skin: '#f2c49b', hair: n.hair });
  ctx.font = '600 11px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(38,34,28,0.62)';
  const w = ctx.measureText(n.name).width + 12;
  roundRect(ctx, p.x - w / 2, p.y - 78, w, 17, 8); ctx.fill();
  ctx.fillStyle = '#fff7e0'; ctx.fillText(n.name, p.x, p.y - 66);
}

function drawPlayer(ctx, world, player, ox, oy, time) {
  const p = groundPoint(world, player.x, player.y, ox, oy);
  ctx.save(); ctx.translate(p.x, p.y); ctx.scale(1.16, 1.16); ctx.translate(-p.x, -p.y);
  if (player.inCart) {
    const bounce = player.moving ? Math.sin(time * 13) * 1.6 : 0;
    ctx.fillStyle = 'rgba(40,50,35,0.3)';
    ctx.beginPath(); ctx.ellipse(p.x, p.y + 6, 38, 12, 0, 0, 6.29); ctx.fill();
    // Pony: body, arched neck, muzzle, mane, tail and ears so it reads as a horse, not a table.
    ctx.strokeStyle = '#5d3a1e'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(p.x + 15, p.y - 30 + bounce);
    ctx.quadraticCurveTo(p.x + 4, p.y - 18 + bounce, p.x + 8, p.y - 4 + bounce); ctx.stroke();
    ctx.fillStyle = '#8a5a33';
    ctx.beginPath(); ctx.ellipse(p.x + 34, p.y - 24 + bounce, 21, 12, 0, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.moveTo(p.x + 44, p.y - 32 + bounce); ctx.lineTo(p.x + 54, p.y - 48 + bounce);
    ctx.lineTo(p.x + 63, p.y - 42 + bounce); ctx.lineTo(p.x + 54, p.y - 22 + bounce); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.ellipse(p.x + 62, p.y - 42 + bounce, 10, 7, 0.5, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#a9744f';
    ctx.beginPath(); ctx.ellipse(p.x + 70, p.y - 37 + bounce, 6, 4.4, 0.5, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#5d3a1e';
    ctx.beginPath(); ctx.moveTo(p.x + 50, p.y - 52 + bounce); ctx.lineTo(p.x + 56, p.y - 62 + bounce);
    ctx.lineTo(p.x + 59, p.y - 50 + bounce); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(p.x + 44, p.y - 34 + bounce); ctx.lineTo(p.x + 52, p.y - 54 + bounce);
    ctx.lineTo(p.x + 58, p.y - 50 + bounce); ctx.lineTo(p.x + 50, p.y - 30 + bounce); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#263238';
    ctx.beginPath(); ctx.arc(p.x + 60, p.y - 45 + bounce, 1.7, 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#6d4525'; ctx.lineWidth = 4.4; ctx.lineCap = 'round';
    const trot = player.moving ? Math.sin(time * 11) * 8 : 0;
    for (const [dx, ph] of [[20, 0], [28, 3.1], [44, 3.1], [50, 0]]) {
      ctx.beginPath(); ctx.moveTo(p.x + dx, p.y - 15 + bounce);
      ctx.lineTo(p.x + dx + Math.sin(time * 11 + ph) * (player.moving ? 6 : 0), p.y + 3); ctx.stroke();
    }
    void trot;
    // Cart body and parcel stack.
    ctx.fillStyle = '#a9744f';
    ctx.beginPath(); ctx.moveTo(p.x - 42, p.y - 18 + bounce); ctx.lineTo(p.x + 8, p.y - 30 + bounce);
    ctx.lineTo(p.x + 16, p.y - 8 + bounce); ctx.lineTo(p.x - 34, p.y + 3 + bounce); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c98a5a'; ctx.fillRect(p.x - 40, p.y - 42 + bounce, 24, 20);
    ctx.fillStyle = '#e9c46a'; ctx.fillRect(p.x - 22, p.y - 52 + bounce, 19, 17);
    ctx.strokeStyle = '#8a3b12'; ctx.lineWidth = 2;
    ctx.strokeRect(p.x - 40, p.y - 42 + bounce, 24, 20); ctx.strokeRect(p.x - 22, p.y - 52 + bounce, 19, 17);
    for (const dx of [-30, 2]) {
      ctx.fillStyle = '#5d3a1e'; ctx.beginPath(); ctx.arc(p.x + dx, p.y + 2, 11, 0, 6.29); ctx.fill();
      ctx.strokeStyle = '#d9b380'; ctx.lineWidth = 2.4;
      for (let i = 0; i < 4; i++) {
        const a = time * (player.moving ? 5 : 0) + i * Math.PI / 2;
        ctx.beginPath(); ctx.moveTo(p.x + dx, p.y + 2);
        ctx.lineTo(p.x + dx + Math.cos(a) * 9, p.y + 2 + Math.sin(a) * 9); ctx.stroke();
      }
    }
    drawPerson(ctx, { x: p.x - 2, y: p.y - 26 + bounce }, {
      moving: false, time, coat: '#e4572e', skin: '#f2c49b', hair: '#4a2f22', hat: '#f2c14e',
    });
  } else {
    drawPerson(ctx, p, {
      moving: player.moving, time, coat: '#e4572e', skin: '#f2c49b', hair: '#4a2f22', hat: '#f2c14e',
    });
    // Parcel backpack.
    ctx.fillStyle = '#c98a5a'; ctx.fillRect(p.x - 17, p.y - 40, 9, 15);
    ctx.strokeStyle = '#8a3b12'; ctx.lineWidth = 1.6; ctx.strokeRect(p.x - 17, p.y - 40, 9, 15);
  }
  ctx.restore();
}

function drawWeather(ctx, view, state) {
  if (state.weather && state.weather.kind === 'rain') {
    ctx.strokeStyle = 'rgba(190,220,255,0.55)'; ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = 0; i < 130; i++) {
      const x = ((i * 137 + state.time * 260) % (view.w + 60)) - 30;
      const y = ((i * 89 + state.time * 620) % (view.h + 40)) - 20;
      ctx.moveTo(x, y); ctx.lineTo(x - 5, y + 17);
    }
    ctx.stroke();
    ctx.fillStyle = 'rgba(70,90,120,0.16)'; ctx.fillRect(0, 0, view.w, view.h);
  }
  if (state.weather && state.weather.kind === 'fog') {
    for (let i = 0; i < 7; i++) {
      const fx = ((i * 311 + state.time * 22) % (view.w + 420)) - 210;
      const fy = 90 + (i % 4) * (view.h / 4.4);
      const g = ctx.createRadialGradient(fx, fy, 10, fx, fy, 230);
      g.addColorStop(0, 'rgba(235,240,245,0.34)'); g.addColorStop(1, 'rgba(235,240,245,0)');
      ctx.fillStyle = g; ctx.fillRect(fx - 230, fy - 160, 460, 320);
    }
  }
  // Drifting petals and fireflies give the valley air.
  for (let i = 0; i < 46; i++) {
    const x = ((i * 173 + state.time * (14 + (i % 5) * 4)) % (view.w + 40)) - 20;
    const y = ((i * 97 + Math.sin(state.time + i) * 24 + state.time * 9) % (view.h + 30)) - 15;
    if (state.dayFactor < 0.62) {
      ctx.fillStyle = `rgba(255,240,150,${0.45 + Math.sin(state.time * 3 + i) * 0.35})`;
      ctx.beginPath(); ctx.arc(x, y, 2.2, 0, 6.29); ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(255,214,224,0.75)';
      ctx.save(); ctx.translate(x, y); ctx.rotate(state.time + i);
      ctx.beginPath(); ctx.ellipse(0, 0, 4.4, 2.4, 0, 0, 6.29); ctx.fill(); ctx.restore();
    }
  }
}


function drawHiddenPlace(ctx, world, h, ox, oy, time, discovered) {
  const p = groundPoint(world, h.x + 0.5, h.y + 0.5, ox, oy);
  ctx.fillStyle = 'rgba(40,70,35,0.25)';
  ctx.beginPath(); ctx.ellipse(p.x, p.y + 4, 30, 11, 0, 0, 6.29); ctx.fill();
  if (!discovered) {
    // A faint sparkle hints something waits off the road.
    const tw = 0.5 + Math.sin(time * 3 + h.x) * 0.5;
    ctx.fillStyle = `rgba(255,233,176,${0.35 + tw * 0.5})`;
    ctx.beginPath(); ctx.arc(p.x, p.y - 26 - tw * 6, 3.4, 0, 6.29); ctx.fill();
  }
  if (h.kind === 'stones') {
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * 6.28, sx = p.x + Math.cos(a) * 24, sy = p.y + Math.sin(a) * 10;
      ctx.fillStyle = i % 2 ? '#8d8780' : '#a49d95';
      ctx.beginPath(); ctx.moveTo(sx - 7, sy); ctx.lineTo(sx - 4, sy - 30 - (i % 3) * 6);
      ctx.lineTo(sx + 5, sy - 26 - (i % 3) * 6); ctx.lineTo(sx + 8, sy); ctx.closePath(); ctx.fill();
    }
  } else if (h.kind === 'shrine') {
    ctx.fillStyle = '#b5654d'; ctx.fillRect(p.x - 16, p.y - 34, 32, 34);
    ctx.fillStyle = '#7d3c4c';
    ctx.beginPath(); ctx.moveTo(p.x - 24, p.y - 32); ctx.lineTo(p.x, p.y - 56); ctx.lineTo(p.x + 24, p.y - 32); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd95e'; ctx.beginPath(); ctx.arc(p.x, p.y - 18, 6 + Math.sin(time * 4) * 1.4, 0, 6.29); ctx.fill();
  } else if (h.kind === 'grove') {
    for (const [dx, dy, r] of [[-20, -30, 20], [16, -38, 24], [0, -54, 18]]) {
      ctx.fillStyle = '#6d4c2f'; ctx.fillRect(p.x + dx - 3, p.y + dy + 8, 6, 26);
      ctx.fillStyle = '#3f8f49'; ctx.beginPath(); ctx.arc(p.x + dx, p.y + dy, r, 0, 6.29); ctx.fill();
      ctx.fillStyle = '#ef6f9c';
      for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(p.x + dx + Math.sin(i * 2.2 + h.x) * r * 0.7, p.y + dy + Math.cos(i * 1.7) * r * 0.5, 2.6, 0, 6.29); ctx.fill(); }
    }
  } else if (h.kind === 'pond') {
    ctx.fillStyle = '#3aa7c9';
    ctx.beginPath(); ctx.ellipse(p.x, p.y, 34, 15, 0, 0, 6.29); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(p.x, p.y, 22 + Math.sin(time * 2) * 3, 9, 0, 0, 6.29); ctx.stroke();
    ctx.fillStyle = '#f6c6d9';
    for (const dx of [-16, 8, 20]) { ctx.beginPath(); ctx.arc(p.x + dx, p.y - 3, 4.5, 0, 6.29); ctx.fill(); }
  } else { // grotto
    ctx.fillStyle = '#6d6875';
    ctx.beginPath(); ctx.moveTo(p.x - 34, p.y + 4); ctx.lineTo(p.x - 18, p.y - 52);
    ctx.lineTo(p.x + 20, p.y - 58); ctx.lineTo(p.x + 36, p.y + 4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#241f31';
    ctx.beginPath(); ctx.ellipse(p.x, p.y - 16, 15, 20, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#b8a9e8';
    for (const dx of [-22, 24]) {
      ctx.beginPath(); ctx.moveTo(p.x + dx, p.y); ctx.lineTo(p.x + dx + 5, p.y - 22); ctx.lineTo(p.x + dx + 10, p.y); ctx.closePath(); ctx.fill();
    }
  }
  if (discovered) {
    ctx.font = '600 11.5px Georgia, serif'; ctx.textAlign = 'center';
    const w = ctx.measureText('✦ ' + h.name).width + 14;
    ctx.fillStyle = 'rgba(58,44,84,0.72)';
    roundRect(ctx, p.x - w / 2, p.y - 84, w, 19, 9); ctx.fill();
    ctx.fillStyle = '#e8defc'; ctx.fillText('✦ ' + h.name, p.x, p.y - 71);
  }
}

function drawLostParcel(ctx, world, state, ox, oy, time) {
  const lp = state.lostParcel;
  const p = groundPoint(world, lp.x, lp.y, ox, oy, 6 + Math.sin(time * 3.4) * 3);
  const glow = ctx.createRadialGradient(p.x, p.y - 10, 2, p.x, p.y - 10, 34);
  glow.addColorStop(0, 'rgba(126,217,87,0.5)'); glow.addColorStop(1, 'rgba(126,217,87,0)');
  ctx.fillStyle = glow; ctx.fillRect(p.x - 34, p.y - 44, 68, 68);
  ctx.fillStyle = '#c98a5a'; ctx.fillRect(p.x - 11, p.y - 20, 22, 17);
  ctx.strokeStyle = '#8a3b12'; ctx.lineWidth = 2; ctx.strokeRect(p.x - 11, p.y - 20, 22, 17);
  ctx.beginPath(); ctx.moveTo(p.x, p.y - 20); ctx.lineTo(p.x, p.y - 3); ctx.stroke();
  ctx.fillStyle = '#2f7d4f'; ctx.font = 'bold 17px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText('!', p.x, p.y - 27);
}

function drawParticles(ctx, world, state, ox, oy) {
  for (const p of state.particles || []) {
    const gp = groundPoint(world, p.x, p.y, ox, oy, 10 + p.t * 16);
    ctx.save(); ctx.globalAlpha = Math.max(0, 1 - p.t / p.life);
    ctx.fillStyle = p.color;
    if (p.shape === 'heart') {
      ctx.font = `${p.r + p.t * 5}px Georgia, serif`; ctx.textAlign = 'center';
      ctx.fillText('♥', gp.x, gp.y - 14);
    } else {
      ctx.beginPath(); ctx.arc(gp.x, gp.y, p.r, 0, 6.29); ctx.fill();
    }
    ctx.restore();
  }
}

// Miso the fox: orange coat, white-tipped wagging tail, pointy ears, name plate.
function drawPet(ctx, world, pet, ox, oy, time) {
  const p = groundPoint(world, pet.x, pet.y, ox, oy);
  const hop = pet.moving ? Math.abs(Math.sin(pet.phase)) * 5 : Math.sin(time * 2.4) * 1.2;
  const y = p.y - hop;
  ctx.fillStyle = 'rgba(40,70,35,0.28)';
  ctx.beginPath(); ctx.ellipse(p.x, p.y + 3, 15, 5.5, 0, 0, 6.29); ctx.fill();
  const wag = Math.sin(time * (pet.moving ? 9 : 5)) * 6;
  // Big bushy tail with a white tip, sweeping behind.
  ctx.fillStyle = '#d96f26';
  ctx.beginPath();
  ctx.moveTo(p.x - 12, y - 13);
  ctx.quadraticCurveTo(p.x - 34, y - 20 + wag, p.x - 38, y - 6 + wag);
  ctx.quadraticCurveTo(p.x - 26, y + 1, p.x - 11, y - 5);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff7e0';
  ctx.beginPath(); ctx.ellipse(p.x - 35, y - 8 + wag, 7, 5.4, -0.5, 0, 6.29); ctx.fill();
  // Legs trot when following.
  ctx.strokeStyle = '#8a4a1d'; ctx.lineWidth = 3.6; ctx.lineCap = 'round';
  const trot = pet.moving ? Math.sin(pet.phase) * 6 : 0;
  for (const [dx, ph] of [[-9, 0], [-4, 3.1], [7, 3.1], [12, 0]]) {
    ctx.beginPath(); ctx.moveTo(p.x + dx, y - 9);
    ctx.lineTo(p.x + dx + Math.sin(pet.phase + ph) * (pet.moving ? 4.5 : 0), y + 2); ctx.stroke();
  }
  void trot;
  // Body, white chest, head with ears and snout.
  ctx.fillStyle = '#e07f2e';
  ctx.beginPath(); ctx.ellipse(p.x, y - 14, 17, 10.5, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#fff1dc';
  ctx.beginPath(); ctx.ellipse(p.x + 7, y - 10, 10, 6.4, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#e07f2e';
  ctx.beginPath(); ctx.arc(p.x + 17, y - 23, 9.5, 0, 6.29); ctx.fill();
  for (const dx of [11, 21]) {
    ctx.beginPath(); ctx.moveTo(p.x + dx - 4, y - 29); ctx.lineTo(p.x + dx, y - 42);
    ctx.lineTo(p.x + dx + 4.6, y - 29); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#7a3b12';
    ctx.beginPath(); ctx.moveTo(p.x + dx - 1.8, y - 31); ctx.lineTo(p.x + dx, y - 38);
    ctx.lineTo(p.x + dx + 2, y - 31); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e07f2e';
  }
  ctx.fillStyle = '#fff1dc';
  ctx.beginPath(); ctx.ellipse(p.x + 24, y - 19, 6.4, 4.4, 0.3, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#263238';
  ctx.beginPath(); ctx.arc(p.x + 29.5, y - 20.5, 2, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.arc(p.x + 19, y - 25, 1.7, 0, 6.29); ctx.fill();
  // Little courier scarf to match the player.
  ctx.fillStyle = '#2a9d8f'; ctx.fillRect(p.x + 8, y - 18, 13, 5);
  ctx.beginPath(); ctx.moveTo(p.x + 9, y - 13); ctx.lineTo(p.x + 3 - wag * 0.4, y - 4);
  ctx.lineTo(p.x + 13, y - 12); ctx.closePath(); ctx.fill();
  ctx.font = '600 11px Georgia, serif'; ctx.textAlign = 'center';
  const label = `♥ ${PET.name}`;
  const w = ctx.measureText(label).width + 14;
  ctx.fillStyle = 'rgba(122,59,18,0.72)';
  roundRect(ctx, p.x - w / 2, y - 64, w, 18, 9); ctx.fill();
  ctx.fillStyle = '#ffe9d6'; ctx.fillText(label, p.x, y - 51);
}

// Festival lantern strings strung over every landmark, glowing at dusk.
function drawLanternStrings(ctx, world, lm, ox, oy, time, state) {
  const p = groundPoint(world, lm.x + 0.5, lm.y + 0.5, ox, oy);
  const colors = ['#e4572e', '#ffd95e', '#ef6f9c', '#2a9d8f', '#b8a9e8'];
  const glow = state.dayFactor < 0.78;
  for (let sIdx = 0; sIdx < FESTIVAL.stringsPerLandmark; sIdx++) {
    const half = sIdx === 0 ? 104 : 76;
    const topY = p.y - (sIdx === 0 ? 132 : 92);
    const sag = sIdx === 0 ? 30 : 22;
    ctx.strokeStyle = 'rgba(70,44,24,0.75)'; ctx.lineWidth = 2;
    for (const side of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(p.x + side * half, topY);
      ctx.lineTo(p.x + side * half, p.y + 2); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(90,60,35,0.8)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(p.x - half, topY);
    ctx.quadraticCurveTo(p.x, topY + sag * 2, p.x + half, topY); ctx.stroke();
    for (let i = 0; i < FESTIVAL.lanternsPerString; i++) {
      const t = (i + 0.5) / FESTIVAL.lanternsPerString;
      const lx = p.x - half + t * half * 2;
      const ly = topY + Math.sin(t * Math.PI) * sag + Math.sin(time * 2.2 + i * 1.3 + sIdx * 2) * 2.2;
      const c = colors[(i + sIdx * 2) % colors.length];
      if (glow) {
        const g = ctx.createRadialGradient(lx, ly + 9, 2, lx, ly + 9, 26);
        g.addColorStop(0, 'rgba(255,205,110,0.5)'); g.addColorStop(1, 'rgba(255,205,110,0)');
        ctx.fillStyle = g; ctx.fillRect(lx - 26, ly - 17, 52, 52);
      }
      ctx.strokeStyle = 'rgba(90,60,35,0.8)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(lx, ly - 3); ctx.lineTo(lx, ly + 2); ctx.stroke();
      ctx.fillStyle = c;
      ctx.beginPath(); ctx.ellipse(lx, ly + 10, 7.6, 9.4, 0, 0, 6.29); ctx.fill();
      ctx.strokeStyle = 'rgba(122,59,18,0.55)'; ctx.lineWidth = 1;
      for (const k of [-0.55, 0, 0.55]) {
        ctx.beginPath(); ctx.ellipse(lx, ly + 10, Math.max(1.4, 7.6 * Math.abs(k) + 1.2), 9.4, 0, 0, 6.29); ctx.stroke();
      }
      ctx.fillStyle = '#7a3b12';
      ctx.fillRect(lx - 3.4, ly + 0.4, 6.8, 2.6); ctx.fillRect(lx - 3.4, ly + 18, 6.8, 2.6);
      ctx.strokeStyle = c; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(lx, ly + 20.6); ctx.lineTo(lx, ly + 27); ctx.stroke();
    }
  }
}

// Dusk fireworks: capped sparks with gravity and trails over the rooftops.
function drawFireworks(ctx, world, state, ox, oy) {
  for (const f of state.fireworks || []) {
    const gp = groundPoint(world, f.x, f.y, ox, oy, f.z);
    ctx.save(); ctx.globalAlpha = Math.max(0, 1 - f.t / f.life);
    const glow = ctx.createRadialGradient(gp.x, gp.y, 1, gp.x, gp.y, 13);
    glow.addColorStop(0, 'rgba(255,240,190,0.55)'); glow.addColorStop(1, 'rgba(255,240,190,0)');
    ctx.fillStyle = glow; ctx.fillRect(gp.x - 13, gp.y - 13, 26, 26);
    ctx.strokeStyle = f.color; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(gp.x, gp.y);
    ctx.lineTo(gp.x - f.vx * 30, gp.y + f.vz * 0.1 + 4); ctx.stroke();
    ctx.fillStyle = '#fff7e0';
    ctx.beginPath(); ctx.arc(gp.x, gp.y, f.r, 0, 6.29); ctx.fill();
    ctx.restore();
  }
}

export function drawFullMap(ctx, view, state) {
  const { world, player, route, questTarget } = state;
  ctx.fillStyle = 'rgba(24,30,44,0.72)'; ctx.fillRect(0, 0, view.w, view.h);
  const size = Math.min(view.w, view.h) - 90;
  const mx = (view.w - size) / 2, my = (view.h - size) / 2 + 12;
  ctx.fillStyle = '#f3e5c3';
  roundRect(ctx, mx - 18, my - 46, size + 36, size + 70, 18); ctx.fill();
  ctx.strokeStyle = '#a9744f'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#5d3a1e'; ctx.font = 'bold 27px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText('Map of Ember Vale', view.w / 2, my - 14);
  const cell = size / WORLD_W;
  for (let y = 0; y < WORLD_H; y++) for (let x = 0; x < WORLD_W; x++) {
    ctx.fillStyle = TILE_COLORS[world.tiles[y][x].type];
    ctx.fillRect(mx + x * cell, my + y * cell, cell + 0.6, cell + 0.6);
  }
  if (route && route.length > 1) {
    ctx.strokeStyle = '#e4572e'; ctx.lineWidth = 3.4; ctx.setLineDash([8, 6]);
    ctx.beginPath();
    route.forEach((r, i) => {
      const px = mx + r.x * cell, py = my + r.y * cell;
      if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
    });
    ctx.stroke(); ctx.setLineDash([]);
  }
  for (const lm of LANDMARKS) {
    const px = mx + lm.x * cell, py = my + lm.y * cell;
    const known = state.discovered.has(lm.id) || questTarget === lm.id;
    ctx.fillStyle = questTarget === lm.id ? '#ffd95e' : known ? '#fff7e0' : 'rgba(160,150,130,0.9)';
    ctx.strokeStyle = '#5d3a1e'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(px, py, questTarget === lm.id ? 8 : 5.5, 0, 6.29); ctx.fill(); ctx.stroke();
    ctx.font = '600 12.5px Georgia, serif'; ctx.textAlign = 'left';
    const label = known ? lm.name : '? undiscovered';
    ctx.fillStyle = 'rgba(243,229,195,0.88)';
    const w = ctx.measureText(label).width + 8;
    ctx.fillRect(px + 8, py - 9, w, 17);
    ctx.fillStyle = known ? '#4a2f16' : '#8a7a5c'; ctx.fillText(label, px + 12, py + 4);
  }
  for (const h of HIDDEN_PLACES) {
    if (!state.discovered.has(h.id)) continue;
    const px = mx + h.x * cell, py = my + h.y * cell;
    ctx.fillStyle = '#7d5ba6'; ctx.font = 'bold 13px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText('✦', px, py + 4);
    ctx.font = '600 11px Georgia, serif'; ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(243,229,195,0.88)';
    const w = ctx.measureText(h.name).width + 8;
    ctx.fillRect(px + 8, py - 8, w, 15);
    ctx.fillStyle = '#4a2f16'; ctx.fillText(h.name, px + 12, py + 3);
  }
  const px = mx + player.x * cell, py = my + player.y * cell;
  ctx.fillStyle = '#e4572e'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.arc(px, py, 8, 0, 6.29); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#5d3a1e'; ctx.font = '600 14px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText(`You are the red courier dot · ✦ hidden places found ${[...state.discovered].filter((id) => id.startsWith('h')).length}/12 · ? = undiscovered · M closes`, view.w / 2, my + size + 38);
}
