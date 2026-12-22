import { buildingSprite } from './SpriteFactory.js';

// Draws the procedural city arena: dark blocks, extruded south face for
// height, lit windows (the SF demo's lighting panels, 2D edition).
// project(x, y) maps world to screen so both renderers share this.
export function drawCity(ctx, arena, project) {
  if (!arena) return;
  for (const b of arena.buildings) {
    const tl = project(b.x, b.y);
    const br = project(b.x + b.w, b.y + b.h);
    const lift = b.height * 0.45;
    const sprite = buildingSprite(b);
    ctx.drawImage(sprite, tl.x, tl.y - lift, br.x - tl.x, (br.y - tl.y) + lift);
  }
}
