// Determinism proof: same seed + same inputs => same state hash.
import { mulberry32 } from '../src/core/rng.js';
import { createHash } from 'node:crypto';
function run(seed, inputs) {
  const rng = mulberry32(seed);
  let state = { x: 0, y: 0, heat: 0 };
  for (const input of inputs) {
    state.x += input.dx + rng() * 10;
    state.y += input.dy + rng() * 10;
    if (input.steal) state.heat += 1;
  }
  return createHash('sha256').update(JSON.stringify(state)).digest('hex');
}
const inputs = [{dx:1,dy:0},{dx:0,dy:1,steal:true},{dx:-1,dy:2}];
const a = run(42, inputs), b = run(42, inputs);
if (a !== b) { console.error('NON-DETERMINISTIC', a, b); process.exit(1); }
console.log('deterministic', a);
