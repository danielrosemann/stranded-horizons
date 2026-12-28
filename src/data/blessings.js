// Blessings draft: after each wave, pick 1 of 3 free upgrade levels.
// Inspired by Afterlight FPS (game-demo report 2026-12-28), own implementation.
import { SHOP_DEFS } from './upgrades.js';

export const WAVE_TELEGRAPHS = [
  'First contact', 'They run now', 'Armour incoming', 'Watch the sky',
  'They shoot back', 'Something explodes', 'The horde thickens', 'No mercy'
];

export function waveTelegraph(waveNumber) {
  return WAVE_TELEGRAPHS[Math.min(waveNumber - 1, WAVE_TELEGRAPHS.length - 1)] ?? 'Survive';
}

// Deterministic draft from injected rng: 3 distinct shop upgrades.
export function draftBlessings(rng, count = 3) {
  const pool = [...SHOP_DEFS];
  const picks = [];
  while (picks.length < Math.min(count, pool.length)) {
    const i = Math.floor(rng() * pool.length);
    picks.push(pool.splice(i, 1)[0].id);
  }
  return picks;
}
