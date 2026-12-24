// Heads-up display: quest card, minimap with route, compass, purse, stamina and banners.
import { LANDMARKS, WORLD_H, WORLD_W } from './config.js';
import { roundRect } from './render.js';
import { T } from './world.js';

const MINI_COLORS = {
  [T.DEEP]: '#1d6f9f', [T.WATER]: '#3aa7c9', [T.SAND]: '#eed9a4', [T.GRASS]: '#79c25f',
  [T.MEADOW]: '#93d16e', [T.FOREST]: '#4c8a45', [T.ROCK]: '#9a938c', [T.SNOW]: '#ffffff',
  [T.ROAD]: '#e6c88f', [T.BRIDGE]: '#a9744f',
};

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(34,32,28,0.78)';
  roundRect(ctx, x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,226,160,0.55)'; ctx.lineWidth = 1.6; ctx.stroke();
}

export function drawHud(ctx, view, state) {
  drawQuestCard(ctx, state);
  drawMinimap(ctx, view, state);
  drawCompass(ctx, view, state);
  drawStatusBar(ctx, view, state);
  if (state.banner) drawBanner(ctx, view, state);
  if (state.toast) {
    ctx.font = '600 16px Georgia, serif'; ctx.textAlign = 'center';
    const w = ctx.measureText(state.toast).width + 36;
    panel(ctx, (view.w - w) / 2, view.h - 118, w, 38);
    ctx.fillStyle = '#fff7e0'; ctx.fillText(state.toast, view.w / 2, view.h - 94);
  }
}

function drawQuestCard(ctx, state) {
  panel(ctx, 16, 16, 372, 118);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd95e'; ctx.font = 'bold 21px Georgia, serif';
  ctx.fillText('Ember Vale Courier', 34, 46);
  ctx.fillStyle = '#fff7e0'; ctx.font = '600 15.5px Georgia, serif';
  const quest = state.quest;
  if (quest) {
    wrapText(ctx, `Quest ${state.questIndex + 1}/8: ${quest.text}`, 34, 72, 338, 20);
    const target = LANDMARKS.find((l) => l.id === quest.to);
    const dist = Math.round(Math.hypot(target.x - state.player.x, target.y - state.player.y) * 12);
    ctx.fillStyle = '#cfe8c9'; ctx.font = '14px Georgia, serif';
    ctx.fillText(`Carrying ${quest.item} · ${dist} m · reward ${quest.reward} coins`, 34, 118);
  } else {
    ctx.fillText('All parcels delivered. The festival can begin!', 34, 76);
    ctx.fillStyle = '#cfe8c9'; ctx.font = '14px Georgia, serif';
    ctx.fillText('Free roam: gather stars, visit every landmark.', 34, 102);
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
}

function drawMinimap(ctx, view, state) {
  const size = 196, mx = view.w - size - 16, my = 16;
  panel(ctx, mx - 8, my - 8, size + 16, size + 42);
  const cell = size / WORLD_W;
  for (let y = 0; y < WORLD_H; y += 2) for (let x = 0; x < WORLD_W; x += 2) {
    ctx.fillStyle = MINI_COLORS[state.world.tiles[y][x].type];
    ctx.fillRect(mx + x * cell, my + y * cell, cell * 2 + 0.5, cell * 2 + 0.5);
  }
  if (state.route && state.route.length > 1) {
    ctx.strokeStyle = '#ffdf6b'; ctx.lineWidth = 2.6; ctx.setLineDash([5, 4]);
    ctx.beginPath();
    state.route.forEach((r, i) => {
      const px = mx + r.x * cell, py = my + r.y * cell;
      if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
    });
    ctx.stroke(); ctx.setLineDash([]);
  }
  for (const lm of LANDMARKS) {
    ctx.fillStyle = state.questTarget === lm.id ? '#ffd95e' : '#ffffff';
    ctx.beginPath(); ctx.arc(mx + lm.x * cell, my + lm.y * cell, state.questTarget === lm.id ? 5 : 3, 0, 6.29); ctx.fill();
  }
  ctx.fillStyle = '#e4572e'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(mx + state.player.x * cell, my + state.player.y * cell, 5.5, 0, 6.29); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#fff7e0'; ctx.font = '600 12.5px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText('Ember Vale · M = big map', mx + size / 2, my + size + 24);
}

function drawCompass(ctx, view, state) {
  const cx = view.w / 2, cy = 42;
  panel(ctx, cx - 130, 14, 260, 44);
  ctx.font = 'bold 15px Georgia, serif'; ctx.textAlign = 'center';
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  dirs.forEach((d, i) => {
    const x = cx - 105 + i * 30;
    ctx.fillStyle = d === 'N' ? '#ffd95e' : '#d8e6d0';
    ctx.fillText(d, x, cy);
  });
  if (state.quest) {
    const target = LANDMARKS.find((l) => l.id === state.quest.to);
    const ang = Math.atan2(target.y - state.player.y, target.x - state.player.x);
    const x = cx + Math.cos(ang) * 105;
    ctx.fillStyle = '#ffd95e';
    ctx.beginPath(); ctx.moveTo(x, 20); ctx.lineTo(x - 6, 30); ctx.lineTo(x + 6, 30); ctx.closePath(); ctx.fill();
  }
}

function drawStatusBar(ctx, view, state) {
  panel(ctx, 16, view.h - 76, 430, 60);
  ctx.textAlign = 'left'; ctx.font = '600 15px Georgia, serif'; ctx.fillStyle = '#fff7e0';
  ctx.fillText(`Coins ${state.coins}`, 34, view.h - 46);
  ctx.fillText(`Stars ${state.starsCollected}/60`, 140, view.h - 46);
  ctx.fillText(state.player.inCart ? 'By pony cart' : 'On foot', 268, view.h - 46);
  // Stamina bar.
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  roundRect(ctx, 34, view.h - 36, 180, 10, 5); ctx.fill();
  ctx.fillStyle = '#7ed957';
  roundRect(ctx, 34, view.h - 36, 180 * Math.max(0, Math.min(1, state.stamina)), 10, 5); ctx.fill();
  ctx.fillStyle = '#d8e6d0'; ctx.font = '12.5px Georgia, serif';
  ctx.fillText('stamina', 224, view.h - 27);
  panel(ctx, view.w - 452, view.h - 76, 436, 60);
  ctx.fillStyle = '#fff7e0'; ctx.font = '13.5px Georgia, serif';
  ctx.fillText('WASD / arrows walk · Shift sprint · E cart & deliver', view.w - 432, view.h - 46);
  ctx.fillText('Click ground to walk there · M map · Space hop · F talk', view.w - 432, view.h - 26);
}

function drawBanner(ctx, view, state) {
  const b = state.banner;
  const alpha = Math.min(1, b.t / 0.4, Math.max(0, (b.life - b.t) / 0.6));
  ctx.save(); ctx.globalAlpha = alpha;
  panel(ctx, view.w / 2 - 320, 92, 640, 104);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd95e'; ctx.font = 'bold 30px Georgia, serif';
  ctx.fillText(b.title, view.w / 2, 136);
  ctx.fillStyle = '#fff7e0'; ctx.font = '17px Georgia, serif';
  ctx.fillText(b.sub, view.w / 2, 168);
  ctx.restore();
}

export function drawTitle(ctx, view, state) {
  ctx.fillStyle = 'rgba(24,30,44,0.45)'; ctx.fillRect(0, 0, view.w, view.h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd95e'; ctx.font = 'bold 64px Georgia, serif';
  ctx.fillText('Ember Vale Courier', view.w / 2, view.h * 0.3);
  ctx.fillStyle = '#fff7e0'; ctx.font = '21px Georgia, serif';
  ctx.fillText('Cross a living valley on foot or by pony cart.', view.w / 2, view.h * 0.3 + 44);
  ctx.fillText('Follow the dotted route, deliver eight parcels, gather fallen stars.', view.w / 2, view.h * 0.3 + 74);
  const pulse = 1 + Math.sin(state.time * 3) * 0.03;
  ctx.save(); ctx.translate(view.w / 2, view.h * 0.62); ctx.scale(pulse, pulse);
  ctx.fillStyle = '#e4572e'; roundRect(ctx, -170, -32, 340, 64, 32); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 24px Georgia, serif';
  ctx.fillText('Press Enter or click to start', 0, 8);
  ctx.restore();
  ctx.font = '15px Georgia, serif'; ctx.fillStyle = '#d8e6d0';
  ctx.fillText('WASD walk · E cart & deliver · M map · F talk · Shift sprint', view.w / 2, view.h * 0.62 + 76);
}
