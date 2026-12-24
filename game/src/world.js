// Deterministic valley generation: terrain, a river, roads between landmarks, villages and scatter.
import { LANDMARKS, WORLD_H, WORLD_W } from './config.js';

export function makeRng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13; s ^= s >>> 17; s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

function hash2(x, y, seed) {
  let h = (x * 374761393 + y * 668265263 + seed * 1442695041) >>> 0;
  h = (h ^ (h >> 13)) >>> 0; h = Math.imul(h, 1274126177) >>> 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

function valueNoise(x, y, scale, seed) {
  const gx = x / scale, gy = y / scale;
  const x0 = Math.floor(gx), y0 = Math.floor(gy);
  const fx = gx - x0, fy = gy - y0;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const a = hash2(x0, y0, seed), b = hash2(x0 + 1, y0, seed);
  const c = hash2(x0, y0 + 1, seed), d = hash2(x0 + 1, y0 + 1, seed);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

function fbm(x, y, seed) {
  return valueNoise(x, y, 26, seed) * 0.55 + valueNoise(x, y, 12, seed + 7) * 0.3
    + valueNoise(x, y, 5, seed + 13) * 0.15;
}

export const T = { DEEP: 0, WATER: 1, SAND: 2, GRASS: 3, MEADOW: 4, FOREST: 5, ROCK: 6, SNOW: 7, ROAD: 8, BRIDGE: 9 };

export function generateWorld(seed = 20261224) {
  const rng = makeRng(seed);
  const tiles = [];
  for (let y = 0; y < WORLD_H; y++) {
    const row = [];
    for (let x = 0; x < WORLD_W; x++) {
      const edge = Math.min(x, y, WORLD_W - 1 - x, WORLD_H - 1 - y) / 16;
      let e = fbm(x, y, seed) * 0.85 + Math.min(1, edge) * 0.22 - 0.16;
      // A lake in the south-east and a mountain shoulder in the north-east.
      const lake = Math.hypot(x - 94, y - 94) / 13;
      if (lake < 1) e -= (1 - lake) * 0.5;
      const peak = Math.hypot(x - 86, y - 14) / 22;
      if (peak < 1) e += (1 - peak) * 0.55;
      const moist = fbm(x + 300, y + 90, seed + 41);
      row.push({ e, moist, type: T.GRASS, decor: null, road: false });
    }
    tiles.push(row);
  }
  // River: a wandering line from Mistfall down to the lake.
  let rx = 44;
  for (let y = 16; y < 96; y++) {
    rx += Math.round(Math.sin(y * 0.16) * 1.4 + (rng() - 0.5));
    rx = Math.max(30, Math.min(96, rx + (y > 70 ? 1 : 0)));
    for (let dx = -1; dx <= 1; dx++) {
      const t = tiles[y] && tiles[y][rx + dx];
      if (t) { t.e = Math.min(t.e, 0.16); t.river = true; }
    }
  }
  const classify = () => {
    for (const row of tiles) for (const t of row) {
      if (t.road) { t.type = t.river ? T.BRIDGE : T.ROAD; continue; }
      if (t.e < 0.13) t.type = T.DEEP;
      else if (t.e < 0.2) t.type = T.WATER;
      else if (t.e < 0.232) t.type = T.SAND;
      else if (t.e > 0.86) t.type = T.SNOW;
      else if (t.e > 0.72) t.type = T.ROCK;
      else if (t.moist > 0.58) t.type = T.FOREST;
      else if (t.moist > 0.44) t.type = T.MEADOW;
      else t.type = T.GRASS;
    }
  };
  classify();
  // Flatten pads under landmarks so buildings sit on readable ground.
  for (const lm of LANDMARKS) {
    for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
      const t = tiles[lm.y + dy] && tiles[lm.y + dy][lm.x + dx];
      if (t && Math.hypot(dx, dy) <= 3.2) { t.e = Math.max(0.34, Math.min(0.5, t.e)); t.river = false; }
    }
  }
  // Roads: connect landmarks in quest order with gently curved paths.
  const order = ['post', 'windmill', 'arch', 'falls', 'castle', 'observatory', 'lighthouse', 'market', 'post'];
  const byId = Object.fromEntries(LANDMARKS.map((l) => [l.id, l]));
  for (let i = 0; i < order.length - 1; i++) carveRoad(tiles, byId[order[i]], byId[order[i + 1]], rng);
  classify();
  scatterDecor(tiles, rng);
  const houses = placeHouses(tiles, rng);
  const stars = placeStars(tiles, rng);
  return { tiles, houses, stars, seed };
}

function carveRoad(tiles, a, b, rng) {
  const steps = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) * 2.2);
  const bend = (rng() - 0.5) * 14;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const bow = Math.sin(t * Math.PI) * bend;
    const x = Math.round(a.x + (b.x - a.x) * t + bow * 0.4);
    const y = Math.round(a.y + (b.y - a.y) * t + bow * 0.6);
    for (let dy = 0; dy <= 1; dy++) for (let dx = 0; dx <= 1; dx++) {
      const tile = tiles[y + dy] && tiles[y + dy][x + dx];
      if (tile) { tile.road = true; if (!tile.river) tile.e = Math.max(0.3, Math.min(0.55, tile.e)); }
    }
  }
}

function scatterDecor(tiles, rng) {
  for (let y = 1; y < WORLD_H - 1; y++) for (let x = 1; x < WORLD_W - 1; x++) {
    const t = tiles[y][x];
    if (t.road || t.type === T.WATER || t.type === T.DEEP) continue;
    const nearLandmark = LANDMARKS.some((l) => Math.hypot(l.x - x, l.y - y) < 4);
    if (nearLandmark) continue;
    const r = rng();
    if (t.type === T.FOREST && r < 0.62) t.decor = rng() < 0.5 ? 'pine' : 'oak';
    else if (t.type === T.MEADOW && r < 0.1) t.decor = 'flowers';
    else if (t.type === T.GRASS && r < 0.045) t.decor = 'oak';
    else if (t.type === T.GRASS && r < 0.07) t.decor = 'bush';
    else if (t.type === T.ROCK && r < 0.3) t.decor = 'rock';
    else if (t.type === T.SAND && r < 0.06) t.decor = 'shell';
    if (t.decor) t.decorSeed = rng();
  }
}

function placeHouses(tiles, rng) {
  const houses = [];
  const villages = [{ x: 30, y: 62, n: 7 }, { x: 58, y: 74, n: 6 }, { x: 22, y: 46, n: 4 }, { x: 78, y: 24, n: 4 }];
  const roofs = ['#c0392b', '#e67e22', '#7d5ba6', '#2e86ab', '#b56576'];
  for (const v of villages) {
    let placed = 0, guard = 0;
    while (placed < v.n && guard++ < 300) {
      const x = v.x + Math.round((rng() - 0.5) * 13);
      const y = v.y + Math.round((rng() - 0.5) * 13);
      const t = tiles[y] && tiles[y][x];
      if (!t || t.road || t.type === T.WATER || t.type === T.DEEP || t.decor) continue;
      if (LANDMARKS.some((l) => Math.hypot(l.x - x, l.y - y) < 3.4)) continue;
      if (houses.some((h) => Math.hypot(h.x - x, h.y - y) < 2.6)) continue;
      t.decor = 'house';
      houses.push({ x, y, roof: roofs[Math.floor(rng() * roofs.length)], seed: rng() });
      placed++;
    }
  }
  return houses;
}

function placeStars(tiles, rng) {
  const stars = [];
  let guard = 0;
  while (stars.length < 60 && guard++ < 4000) {
    const x = 3 + Math.floor(rng() * (WORLD_W - 6));
    const y = 3 + Math.floor(rng() * (WORLD_H - 6));
    const t = tiles[y][x];
    if (t.type === T.WATER || t.type === T.DEEP || t.decor === 'house') continue;
    stars.push({ x: x + 0.5, y: y + 0.5, taken: false, phase: rng() * 6.28 });
  }
  return stars;
}

export function tileAt(world, x, y) {
  const tx = Math.floor(x), ty = Math.floor(y);
  if (tx < 0 || ty < 0 || tx >= WORLD_W || ty >= WORLD_H) return null;
  return world.tiles[ty][tx];
}

export function walkable(world, x, y, inCart) {
  const t = tileAt(world, x, y);
  if (!t) return false;
  if (t.type === T.DEEP || t.type === T.WATER) return false;
  if (t.type === T.SNOW) return false;
  if (t.decor === 'house') return false;
  if (inCart && t.type === T.ROCK) return false;
  return true;
}

// A* over the tile grid so the dotted route follows roads and bridges like a real courier path.
export function findRoute(world, sx, sy, gx, gy) {
  const key = (x, y) => y * WORLD_W + x;
  const open = [{ x: Math.floor(sx), y: Math.floor(sy), g: 0, f: 0, parent: null }];
  const seen = new Map([[key(open[0].x, open[0].y), open[0]]]);
  const goal = { x: Math.floor(gx), y: Math.floor(gy) };
  let guard = 0;
  while (open.length && guard++ < 9000) {
    open.sort((a, b) => a.f - b.f);
    const cur = open.shift();
    if (Math.abs(cur.x - goal.x) + Math.abs(cur.y - goal.y) <= 1) {
      const path = [];
      for (let n = cur; n; n = n.parent) path.push({ x: n.x + 0.5, y: n.y + 0.5 });
      return path.reverse();
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (!walkable(world, nx + 0.5, ny + 0.5, false)) continue;
      const t = world.tiles[ny][nx];
      const cost = t.road ? 0.55 : t.type === T.FOREST ? 1.7 : t.type === T.ROCK ? 2.4 : 1;
      const g = cur.g + cost;
      const old = seen.get(key(nx, ny));
      if (old && old.g <= g) continue;
      const node = { x: nx, y: ny, g, f: g + Math.abs(nx - goal.x) + Math.abs(ny - goal.y), parent: cur };
      seen.set(key(nx, ny), node);
      open.push(node);
    }
  }
  return [{ x: sx, y: sy }, { x: gx, y: gy }];
}
