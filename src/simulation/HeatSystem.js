// Heat system, GTA wanted-level style: fast killing raises heat (0-5
// stars), hiding/kiting without kills lets it decay. Heat speeds up
// spawns and enemies and biases spawns toward hunters (fast/exploder).
export function createHeat() {
  return { points: 0, level: 0, lastKillMs: -99999 };
}

export function addHeatKill(state) {
  if (!state.heat) state.heat = createHeat();
  state.heat.points = Math.min(100, state.heat.points + 7);
  state.heat.lastKillMs = state.timeMs;
  state.heat.level = Math.min(5, Math.floor(state.heat.points / 20));
}

export function updateHeat(state, dt) {
  if (!state.heat) state.heat = createHeat();
  // Decay starts after 5s without a kill, full cooldown in ~25s.
  if (state.timeMs - state.heat.lastKillMs > 5000) {
    state.heat.points = Math.max(0, state.heat.points - dt * 4);
    state.heat.level = Math.min(5, Math.floor(state.heat.points / 20));
  }
}

export function heatLevel(state) {
  return state.heat ? state.heat.level : 0;
}
