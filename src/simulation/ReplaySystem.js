// Replay: record seed + timestamped inputs/events so edge cases, bugs and
// play style can be inspected and reproduced. No personal data.
export function createReplay(seed) {
  return { version: 1, seed, startedAt: new Date().toISOString(), frames: [] };
}
export function recordFrame(replay, tMs, input, events = []) {
  replay.frames.push({ t: tMs, input, events });
  return replay;
}
export function exportReplay(replay) { return JSON.stringify(replay); }
export function importReplay(json) {
  const r = JSON.parse(json);
  if (r.version !== 1 || !Array.isArray(r.frames)) throw new Error('invalid replay');
  return r;
}
export function replaySummary(replay) {
  const counts = {};
  for (const f of replay.frames) for (const e of f.events) counts[e] = (counts[e] ?? 0) + 1;
  return { frames: replay.frames.length, durationMs: replay.frames.at(-1)?.t ?? 0, events: counts };
}
