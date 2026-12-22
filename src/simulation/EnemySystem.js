import { GAME_CONFIG } from '../data/config.js';
import { makeEntity, spawnEntity, queryByKind } from '../core/EntityStore.js';
import { resolveCircleVsBuildings, pointInBuilding, hasLineOfSight } from './CityArena.js';

export function getSpawnPosition(state, padding, rng) {
  const side = Math.floor(rng() * 4);
  if (side === 0) return { x: rng() * state.world.width, y: -padding };
  if (side === 1) return { x: state.world.width + padding, y: rng() * state.world.height };
  if (side === 2) return { x: rng() * state.world.width, y: state.world.height + padding };
  return { x: -padding, y: rng() * state.world.height };
}

export function pickEnemyType(waveNo, rng, heat = 0) {
  const roll = rng();
  let typeId = 'basic';
  if (waveNo > 1 && roll < 0.25 + waveNo * 0.01 + heat * 0.05) typeId = 'fast';
  if (waveNo > 2 && roll > 0.7) typeId = 'tank';
  if (waveNo > 3 && roll > 0.45 && roll < 0.64) typeId = 'ranged';
  if (waveNo > 5 && roll > 0.87 - heat * 0.02) typeId = 'exploder';
  return typeId;
}

export function spawnEnemyForWave(state, ctx) {
  const heat = state.heat ? state.heat.level : 0;
  const typeId = pickEnemyType(state.run.wave, ctx.rng, heat);
  const type = GAME_CONFIG.enemyTypes[typeId];
  const spawn = getSpawnPosition(state, type.size, ctx.rng);
  const hpScale = 1 + state.run.wave * 0.12;
  spawnEntity(state.store, makeEntity('enemy', typeId, spawn.x, spawn.y, {
    radius: type.size / 2,
    health: type.health * hpScale, maxHealth: type.health * hpScale,
    data: {
      speed: type.speed * (1 + state.run.wave * 0.03 + heat * 0.04),
      touchDamage: type.touchDamage,
      value: Math.floor(type.value * (1 + state.run.wave * 0.1)),
      score: Math.floor(type.score * (1 + state.run.wave * 0.08)),
      preferredRange: type.preferredRange || 0,
      shootInterval: type.shootInterval || 0,
      projectileSpeed: type.projectileSpeed || 0,
      projectileDamage: type.projectileDamage || 0,
      explosionRadius: type.explosionRadius || 0,
      explosionDamage: type.explosionDamage || 0,
      nextShotAtMs: state.timeMs + 650, hitFlashUntilMs: 0
    }
  }));
  state.wave.spawned += 1;
}

export function updateEnemies(state, dt, ctx) {
  for (const enemy of queryByKind(state.store, 'enemy')) {
    const dx = state.player.position.x - enemy.position.x;
    const dy = state.player.position.y - enemy.position.y;
    const dist = Math.hypot(dx, dy) || 1;
    const los = hasLineOfSight(state.arena, enemy.position.x, enemy.position.y, state.player.position.x, state.player.position.y);
    let tx = state.player.position.x;
    let ty = state.player.position.y;
    if (!los) {
      // No sight line: head for the nearest corner of the blocking
      // building instead of pinning against its wall.
      let best = null;
      let bestScore = Infinity;
      for (const b of state.arena.buildings) {
        const pad = enemy.radius + 14;
        for (const [cx, cy] of [[b.x - pad, b.y - pad], [b.x + b.w + pad, b.y - pad], [b.x - pad, b.y + b.h + pad], [b.x + b.w + pad, b.y + b.h + pad]]) {
          const score = Math.hypot(cx - enemy.position.x, cy - enemy.position.y) + Math.hypot(state.player.position.x - cx, state.player.position.y - cy);
          if (score < bestScore && Math.hypot(cx - enemy.position.x, cy - enemy.position.y) > enemy.radius + 24 && hasLineOfSight(state.arena, enemy.position.x, enemy.position.y, cx, cy)) {
            bestScore = score; best = { x: cx, y: cy };
          }
        }
      }
      if (best) { tx = best.x; ty = best.y; }
    }
    const tdx = tx - enemy.position.x;
    const tdy = ty - enemy.position.y;
    const tdist = Math.hypot(tdx, tdy) || 1;
    let vx = tdx / tdist;
    let vy = tdy / tdist;
    if (los && enemy.typeId === 'ranged' && dist < enemy.data.preferredRange * 0.85) { vx *= -0.75; vy *= -0.75; }
    enemy.position.x += vx * enemy.data.speed * dt;
    enemy.position.y += vy * enemy.data.speed * dt;
    resolveCircleVsBuildings(state.arena, enemy.position, enemy.radius);
    // Anti-stuck: an enemy that barely moved for 8s (wedged on a block)
    // re-enters from the arena edge instead of softlocking the wave.
    if (enemy.data.anchorX === undefined || Math.hypot(enemy.position.x - enemy.data.anchorX, enemy.position.y - enemy.data.anchorY) > 90) {
      enemy.data.anchorX = enemy.position.x; enemy.data.anchorY = enemy.position.y; enemy.data.anchorMs = state.timeMs;
    } else if (state.timeMs - enemy.data.anchorMs > 10000 && dist > 120) {
      const spawn = getSpawnPosition(state, enemy.radius, ctx.rng);
      enemy.position.x = spawn.x; enemy.position.y = spawn.y;
      enemy.data.anchorX = spawn.x; enemy.data.anchorY = spawn.y; enemy.data.anchorMs = state.timeMs;
    }
    if (enemy.typeId === 'ranged' && los && state.timeMs >= enemy.data.nextShotAtMs) {
      spawnEntity(state.store, makeEntity('projectile', 'enemy', enemy.position.x, enemy.position.y, {
        radius: 7,
        data: { faction: 'enemy', dx: dx / dist, dy: dy / dist, speed: enemy.data.projectileSpeed, damage: enemy.data.projectileDamage, life: 2.8 }
      }));
      enemy.data.nextShotAtMs = state.timeMs + enemy.data.shootInterval;
      ctx.bus.emit('sfx:enemyShoot');
    }
  }
}
