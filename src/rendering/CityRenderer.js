import { buildingSprite, hanauGroundTexture, busSprite, stopSignSprite } from './SpriteFactory.js';
import { HSB_LINES } from '../data/hsb-lines.js';
import { queryByKind } from '../core/EntityStore.js';

// Draws the procedural city arena: dark blocks, extruded south face for
// height, lit windows (the SF demo's lighting panels, 2D edition).
// project(x, y) maps world to screen so both renderers share this.
export function drawCity(ctx, arena, project, world) {
  if (!arena) return;
  if (arena.map && world) {
    const tl = project(0, 0);
    const br = project(world.width, world.height);
    ctx.drawImage(hanauGroundTexture(arena.map), tl.x, tl.y, br.x - tl.x, br.y - tl.y);
  }
  for (const b of arena.buildings) {
    const tl = project(b.x, b.y);
    const br = project(b.x + b.w, b.y + b.h);
    const lift = b.height * 0.45;
    const sprite = buildingSprite(b);
    ctx.drawImage(sprite, tl.x, tl.y - lift, br.x - tl.x, (br.y - tl.y) + lift);
  }
}

// HSB stop signs (green H) and buses, shared by 2D/2.5D.
export function drawBuses(ctx, state, project) {
  if (!state.arena || !state.arena.map) return;
  const sign = stopSignSprite();
  const seen = new Set();
  for (const line of HSB_LINES) {
    for (const stop of line.stops) {
      const key = stop.name + stop.at.join(',');
      if (seen.has(key)) continue;
      seen.add(key);
      const s = project(stop.at[0] * state.world.width / 1600, stop.at[1] * state.world.height / 1000);
      ctx.drawImage(sign, s.x - 14, s.y - 52);
    }
  }
  for (const bus of queryByKind(state.store, 'bus')) {
    const s = project(bus.position.x, bus.position.y);
    const img = busSprite(bus.data.ref);
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(bus.data.heading || 0);
    ctx.drawImage(img, -48, -24);
    ctx.restore();
    if (bus.data.dwellUntilMs > state.timeMs && bus.data.currentStop) {
      ctx.fillStyle = 'rgba(0,0,0,0.65)';
      const label = `${bus.data.ref} · ${bus.data.currentStop}`;
      ctx.font = '12px sans-serif';
      const w = ctx.measureText(label).width + 12;
      ctx.beginPath(); ctx.roundRect(s.x - w / 2, s.y - 58, w, 20, 5); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'center';
      ctx.fillText(label, s.x, s.y - 44);
    }
  }
}
