import test from 'node:test';
import assert from 'node:assert/strict';
import { HSB_LINES, HSB_FARES } from '../src/data/hsb-lines.js';

test('all HSB lines present with stops, path and takt', () => {
  const refs = HSB_LINES.map((l) => l.ref);
  for (const ref of ['1', '2', '4', '5', '6', '7', '8', '9', '10', '12', '20']) {
    assert.ok(refs.includes(ref), `line ${ref} missing`);
  }
  for (const line of HSB_LINES) {
    assert.ok(line.stops.length >= 2, `line ${line.ref} stops`);
    assert.ok(line.path.length >= 10, `line ${line.ref} path`);
    assert.ok([15, 30].includes(line.taktMin), `line ${line.ref} takt`);
  }
});

test('RMV fares are the real 2026 city prices', () => {
  assert.equal(HSB_FARES.single, 3.80);
  assert.equal(HSB_FARES.shortTrip, 2.35);
  assert.equal(HSB_FARES.day, 7.75);
});
