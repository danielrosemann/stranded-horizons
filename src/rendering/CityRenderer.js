import { mulberry32 } from '../core/rng.js';

// Draws the procedural city arena: dark blocks, extruded south face for
// height, lit windows (the SF demo's lighting panels, 2D edition).
// project(x, y) maps world to screen so both renderers share this.
export function drawCity(ctx, arena, project) {
  if (!arena) return;
  for (const b of arena.buildings) {
    const tl = project(b.x, b.y);
    const br = project(b.x + b.w, b.y + b.h);
    const w = br.x - tl.x;
    const h = br.y - tl.y;
    const lift = b.height * 0.45;
    // South face (extrusion) then roof.
    ctx.fillStyle = `hsl(${b.hue} 32% 13%)`;
    ctx.fillRect(tl.x, br.y - lift, w, lift);
    ctx.fillStyle = `hsl(${b.hue} 30% 20%)`;
    ctx.fillRect(tl.x, tl.y - lift, w, h);
    ctx.strokeStyle = `hsl(${b.hue} 45% 34%)`;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(tl.x, tl.y - lift, w, h);
    // Lit windows on the south face, deterministic per building.
    const rng = mulberry32(b.windowSeed);
    const cols = Math.max(2, Math.floor(w / 26));
    const rows = Math.max(1, Math.floor(lift / 16));
    for (let c = 0; c < cols; c++) {
      for (let r = 0; r < rows; r++) {
        if (rng() > b.litRatio) continue;
        ctx.fillStyle = rng() < 0.18 ? 'rgba(140,200,255,0.85)' : 'rgba(255,209,102,0.85)';
        ctx.fillRect(tl.x + 8 + c * 26, br.y - lift + 5 + r * 16, 7, 9);
      }
    }
  }
}
