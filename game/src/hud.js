// Heads-up display: compact translucent quest card with parcel timer/integrity,
// minimap, compass, purse, and the shop / contract-board / journal / achievements
// (V) / finale overlays.
import { ACHIEVEMENTS, CONTRACT_KINDS, HIDDEN_PLACES, LANDMARKS, PET, UPGRADES, WORLD_H, WORLD_W, achievementProgress } from './config.js';
import { roundRect } from './render.js';
import { T } from './world.js';

const MINI_COLORS = {
  [T.DEEP]: '#1d6f9f', [T.WATER]: '#3aa7c9', [T.SAND]: '#eed9a4', [T.GRASS]: '#79c25f',
  [T.MEADOW]: '#93d16e', [T.FOREST]: '#4c8a45', [T.ROCK]: '#9a938c', [T.SNOW]: '#ffffff',
  [T.ROAD]: '#e6c88f', [T.BRIDGE]: '#a9744f',
};
const KIND_ICON = { timed: '◷', fragile: '◇', heavy: '▲', scenic: '✦' };

function panel(ctx, x, y, w, h, alpha = 0.62) {
  ctx.fillStyle = `rgba(30,28,24,${alpha})`;
  roundRect(ctx, x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,226,160,0.5)'; ctx.lineWidth = 1.4; ctx.stroke();
}

export function drawHud(ctx, view, state) {
  drawQuestCard(ctx, state);
  drawMinimap(ctx, view, state);
  drawCompass(ctx, view, state);
  drawStatusBar(ctx, view, state);
  if (state.banner) drawBanner(ctx, view, state);
  // Context prompt: systems advertise themselves when you reach a landmark.
  const near = LANDMARKS.find((l) => Math.hypot(l.x + 0.5 - state.player.x, l.y + 0.5 - state.player.y) < 5.2);
  if (near && !state.overlay) {
    const shop = near.id === 'post' || near.id === 'market';
    const text = `${near.name} — E deliver/cart · C contracts${shop ? ' · B shop' : ''} · F talk`;
    ctx.font = '600 14.5px Georgia, serif'; ctx.textAlign = 'center';
    const w = ctx.measureText(text).width + 40;
    panel(ctx, (view.w - w) / 2, view.h - 112, w, 36, 0.72);
    ctx.fillStyle = '#ffe9b0'; ctx.fillText(text, view.w / 2, view.h - 89);
  }
  if (state.toast) {
    ctx.font = '600 15px Georgia, serif'; ctx.textAlign = 'center';
    const w = ctx.measureText(state.toast).width + 36;
    panel(ctx, (view.w - w) / 2, view.h - 156, w, 36);
    ctx.fillStyle = '#fff7e0'; ctx.fillText(state.toast, view.w / 2, view.h - 133);
  }
}

function parcelBar(ctx, x, y, w, job, p) {
  if (!job || !p) return;
  ctx.textAlign = 'left'; ctx.font = '12.5px Georgia, serif'; ctx.fillStyle = '#ffe9b0';
  if (job.kind === 'fragile') {
    ctx.fillText(`◇ parcel integrity ${Math.round(p.integrity)}% — no sprinting, stay on roads`, x, y);
    ctx.fillStyle = 'rgba(255,255,255,0.22)'; roundRect(ctx, x, y + 5, w, 7, 3); ctx.fill();
    ctx.fillStyle = p.integrity > 60 ? '#7ed957' : '#e4572e';
    roundRect(ctx, x, y + 5, w * p.integrity / 100, 7, 3); ctx.fill();
  } else if (job.kind === 'timed') {
    const left = Math.max(0, p.limit - p.t);
    ctx.fillText(`◷ bonus clock ${left.toFixed(0)}s left — beat it for +50%`, x, y);
    ctx.fillStyle = 'rgba(255,255,255,0.22)'; roundRect(ctx, x, y + 5, w, 7, 3); ctx.fill();
    ctx.fillStyle = '#ffd95e'; roundRect(ctx, x, y + 5, w * Math.min(1, left / p.limit), 7, 3); ctx.fill();
  } else if (job.kind === 'heavy') {
    ctx.fillText('▲ heavy parcel — slower, but pays extra (Big Satchel fixes this)', x, y);
  } else {
    ctx.fillText('✦ scenic run — every discovered place adds bonus coins', x, y);
  }
}

function drawQuestCard(ctx, state) {
  panel(ctx, 14, 14, 356, state.contract ? 172 : 146);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd95e'; ctx.font = 'bold 19px Georgia, serif';
  ctx.fillText('Ember Vale Courier', 30, 40);
  ctx.fillStyle = '#cfe8c9'; ctx.font = '12.5px Georgia, serif';
  const weather = { clear: '☀ clear', rain: '≋ rain', fog: '≈ fog' }[state.weather.kind];
  ctx.fillText(weather, 268, 40);
  ctx.fillStyle = '#fff7e0'; ctx.font = '600 14.5px Georgia, serif';
  const quest = state.quest;
  if (quest) {
    wrapText(ctx, `${KIND_ICON[quest.kind]} Chapter ${state.questIndex + 1}/8: ${quest.text}`, 30, 64, 324, 19);
    const target = LANDMARKS.find((l) => l.id === quest.to);
    const dist = Math.round(Math.hypot(target.x - state.player.x, target.y - state.player.y) * 12);
    ctx.fillStyle = '#cfe8c9'; ctx.font = '13px Georgia, serif';
    ctx.fillText(`Carrying ${quest.item} · ${dist} m · ${quest.reward} coins`, 30, 104);
    parcelBar(ctx, 30, 122, 300, quest, state.parcel);
  } else {
    ctx.fillText('✦ Festival delivered! Endless contracts await (C).', 30, 66);
    ctx.fillStyle = '#cfe8c9'; ctx.font = '13px Georgia, serif';
    ctx.fillText('Discover all 20 places · gather 60 stars · buy every upgrade.', 30, 90);
  }
  if (state.contract) {
    const c = state.contract;
    const target = LANDMARKS.find((l) => l.id === c.to);
    ctx.fillStyle = '#ffe9b0'; ctx.font = '600 13px Georgia, serif';
    ctx.fillText(`✦ Contract ${KIND_ICON[c.kind]} ${c.item} → ${target.name} · ${c.reward} coins`, 30, 164);
  }
}

function wrapText(ctx, text, x, y, maxW, lineH) {
  const words = text.split(' ');
  let line = '', yy = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxW && line) {
      ctx.fillText(line, x, yy); yy += lineH; line = word;
    } else line = trial;
  }
  if (line) ctx.fillText(line, x, yy);
  return yy;
}

function drawMinimap(ctx, view, state) {
  const size = 168, mx = view.w - size - 14, my = 14;
  panel(ctx, mx - 7, my - 7, size + 14, size + 36);
  const cell = size / WORLD_W;
  for (let y = 0; y < WORLD_H; y += 2) for (let x = 0; x < WORLD_W; x += 2) {
    ctx.fillStyle = MINI_COLORS[state.world.tiles[y][x].type];
    ctx.fillRect(mx + x * cell, my + y * cell, cell * 2 + 0.5, cell * 2 + 0.5);
  }
  if (state.route && state.route.length > 1) {
    ctx.strokeStyle = '#ffdf6b'; ctx.lineWidth = 2.4; ctx.setLineDash([5, 4]);
    ctx.beginPath();
    state.route.forEach((r, i) => {
      const px = mx + r.x * cell, py = my + r.y * cell;
      if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
    });
    ctx.stroke(); ctx.setLineDash([]);
  }
  for (const lm of LANDMARKS) {
    const known = state.discovered.has(lm.id) || state.questTarget === lm.id;
    ctx.fillStyle = state.questTarget === lm.id ? '#ffd95e' : known ? '#ffffff' : 'rgba(255,255,255,0.35)';
    ctx.beginPath(); ctx.arc(mx + lm.x * cell, my + lm.y * cell, state.questTarget === lm.id ? 5 : 3, 0, 6.29); ctx.fill();
  }
  for (const h of HIDDEN_PLACES) {
    if (!state.discovered.has(h.id)) continue;
    ctx.fillStyle = '#b8a9e8';
    ctx.beginPath(); ctx.arc(mx + h.x * cell, my + h.y * cell, 2.6, 0, 6.29); ctx.fill();
  }
  if (state.lostParcel) {
    ctx.fillStyle = '#7ed957'; ctx.font = 'bold 13px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText('!', mx + state.lostParcel.x * cell, my + state.lostParcel.y * cell + 4);
  }
  ctx.fillStyle = '#e4572e'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(mx + state.player.x * cell, my + state.player.y * cell, 5.5, 0, 6.29); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#fff7e0'; ctx.font = '600 12px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText(`Ember Vale · ${state.discovered.size}/20 places · M map`, mx + size / 2, my + size + 22);
}

function drawCompass(ctx, view, state) {
  const cx = view.w / 2;
  panel(ctx, cx - 118, 12, 236, 38);
  ctx.font = 'bold 14px Georgia, serif'; ctx.textAlign = 'center';
  ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'].forEach((d, i) => {
    ctx.fillStyle = d === 'N' ? '#ffd95e' : '#d8e6d0';
    ctx.fillText(d, cx - 95 + i * 27, 37);
  });
  const dest = state.contract || state.quest;
  if (dest) {
    const target = LANDMARKS.find((l) => l.id === dest.to);
    const ang = Math.atan2(target.y - state.player.y, target.x - state.player.x);
    const x = cx + Math.cos(ang) * 95;
    ctx.fillStyle = '#ffd95e';
    ctx.beginPath(); ctx.moveTo(x, 16); ctx.lineTo(x - 6, 26); ctx.lineTo(x + 6, 26); ctx.closePath(); ctx.fill();
  }
}

function drawStatusBar(ctx, view, state) {
  panel(ctx, 14, view.h - 64, 400, 50);
  ctx.textAlign = 'left'; ctx.font = '600 14.5px Georgia, serif'; ctx.fillStyle = '#fff7e0';
  ctx.fillText(`● ${state.coins}`, 28, view.h - 38);
  ctx.fillText(`★ ${state.starsCollected}/60`, 112, view.h - 38);
  ctx.fillText(state.player.inCart ? ' pony cart' : ' on foot', 216, view.h - 38);
  ctx.fillText(`♥ ${state.reputation}`, 336, view.h - 38);
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  roundRect(ctx, 28, view.h - 30, 170, 8, 4); ctx.fill();
  ctx.fillStyle = '#7ed957';
  roundRect(ctx, 28, view.h - 30, 170 * Math.max(0, Math.min(1, state.stamina)), 8, 4); ctx.fill();
  ctx.fillStyle = '#d8e6d0'; ctx.font = '11.5px Georgia, serif';
  ctx.fillText('stamina', 206, view.h - 22);
  panel(ctx, view.w - 486, view.h - 64, 472, 50);
  ctx.fillStyle = '#fff7e0'; ctx.font = '13px Georgia, serif';
  ctx.fillText('WASD walk · Shift sprint · E cart/deliver · F talk · click to walk', view.w - 468, view.h - 40);
  ctx.fillText('B shop · C contracts · J journal · V achievements · M map · N sound', view.w - 468, view.h - 21);
}

function drawBanner(ctx, view, state) {
  const b = state.banner;
  const alpha = Math.min(1, b.t / 0.4, Math.max(0, (b.life - b.t) / 0.6));
  ctx.save(); ctx.globalAlpha = alpha;
  ctx.font = 'bold 27px Georgia, serif';
  const w = Math.max(520, ctx.measureText(b.title).width + 70);
  panel(ctx, view.w / 2 - w / 2, 84, w, 92, 0.72);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd95e';
  ctx.fillText(b.title, view.w / 2, 124);
  ctx.fillStyle = '#fff7e0'; ctx.font = '16px Georgia, serif';
  ctx.fillText(b.sub, view.w / 2, 152);
  ctx.restore();
}

// ---- Overlays: shop, contract board, journal, festival finale ---------------
export function drawOverlay(ctx, view, state, rank) {
  ctx.fillStyle = 'rgba(18,20,32,0.55)'; ctx.fillRect(0, 0, view.w, view.h);
  const w = 620, h = state.overlay === 'finale' ? 430 : 470;
  const x = view.w / 2 - w / 2, y = view.h / 2 - h / 2;
  panel(ctx, x, y, w, h, 0.92);
  ctx.textAlign = 'center';
  if (state.overlay === 'shop') {
    ctx.fillStyle = '#ffd95e'; ctx.font = 'bold 30px Georgia, serif';
    ctx.fillText('✦ Courier Supply Shop', view.w / 2, y + 48);
    ctx.fillStyle = '#fff7e0'; ctx.font = '15px Georgia, serif';
    ctx.fillText(`You have ● ${state.coins} — press 1–6 to buy, Esc to leave`, view.w / 2, y + 76);
    UPGRADES.forEach((up, i) => {
      const owned = state.upgrades[up.id];
      const yy = y + 112 + i * 56;
      ctx.fillStyle = owned ? 'rgba(126,217,87,0.16)' : 'rgba(255,255,255,0.07)';
      roundRect(ctx, x + 36, yy - 26, w - 72, 48, 10); ctx.fill();
      ctx.textAlign = 'left'; ctx.font = 'bold 16px Georgia, serif';
      ctx.fillStyle = owned ? '#7ed957' : '#fff7e0';
      ctx.fillText(`${i + 1}. ${up.name} ${owned ? '✓ owned' : `· ${up.cost} coins`}`, x + 56, yy - 4);
      ctx.font = '13px Georgia, serif'; ctx.fillStyle = '#d8e6d0';
      ctx.fillText(up.desc, x + 56, yy + 15);
      ctx.textAlign = 'center';
    });
  } else if (state.overlay === 'contracts') {
    ctx.fillStyle = '#ffd95e'; ctx.font = 'bold 30px Georgia, serif';
    ctx.fillText('✦ Contract Board', view.w / 2, y + 48);
    ctx.fillStyle = '#fff7e0'; ctx.font = '15px Georgia, serif';
    ctx.fillText(state.contract ? 'Finish your current contract first — or pick a new one to replace it'
      : 'Choose your risk, choose your reward — press 1–3, Esc to leave', view.w / 2, y + 76);
    state.contractBoard.forEach((c, i) => {
      const target = LANDMARKS.find((l) => l.id === c.to);
      const yy = y + 122 + i * 104;
      ctx.fillStyle = 'rgba(255,255,255,0.07)';
      roundRect(ctx, x + 36, yy - 34, w - 72, 92, 12); ctx.fill();
      ctx.textAlign = 'left'; ctx.font = 'bold 17px Georgia, serif'; ctx.fillStyle = '#fff7e0';
      ctx.fillText(`${i + 1}. ${CONTRACT_KINDS[c.kind].label} — ${c.item}`, x + 56, yy - 6);
      ctx.font = '14px Georgia, serif'; ctx.fillStyle = '#d8e6d0';
      ctx.fillText(`Deliver to ${target.name} · ${CONTRACT_KINDS[c.kind].desc}`, x + 56, yy + 20);
      ctx.fillStyle = '#ffd95e'; ctx.font = 'bold 16px Georgia, serif';
      ctx.fillText(`Reward ${c.reward} coins`, x + 56, yy + 44);
      ctx.textAlign = 'center';
    });
  } else if (state.overlay === 'journal') {
    ctx.fillStyle = '#ffd95e'; ctx.font = 'bold 30px Georgia, serif';
    ctx.fillText('✦ Courier Journal', view.w / 2, y + 48);
    ctx.fillStyle = '#fff7e0'; ctx.font = '17px Georgia, serif';
    const lines = [
      `Rank: ${rank.title} (${rank.points} points) · achievements ${state.achievements.size}/12 (V) · ${PET.name} the fox at your heels`,
      `Chapter ${Math.min(8, state.questIndex + 1)}/8 · deliveries ${state.deliveries} · reputation ${state.reputation}`,
      `Ratings:  S ×${state.ratings.S}   A ×${state.ratings.A}   B ×${state.ratings.B}   C ×${state.ratings.C}`,
      `Coins ${state.coins} · stars ${state.starsCollected}/60 · places discovered ${state.discovered.size}/20`,
      `Upgrades: ${UPGRADES.filter((u) => state.upgrades[u.id]).map((u) => u.name).join(', ') || 'none yet — visit the shop (B)'}`,
      '',
      'Hidden places found:',
      ...HIDDEN_PLACES.filter((p) => state.discovered.has(p.id)).map((p) => `✦ ${p.name}`),
      ...(state.discovered.size < 20 ? [`…and ${20 - state.discovered.size} places still wait beyond the roads`] : ['Every corner of the vale is known to you.']),
      '',
      'Esc to close · progress saves automatically',
    ];
    lines.forEach((line, i) => ctx.fillText(line, view.w / 2, y + 92 + i * 27));
  } else if (state.overlay === 'achievements') {
    ctx.fillStyle = '#ffd95e'; ctx.font = 'bold 30px Georgia, serif';
    ctx.fillText(`🏆 Courier Achievements — ${state.achievements.size}/12`, view.w / 2, y + 46);
    ctx.fillStyle = '#fff7e0'; ctx.font = '14.5px Georgia, serif';
    ctx.fillText(`${PET.name} the fox believes in you · press V, Esc or click ✕ to close`, view.w / 2, y + 72);
    ctx.font = 'bold 20px Georgia, serif'; ctx.fillStyle = '#ffb3a0';
    ctx.fillText('✕', x + w - 30, y + 42);
    ACHIEVEMENTS.forEach((a, i) => {
      const col = i % 2, row = Math.floor(i / 2);
      const cx = x + 30 + col * ((w - 60) / 2), cy = y + 90 + row * 58;
      const cw = (w - 60) / 2 - 10;
      const done = state.achievements.has(a.id);
      const [cur, target] = achievementProgress(a.id, state);
      ctx.fillStyle = done ? 'rgba(255,217,94,0.20)' : 'rgba(255,255,255,0.06)';
      roundRect(ctx, cx, cy, cw, 50, 10); ctx.fill();
      if (done) { ctx.strokeStyle = 'rgba(255,217,94,0.75)'; ctx.lineWidth = 1.6; ctx.stroke(); }
      ctx.textAlign = 'left';
      ctx.font = '24px Georgia, serif'; ctx.fillStyle = done ? '#ffd95e' : 'rgba(216,230,208,0.55)';
      ctx.fillText(a.icon, cx + 14, cy + 35);
      ctx.font = 'bold 15.5px Georgia, serif';
      ctx.fillStyle = done ? '#fff7e0' : 'rgba(255,247,224,0.72)';
      ctx.fillText(a.name, cx + 50, cy + 23);
      ctx.font = '12.5px Georgia, serif'; ctx.fillStyle = '#d8e6d0';
      ctx.fillText(a.desc, cx + 50, cy + 41);
      ctx.textAlign = 'right'; ctx.font = 'bold 14px Georgia, serif';
      ctx.fillStyle = done ? '#7ed957' : '#ffe9b0';
      ctx.fillText(done ? '✓' : `${cur}/${target}`, cx + cw - 12, cy + 23);
      ctx.textAlign = 'center';
    });
    ctx.fillStyle = '#d8e6d0'; ctx.font = '13.5px Georgia, serif';
    ctx.fillText('Every badge is earned in real play — deliveries, discovery, kindness.', view.w / 2, y + h - 18);
  } else if (state.overlay === 'finale') {
    ctx.fillStyle = '#ffd95e'; ctx.font = 'bold 38px Georgia, serif';
    ctx.fillText('✦ The Ember Festival Begins!', view.w / 2, y + 62);
    ctx.fillStyle = '#fff7e0'; ctx.font = '18px Georgia, serif';
    const lines = [
      'The banner flies over Ember Post Office. The whole vale cheers.',
      '',
      `Final grade:  ${state.finaleGrade}`,
      `Rank: ${rank.title} · deliveries ${state.deliveries} · reputation ${state.reputation}`,
      `Ratings S ×${state.ratings.S} · A ×${state.ratings.A} · B ×${state.ratings.B} · C ×${state.ratings.C}`,
      `Coins ${state.coins} · stars ${state.starsCollected}/60 · places ${state.discovered.size}/20`,
      '',
      'The road goes on: endless contracts (C), hidden places,',
      'and every upgrade in the shop (B) still await.',
      '',
      'Press Enter to keep roaming',
    ];
    lines.forEach((line, i) => ctx.fillText(line, view.w / 2, y + 112 + i * 30));
  }
}

export function drawTitle(ctx, view, state) {
  const grad = ctx.createLinearGradient(0, 0, 0, view.h);
  grad.addColorStop(0, 'rgba(24,26,52,0.62)');
  grad.addColorStop(0.55, 'rgba(24,30,44,0.28)');
  grad.addColorStop(1, 'rgba(24,30,44,0.55)');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, view.w, view.h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd95e'; ctx.font = 'bold 72px Georgia, serif';
  ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 18;
  ctx.fillText('Ember Vale Courier', view.w / 2, view.h * 0.24);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#fff7e0'; ctx.font = 'italic 23px Georgia, serif';
  ctx.fillText('An open-world postal RPG — brave the weather, upgrade your cart,', view.w / 2, view.h * 0.24 + 42);
  ctx.fillText('and deliver the secrets of a living valley.', view.w / 2, view.h * 0.24 + 72);
  ctx.font = '600 16.5px Georgia, serif'; ctx.fillStyle = '#ffe9b0';
  const specs = [
    '✦ 8 landmarks + 12 hidden places to discover',
    '✦ 8-chapter story + endless contract board (timed · fragile · heavy · scenic)',
    '✦ coin shop with 6 upgrades · S/A/B/C delivery ratings · courier ranks',
    '♥ Miso the fox companion · 12 achievements (V) · festival lanterns & fireworks',
    '≋ dynamic weather & day/night · pony cart · A* routes · parchment map with fog',
  ];
  specs.forEach((s, i) => ctx.fillText(s, view.w / 2, view.h * 0.405 + i * 29));
  const pulse = 1 + Math.sin(state.time * 3) * 0.03;
  ctx.save(); ctx.translate(view.w / 2, view.h * 0.68); ctx.scale(pulse, pulse);
  ctx.fillStyle = '#e4572e'; roundRect(ctx, -190, -32, 380, 64, 32); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 24px Georgia, serif';
  ctx.fillText('Press Enter or click to start', 0, 8);
  ctx.restore();
  ctx.font = '15px Georgia, serif'; ctx.fillStyle = '#d8e6d0';
  ctx.fillText('WASD walk · E cart & deliver · B shop · C contracts · J journal · V achievements · M map · F talk', view.w / 2, view.h * 0.68 + 72);
}
