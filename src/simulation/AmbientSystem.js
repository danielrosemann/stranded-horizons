import { makeEntity, spawnEntity, queryByKind, removeEntity } from '../core/EntityStore.js';
import { resolveCircleVsBuildings } from './CityArena.js';

// Ambient city life, GTA.js style: pedestrians wander the streets and
// flee from gunfire/enemies, cars drive straight lines across the arena.
// Pure atmosphere - they never damage the player and do not count
// toward wave targets.
const MAX_PEDS = 14;
const MAX_CARS = 5;

export function updateAmbient(state, dt, ctx) {
  const peds = queryByKind(state.store, 'pedestrian');
  const cars = queryByKind(state.store, 'car');
  if (peds.length < MAX_PEDS && ctx.rng() < dt * 0.8) spawnPedestrian(state, ctx);
  if (cars.length < MAX_CARS && ctx.rng() < dt * 0.25) spawnCar(state, ctx);

  for (const ped of [...peds]) {
    const dx = ped.position.x - state.player.position.x;
    const dy = ped.position.y - state.player.position.y;
    const distPlayer = Math.hypot(dx, dy);
    let nearestEnemyDist = Infinity;
    for (const e of queryByKind(state.store, 'enemy')) {
      nearestEnemyDist = Math.min(nearestEnemyDist, Math.hypot(e.position.x - ped.position.x, e.position.y - ped.position.y));
    }
    const scared = distPlayer < 150 || nearestEnemyDist < 130;
    if (scared) {
      const d = distPlayer || 1;
      ped.data.vx = (dx / d) * 165;
      ped.data.vy = (dy / d) * 165;
      ped.data.panicMs = 900;
    } else if (ped.data.panicMs > 0) {
      ped.data.panicMs -= dt * 1000;
    } else {
      ped.data.wanderMs -= dt * 1000;
      if (ped.data.wanderMs <= 0) {
        const angle = ctx.rng() * Math.PI * 2;
        ped.data.vx = Math.cos(angle) * 42;
        ped.data.vy = Math.sin(angle) * 42;
        ped.data.wanderMs = 1500 + ctx.rng() * 2500;
      }
    }
    ped.position.x += ped.data.vx * dt;
    ped.position.y += ped.data.vy * dt;
    resolveCircleVsBuildings(state.arena, ped.position, ped.radius);
    if (ped.position.x < -40 || ped.position.y < -40 || ped.position.x > state.world.width + 40 || ped.position.y > state.world.height + 40) {
      removeEntity(state.store, ped);
    }
  }

  for (const car of [...cars]) {
    car.position.x += car.data.vx * dt;
    car.position.y += car.data.vy * dt;
    if (car.position.x < -90 || car.position.y < -90 || car.position.x > state.world.width + 90 || car.position.y > state.world.height + 90) {
      removeEntity(state.store, car);
    }
  }
}

function spawnPedestrian(state, ctx) {
  const side = Math.floor(ctx.rng() * 4);
  const pos = side === 0 ? { x: ctx.rng() * state.world.width, y: -20 }
    : side === 1 ? { x: state.world.width + 20, y: ctx.rng() * state.world.height }
    : side === 2 ? { x: ctx.rng() * state.world.width, y: state.world.height + 20 }
    : { x: -20, y: ctx.rng() * state.world.height };
  spawnEntity(state.store, makeEntity('pedestrian', 'citizen', pos.x, pos.y, {
    radius: 13,
    data: { vx: 0, vy: 0, wanderMs: 0, panicMs: 0, hue: Math.floor(ctx.rng() * 360) }
  }));
}

function spawnCar(state, ctx) {
  const horizontal = ctx.rng() < 0.5;
  const dir = ctx.rng() < 0.5 ? 1 : -1;
  const speed = 150 + ctx.rng() * 90;
  const pos = horizontal
    ? { x: dir > 0 ? -80 : state.world.width + 80, y: 60 + ctx.rng() * (state.world.height - 120) }
    : { x: 60 + ctx.rng() * (state.world.width - 120), y: dir > 0 ? -80 : state.world.height + 80 };
  spawnEntity(state.store, makeEntity('car', 'traffic', pos.x, pos.y, {
    radius: 26,
    data: {
      vx: horizontal ? dir * speed : 0,
      vy: horizontal ? 0 : dir * speed,
      hue: Math.floor(ctx.rng() * 360)
    }
  }));
}
