import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createInitialState, resetRun } from '../src/core/GameState.js';
import { spawnEntity, makeEntity } from '../src/core/EntityStore.js';
import { killEnemy } from '../src/simulation/CollisionSystem.js';
import { ENEMY_TYPES } from '../src/data/enemies.js';
import { createReplay, recordFrame, exportReplay, importReplay } from '../src/simulation/ReplaySystem.js';

const meta = { credits: 0, survivor: 0, prospector: 0, arsenal: 0, veteran: 0 };

test('shooting kill raises score, coins and kills (live-test finding: score stayed 0)', () => {
  const state = createInitialState({ width: 800, height: 600 }, meta);
  resetRun(state, meta, state.world, 0, true);
  const type = ENEMY_TYPES.basic;
  const enemy = spawnEntity(state.store, makeEntity('enemy', 'basic', 100, 100, {
    radius: type.size / 2, health: type.health, data: { ...type }
  }));
  const ctx = { rng: () => 0.99, bus: { emit() {} }, onGameOver() {} };
  killEnemy(state, enemy, ctx);
  assert.equal(state.run.score, type.score);
  assert.equal(state.player.coins, type.value);
  assert.equal(state.run.kills, 1);
});

test('replay export round-trips through the viewer import', () => {
  const replay = createReplay(42);
  recordFrame(replay, 16, { shoot: true }, ['kill']);
  const back = importReplay(exportReplay(replay));
  assert.equal(back.seed, 42);
  assert.equal(back.frames.length, 1);
});

test('game page has a visible Export Replay button wired in main.js', () => {
  assert.match(readFileSync(new URL('../game.html', import.meta.url), 'utf8'), /id="exportReplay"/);
  assert.match(readFileSync(new URL('../src/main.js', import.meta.url), 'utf8'), /getElementById\('exportReplay'\)/);
});

test('/admin fetches no chunk data before login and shows errors', () => {
  const html = readFileSync(new URL('../admin/index.html', import.meta.url), 'utf8');
  assert.match(html, /Login required/);
  assert.doesNotMatch(html, /load\(\)\.catch\(\(\) => \{\}\)/);
  assert.match(html, /err\.textContent = e\.message/);
});
