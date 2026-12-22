import { mulberry32 } from '../core/rng.js';

// Runtime procedural sprites: the Blender pipeline's fallback that works
// everywhere with zero asset files. Draws shaded building facades, cars
// and citizens onto offscreen canvases once, renderers blit them.
const cache = new Map();

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

export function buildingSprite(building) {
  const key = `b:${building.windowSeed}`;
  if (cache.has(key)) return cache.get(key);
  const w = Math.max(40, Math.round(building.w));
  const h = Math.max(40, Math.round(building.h + building.height * 0.45));
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  const lift = building.height * 0.45;
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, `hsl(${building.hue} 30% 24%)`);
  grad.addColorStop(1, `hsl(${building.hue} 34% 12%)`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h - lift);
  ctx.fillStyle = `hsl(${building.hue} 32% 10%)`;
  ctx.fillRect(0, h - lift, w, lift);
  ctx.strokeStyle = `hsl(${building.hue} 48% 38%)`;
  ctx.strokeRect(0.5, 0.5, w - 1, h - lift - 1);
  // Roof details: AC units and a water tank, seeded.
  const rng = mulberry32(building.windowSeed);
  ctx.fillStyle = `hsl(${building.hue} 22% 30%)`;
  for (let i = 0; i < 3; i++) ctx.fillRect(8 + rng() * (w - 40), 8 + rng() * Math.max(8, h - lift - 40), 18, 12);
  // Lit windows on the facade.
  const cols = Math.max(2, Math.floor(w / 26));
  const rows = Math.max(1, Math.floor(lift / 16));
  for (let col = 0; col < cols; col++) {
    for (let row = 0; row < rows; row++) {
      if (rng() > building.litRatio) continue;
      ctx.fillStyle = rng() < 0.18 ? 'rgba(140,200,255,0.9)' : 'rgba(255,209,102,0.9)';
      ctx.fillRect(8 + col * 26, h - lift + 5 + row * 16, 7, 9);
    }
  }
  cache.set(key, c);
  return c;
}

export function carSprite(hue, horizontal) {
  const key = `car:${hue}:${horizontal ? 'h' : 'v'}`;
  if (cache.has(key)) return cache.get(key);
  const c = makeCanvas(horizontal ? 76 : 42, horizontal ? 42 : 76);
  const ctx = c.getContext('2d');
  ctx.save();
  if (!horizontal) { ctx.translate(21, 38); ctx.rotate(Math.PI / 2); ctx.translate(-38, -21); }
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(38, 24, 34, 14, 0, 0, Math.PI * 2); ctx.fill();
  const grad = ctx.createLinearGradient(0, 4, 0, 38);
  grad.addColorStop(0, `hsl(${hue} 60% 52%)`);
  grad.addColorStop(1, `hsl(${hue} 60% 32%)`);
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.roundRect(4, 6, 68, 30, 9); ctx.fill();
  ctx.fillStyle = 'rgba(170,215,255,0.9)';
  ctx.beginPath(); ctx.roundRect(22, 11, 30, 20, 5); ctx.fill();
  ctx.fillStyle = '#ffe9a3';
  ctx.fillRect(69, 10, 4, 6); ctx.fillRect(69, 26, 4, 6);
  ctx.fillStyle = '#ff5a5a';
  ctx.fillRect(3, 10, 4, 6); ctx.fillRect(3, 26, 4, 6);
  ctx.restore();
  cache.set(key, c);
  return c;
}

export function citizenSprite(hue) {
  const key = `ped:${hue}`;
  if (cache.has(key)) return cache.get(key);
  const c = makeCanvas(32, 40);
  const ctx = c.getContext('2d');
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(16, 36, 11, 4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = `hsl(${hue} 60% 48%)`;
  ctx.beginPath(); ctx.roundRect(7, 14, 18, 20, 6); ctx.fill();
  ctx.fillStyle = '#f1c27d';
  ctx.beginPath(); ctx.arc(16, 10, 7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = `hsl(${hue} 45% 30%)`;
  ctx.beginPath(); ctx.arc(16, 7, 7, Math.PI, Math.PI * 2); ctx.fill();
  cache.set(key, c);
  return c;
}

// Hanau ground texture: terrain, Main river, parks and the real street
// network painted once onto a canvas, scaled to the arena.
let hanauGround = null;
export function hanauGroundTexture(map) {
  if (hanauGround) return hanauGround;
  const c = makeCanvas(map.width, map.height);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#171b33';
  ctx.fillRect(0, 0, map.width, map.height);
  const poly = (pts, fill) => {
    if (pts.length < 3) return;
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (const [x, y] of pts.slice(1)) ctx.lineTo(x, y);
    ctx.closePath(); ctx.fill();
  };
  for (const g of map.green) poly(g, '#17351f');
  for (const w of map.water) poly(w, '#123a5e');
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const road of map.roads) {
    ctx.strokeStyle = '#2c3152';
    ctx.lineWidth = road.w + 3;
    ctx.beginPath();
    ctx.moveTo(road.pts[0][0], road.pts[0][1]);
    for (const [x, y] of road.pts.slice(1)) ctx.lineTo(x, y);
    ctx.stroke();
  }
  for (const road of map.roads) {
    ctx.strokeStyle = '#454b73';
    ctx.lineWidth = road.w;
    ctx.beginPath();
    ctx.moveTo(road.pts[0][0], road.pts[0][1]);
    for (const [x, y] of road.pts.slice(1)) ctx.lineTo(x, y);
    ctx.stroke();
    if (road.w >= 10) {
      ctx.strokeStyle = 'rgba(255,220,130,0.5)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([10, 12]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }
  hanauGround = c;
  return c;
}
