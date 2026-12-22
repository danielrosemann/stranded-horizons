import { mulberry32 } from '../core/rng.js';

// Procedural city arena, inspired by the GTA-style city demos: buildings
// are primitives generated from a seed, streets stay open as kiting routes.
// Deterministic per (seed, world size) so the robot player can verify that
// no layout softlocks a wave. Center spawn plaza is always clear.
export function generateCityArena(world, seed = 1) {
  const rng = mulberry32(seed >>> 0);
  const buildings = [];
  const blockW = 190;
  const blockH = 150;
  const street = 110;
  const margin = 70;
  const cx = world.width / 2;
  const cy = world.height / 2;
  for (let gx = margin; gx + blockW < world.width - margin + 1; gx += blockW + street) {
    for (let gy = margin; gy + blockH < world.height - margin + 1; gy += blockH + street) {
      const jitterX = (rng() - 0.5) * 30;
      const jitterY = (rng() - 0.5) * 24;
      const w = blockW * (0.72 + rng() * 0.28);
      const h = blockH * (0.72 + rng() * 0.28);
      const x = gx + jitterX;
      const y = gy + jitterY;
      // Keep the spawn plaza and a cross of streets through the center open.
      if (Math.abs(x + w / 2 - cx) < 190 && Math.abs(y + h / 2 - cy) < 170) continue;
      if (rng() < 0.18) continue; // empty lots break up the grid
      buildings.push({
        x, y, w, h,
        height: 26 + Math.floor(rng() * 54),
        hue: 222 + Math.floor(rng() * 28),
        litRatio: 0.25 + rng() * 0.5,
        windowSeed: Math.floor(rng() * 0xffffffff)
      });
    }
  }
  return { seed, buildings };
}

export function pointInBuilding(arena, x, y, pad = 0) {
  if (!arena) return null;
  for (const b of arena.buildings) {
    if (x > b.x - pad && x < b.x + b.w + pad && y > b.y - pad && y < b.y + b.h + pad) return b;
  }
  return null;
}

// Push a circle out of every building it overlaps (slide along walls).
export function resolveCircleVsBuildings(arena, pos, radius) {
  if (!arena) return;
  for (const b of arena.buildings) {
    const nearestX = Math.max(b.x, Math.min(pos.x, b.x + b.w));
    const nearestY = Math.max(b.y, Math.min(pos.y, b.y + b.h));
    const dx = pos.x - nearestX;
    const dy = pos.y - nearestY;
    const distSq = dx * dx + dy * dy;
    if (distSq >= radius * radius) continue;
    if (distSq > 0.0001) {
      const dist = Math.sqrt(distSq);
      pos.x = nearestX + (dx / dist) * radius;
      pos.y = nearestY + (dy / dist) * radius;
    } else {
      // Center inside the building: exit through the nearest face.
      const left = pos.x - b.x;
      const right = b.x + b.w - pos.x;
      const top = pos.y - b.y;
      const bottom = b.y + b.h - pos.y;
      const min = Math.min(left, right, top, bottom);
      if (min === left) pos.x = b.x - radius;
      else if (min === right) pos.x = b.x + b.w + radius;
      else if (min === top) pos.y = b.y - radius;
      else pos.y = b.y + b.h + radius;
    }
  }
}

// Sampled line of sight between two points (buildings block).
export function hasLineOfSight(arena, x1, y1, x2, y2) {
  if (!arena || !arena.buildings.length) return true;
  const dist = Math.hypot(x2 - x1, y2 - y1);
  const steps = Math.max(1, Math.ceil(dist / 24));
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    if (pointInBuilding(arena, x1 + (x2 - x1) * t, y1 + (y2 - y1) * t)) return false;
  }
  return true;
}
