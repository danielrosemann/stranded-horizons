import test from 'node:test';
import assert from 'node:assert/strict';
import { generateCityArena, pointInBuilding, resolveCircleVsBuildings } from '../src/simulation/CityArena.js';

const WORLD = { width: 1280, height: 800 };

test('city arena is deterministic per seed and has buildings', () => {
  const a = generateCityArena(WORLD, 7);
  const b = generateCityArena(WORLD, 7);
  assert.deepEqual(a, b);
  assert.ok(a.buildings.length >= 4, `only ${a.buildings.length} buildings`);
});

test('spawn plaza stays clear', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const arena = generateCityArena(WORLD, seed);
    assert.equal(pointInBuilding(arena, WORLD.width / 2, WORLD.height / 2, 40), null, `seed ${seed}`);
  }
});

test('circle resolution pushes actors out of buildings', () => {
  const arena = generateCityArena(WORLD, 3);
  const b = arena.buildings[0];
  const pos = { x: b.x + b.w / 2, y: b.y + b.h / 2 };
  resolveCircleVsBuildings(arena, pos, 20);
  assert.equal(pointInBuilding(arena, pos.x, pos.y), null);
});
