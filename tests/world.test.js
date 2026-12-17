import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getEfficiency, applyBonuses, chunkOf, chunkCenter } from '../shared/world.js';

// Pinned in docs/v2/DECISIONS.md #2.
test('efficiency pinned values', () => {
  assert.equal(getEfficiency(0, 0), 100);
  assert.equal(getEfficiency(2000, 0), 90);
  assert.equal(getEfficiency(6000, 0), 70);
  assert.equal(getEfficiency(10000, 0), 50);
  assert.equal(getEfficiency(14000, 0), 30);
  assert.equal(getEfficiency(20000, 0), 30);
});

test('bonuses cap at 100', () => {
  assert.equal(applyBonuses(95, { faction: true, boosterActive: true }), 100);
  assert.equal(applyBonuses(30, { faction: true }), 40);
  assert.equal(applyBonuses(30, {}), 30);
});

test('chunk center round-trips through chunkOf', () => {
  for (const [cx, cy] of [[0, 0], [50, 50], [99, 99], [12, 87]]) {
    const c = chunkCenter(cx, cy);
    assert.deepEqual(chunkOf(c.x, c.y), { cx, cy });
  }
});
