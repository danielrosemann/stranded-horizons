import { queryByKind } from '../core/EntityStore.js';

// Night lighting, 2D edition of the city demos' lighting panels:
// a dark blue overlay with radial light pools around the player,
// projectiles and lit building windows. Drawn additively after the scene.
// project(x, y) maps world to screen so both renderers share this.
export function drawNightLighting(ctx, state, project, width, height) {
  if (state.night === false) return;
  ctx.save();
  ctx.fillStyle = 'rgba(6, 8, 24, 0.34)';
  ctx.fillRect(0, 0, width, height);
  ctx.globalCompositeOperation = 'lighter';
  const pool = (x, y, r, color) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  };
  // Window glow spilling onto the street in front of each block.
  if (state.arena) {
    for (const b of state.arena.buildings) {
      const s = project(b.x + b.w / 2, b.y + b.h + 26);
      pool(s.x, s.y, 90 + b.w * 0.35, `rgba(255,190,90,${0.05 + b.litRatio * 0.07})`);
    }
  }
  // Player light, brighter while dashing.
  const p = state.player;
  const ps = project(p.position.x, p.position.y);
  const dashing = state.timeMs < p.dashUntilMs;
  pool(ps.x, ps.y, dashing ? 260 : 190, 'rgba(120,180,255,0.20)');
  // Projectiles as moving light sources (muzzle-flash feel).
  for (const pr of queryByKind(state.store, 'projectile')) {
    const s = project(pr.position.x, pr.position.y);
    pool(s.x, s.y, pr.data.faction === 'enemy' ? 46 : 58,
      pr.data.faction === 'enemy' ? 'rgba(255,90,90,0.22)' : 'rgba(255,220,140,0.24)');
  }
  // Pickups glow so they stay readable at night.
  for (const pk of queryByKind(state.store, 'pickup')) {
    const s = project(pk.position.x, pk.position.y);
    pool(s.x, s.y, 44, 'rgba(140,255,190,0.14)');
  }
  ctx.restore();
}
