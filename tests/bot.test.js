import { test } from 'node:test';
import assert from 'node:assert/strict';
import { playRun } from '../tools/bot-playtest.mjs';

// Regression: touch removals were not counted towards the wave kill target
// while spawning is capped at that target, so any enemy touching the player
// softlocked the wave (found by the robot player, seeds 1-5, wave 3).
test('robot player survives 3 minutes without blocker findings', () => {
  for (const seed of [1, 2, 3]) {
    const r = playRun({ seed, seconds: 180 });
    assert.ok(r.kills > 0, `seed ${seed}: bot got no kills`);
    assert.deepEqual(r.findings.filter((f) => f.severity === 'blocker'), [],
      `seed ${seed}: ${JSON.stringify(r.findings)}`);
  }
});

test('robot player is deterministic per seed', () => {
  const a = playRun({ seed: 7, seconds: 120 });
  const b = playRun({ seed: 7, seconds: 120 });
  assert.equal(a.kills, b.kills);
  assert.equal(a.score, b.score);
  assert.equal(a.wave, b.wave);
});
