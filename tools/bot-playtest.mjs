#!/usr/bin/env node
// Robot player for stranded-horizons: plays the simulation headlessly with a
// simple kiting strategy and reports places where the game gets stuck or
// breaks its own invariants. Deterministic per seed (mulberry32), so every
// finding reproduces with: node tools/bot-playtest.mjs --seed <n>
//
// Usage:
//   node tools/bot-playtest.mjs [--seed 1] [--seeds 10] [--seconds 180] [--json]
// Exit code 1 when a blocker finding occurs, 0 otherwise.

import { createInitialState, resetRun } from '../src/core/GameState.js';
import { mulberry32 } from '../src/core/rng.js';
import { createEventBus } from '../src/core/EventBus.js';
import { createInputState } from '../src/input/InputState.js';
import { handleMovement, tryDash, applyDerivedStats } from '../src/simulation/PlayerSystem.js';
import { tryShoot, startReload, finishReloadIfNeeded, switchWeapon } from '../src/simulation/WeaponSystem.js';
import { updateWave, beginNextWave } from '../src/simulation/WaveSystem.js';
import { updateEnemies } from '../src/simulation/EnemySystem.js';
import { updateAmbient } from '../src/simulation/AmbientSystem.js';
import { updateBuses } from '../src/simulation/BusSystem.js';
import { updateProjectiles } from '../src/simulation/ProjectileSystem.js';
import { updatePickups, updateBuffs } from '../src/simulation/PickupSystem.js';
import { handleCollisions, updateParticles } from '../src/simulation/CollisionSystem.js';
import { buyShopUpgrade } from '../src/simulation/ProgressionSystem.js';
import { pointInBuilding, hasLineOfSight } from '../src/simulation/CityArena.js';

const DT = 1 / 60;
const WORLD = { width: 1280, height: 800 };
const META = { credits: 0, survivor: 0, prospector: 0, arsenal: 0, veteran: 0 };

function nearestEnemy(state) {
  let best = null;
  let bestDist = Infinity;
  for (const e of state.store.entities) {
    if (e.kind !== 'enemy') continue;
    const d = Math.hypot(e.position.x - state.player.position.x, e.position.y - state.player.position.y);
    if (d < bestDist) { bestDist = d; best = e; }
  }
  return { enemy: best, dist: bestDist };
}

// Kiting bot: run away from the nearest enemy, keep some distance to the
// walls, shoot the nearest enemy, reload when empty, dash when cornered.
function botInput(state) {
  const input = createInputState();
  const p = state.player.position;
  const { enemy, dist } = nearestEnemy(state);
  let mx = 0;
  let my = 0;
  const los = enemy ? hasLineOfSight(state.arena, p.x, p.y, enemy.position.x, enemy.position.y) : true;
  if (enemy && !los) {
    // Hunt via the nearest visible building corner, like a player would.
    let tx = enemy.position.x; let ty = enemy.position.y; let best = Infinity;
    for (const b of state.arena.buildings) {
      const pad = 40;
      for (const [cx, cy] of [[b.x-pad,b.y-pad],[b.x+b.w+pad,b.y-pad],[b.x-pad,b.y+b.h+pad],[b.x+b.w+pad,b.y+b.h+pad]]) {
        const score = Math.hypot(cx-p.x,cy-p.y)+Math.hypot(enemy.position.x-cx,enemy.position.y-cy);
        if (score<best && Math.hypot(cx-p.x,cy-p.y)>50 && hasLineOfSight(state.arena,p.x,p.y,cx,cy)) { best=score; tx=cx; ty=cy; }
      }
    }
    const td = Math.hypot(tx-p.x,ty-p.y)||1;
    mx += ((tx-p.x)/td)*1.6; my += ((ty-p.y)/td)*1.6;
  } else if (enemy && dist < 320) {
    mx += (p.x - enemy.position.x) / (dist || 1);
    my += (p.y - enemy.position.y) / (dist || 1);
  }
  // Building avoidance: steer away from nearby blocks like a player would.
  if (state.arena) {
    for (const b of state.arena.buildings) {
      const nx = Math.max(b.x, Math.min(p.x, b.x + b.w));
      const ny = Math.max(b.y, Math.min(p.y, b.y + b.h));
      const d = Math.hypot(p.x - nx, p.y - ny);
      if (d > 0 && d < 90) { mx += ((p.x - nx) / d) * (90 - d) / 45; my += ((p.y - ny) / d) * (90 - d) / 45; }
    }
  }
  // Wall avoidance so the bot does not pin itself into a corner forever.
  const margin = 140;
  if (p.x < margin) mx += (margin - p.x) / margin;
  if (p.x > WORLD.width - margin) mx -= (p.x - (WORLD.width - margin)) / margin;
  if (p.y < margin) my += (margin - p.y) / margin;
  if (p.y > WORLD.height - margin) my -= (p.y - (WORLD.height - margin)) / margin;
  input.moveLeft = mx < -0.12;
  input.moveRight = mx > 0.12;
  input.moveUp = my < -0.12;
  input.moveDown = my > 0.12;
  return { input, enemy, dist, los };
}

function checkInvariants(state, findings, seen) {
  const add = (severity, code, detail) => {
    if (seen.has(code)) return;
    seen.add(code);
    findings.push({ severity, code, atMs: Math.round(state.timeMs), wave: state.run.wave, detail });
  };
  const p = state.player;
  const nums = [p.position.x, p.position.y, p.health, p.coins, state.run.score];
  if (!nums.every(Number.isFinite)) add('blocker', 'nan-state', `non-finite player/run value: ${nums.join(',')}`);
  if (p.position.x < 0 || p.position.x > WORLD.width || p.position.y < 0 || p.position.y > WORLD.height) {
    add('blocker', 'player-out-of-bounds', `player at ${p.position.x.toFixed(0)},${p.position.y.toFixed(0)}`);
  }
  if (p.health > p.maxHealth) add('should', 'health-above-max', `${p.health} > ${p.maxHealth}`);
  if (p.coins < 0) add('blocker', 'negative-coins', `coins=${p.coins}`);
  if (pointInBuilding(state.arena, p.position.x, p.position.y, -2)) add('blocker', 'player-inside-building', `player at ${p.position.x.toFixed(0)},${p.position.y.toFixed(0)}`);
  if (state.store.entities.length > 2000) {
    add('should', 'entity-explosion', `${state.store.entities.length} entities alive`);
  }
  for (const e of state.store.entities) {
    if (!Number.isFinite(e.position.x) || !Number.isFinite(e.position.y)) {
      add('blocker', 'nan-entity', `${e.kind}/${e.typeId} position not finite`);
      break;
    }
    if (e.kind === 'enemy' && (e.position.x < -600 || e.position.x > WORLD.width + 600 ||
        e.position.y < -600 || e.position.y > WORLD.height + 600)) {
      add('should', 'enemy-lost-outside', `enemy ${e.typeId} at ${e.position.x.toFixed(0)},${e.position.y.toFixed(0)}`);
      break;
    }
  }
}

export function playRun({ seed = 1, seconds = 180, city = null } = {}) {
  const state = createInitialState(WORLD, { ...META });
  state.citySeed = city || seed;
  resetRun(state, state.meta, state.world, 0, false);
  state.phase = 'playing';
  const ctx = {
    rng: mulberry32(seed),
    bus: createEventBus(),
    persistMeta: () => {},
    onGameOver: () => { state.phase = 'gameover'; }
  };
  const findings = [];
  const seen = new Set();
  let lastProgressMs = 0;
  let lastProgressKey = '';
  let maxEntities = 0;
  const totalTicks = Math.round(seconds / DT);

  for (let tick = 0; tick < totalTicks; tick++) {
    if (state.phase === 'gameover') break;
    state.timeMs += DT * 1000;
    if (state.phase === 'waveComplete') {
      // Spend coins like a player would, cheapest useful upgrades first.
      for (const id of ['damage', 'fireRate', 'maxHealth', 'speed', 'ammoCap', 'reload']) {
        buyShopUpgrade(state, id, ctx);
      }
      if (state.timeMs >= state.wave.prepEndAtMs) beginNextWave(state, ctx);
      continue;
    }
    if (state.phase !== 'playing') break;

    finishReloadIfNeeded(state, ctx);
    const { input, enemy, dist, los } = botInput(state);
    handleMovement(state, input, DT);
    if (enemy && los) {
      // Weapon choice like a player: shotgun close, railgun far, pistol mid.
      const want = dist < 190 && state.player.weaponIds.includes('shotgun') ? 'shotgun'
        : dist > 430 && state.player.weaponIds.includes('railgun') ? 'railgun' : 'pistol';
      let guard = 0;
      while (state.player.weaponIds[state.player.weaponIndex] !== want && guard++ < 4) switchWeapon(state, ctx);
      if (state.player.ammoInMag <= 0) startReload(state, ctx);
      else tryShoot(state, { x: enemy.position.x, y: enemy.position.y }, ctx);
      if (dist < 90) tryDash(state, ctx);
    }
    updateWave(state, ctx);
    updateEnemies(state, DT, ctx);
    updateAmbient(state, DT, ctx);
    updateBuses(state, DT, ctx);
    updateProjectiles(state, DT);
    updatePickups(state, DT);
    updateBuffs(state);
    updateParticles(state, DT);
    handleCollisions(state, ctx);
    applyDerivedStats(state);
    maxEntities = Math.max(maxEntities, state.store.entities.length);

    if (tick % 60 === 0) {
      checkInvariants(state, findings, seen);
      // Softlock detector: wave active but nothing spawns/dies for 45s.
      const key = `${state.run.wave}:${state.wave.spawned}:${state.wave.killed}:${state.phase}`;
      if (key !== lastProgressKey) { lastProgressKey = key; lastProgressMs = state.timeMs; }
      else if (state.wave.status === 'active' && state.timeMs - lastProgressMs > 45000 && !seen.has('wave-softlock')) {
        seen.add('wave-softlock');
        findings.push({
          severity: 'blocker', code: 'wave-softlock', atMs: Math.round(state.timeMs), wave: state.run.wave,
          detail: `no spawn/kill progress for 45s (spawned=${state.wave.spawned}, killed=${state.wave.killed}, target=${state.wave.targetKills}, enemies alive=${state.store.entities.filter((e) => e.kind === 'enemy').length})`
        });
      }
    }
  }

  return {
    seed,
    survivedMs: Math.round(state.timeMs),
    phase: state.phase,
    wave: state.run.wave,
    kills: state.run.kills,
    score: state.run.score,
    coins: state.player.coins,
    health: Math.round(state.player.health),
    maxEntities,
    findings
  };
}

function parseArgs(argv) {
  const args = { seed: 1, seeds: 1, seconds: 180, json: false };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--seed') args.seed = Number(argv[++i]);
    else if (argv[i] === '--seeds') args.seeds = Number(argv[++i]);
    else if (argv[i] === '--seconds') args.seconds = Number(argv[++i]);
    else if (argv[i] === '--json') args.json = true;
    else if (argv[i] === '--city') args.city = argv[++i];
  }
  return args;
}

const isMain = import.meta.url === `file://${process.argv[1]}`;
if (isMain) {
  const args = parseArgs(process.argv.slice(2));
  const results = [];
  for (let i = 0; i < args.seeds; i++) {
    results.push(playRun({ seed: args.seed + i, seconds: args.seconds, city: args.city }));
  }
  const blockers = results.flatMap((r) => r.findings.filter((f) => f.severity === 'blocker'));
  if (args.json) {
    console.log(JSON.stringify({ results, blockers: blockers.length }, null, 2));
  } else {
    for (const r of results) {
      console.log(`seed ${r.seed}: ${r.phase} after ${(r.survivedMs / 1000).toFixed(0)}s, wave ${r.wave}, kills ${r.kills}, score ${r.score}, coins ${r.coins}, hp ${r.health}, maxEntities ${r.maxEntities}`);
      for (const f of r.findings) {
        console.log(`  [${f.severity}] ${f.code} @${(f.atMs / 1000).toFixed(0)}s wave ${f.wave}: ${f.detail} (reproduce: --seed ${r.seed})`);
      }
    }
    console.log(blockers.length ? `FAIL: ${blockers.length} blocker finding(s)` : 'OK: no blocker findings');
  }
  process.exit(blockers.length ? 1 : 0);
}
