import test from 'node:test';
import assert from 'node:assert/strict';
import { createHeat, addHeatKill, updateHeat } from '../src/simulation/HeatSystem.js';

test('heat rises with kills and caps at 5 stars', () => {
  const state = { timeMs: 0, heat: createHeat() };
  for (let i = 0; i < 30; i++) addHeatKill(state);
  assert.equal(state.heat.level, 5);
  assert.ok(state.heat.points <= 100);
});

test('heat decays after 5s without a kill', () => {
  const state = { timeMs: 0, heat: createHeat() };
  for (let i = 0; i < 10; i++) addHeatKill(state);
  const before = state.heat.points;
  state.timeMs = 3000; updateHeat(state, 1);
  assert.equal(state.heat.points, before);
  state.timeMs = 6000; updateHeat(state, 10);
  assert.ok(state.heat.points < before);
});
