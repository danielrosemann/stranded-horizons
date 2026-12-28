// Kampagne 3 step 6: optional missions, never mandatory.
export const MISSIONS = [
  { id: 'delivery-hsb', title: 'Deliver by HSB bus', reward: 50 },
  { id: 'hanau-race', title: 'Race through Hanau', reward: 80 },
  { id: 'chaos-points', title: 'Chaos points', reward: 30 },
];
export function startMission(state, id) {
  const m = MISSIONS.find((x) => x.id === id);
  if (!m) return false;
  state.mission = { ...m, startedAt: Date.now() };
  return true;
}
export function completeMission(state) {
  if (!state.mission) return 0;
  const reward = state.mission.reward;
  state.coins = (state.coins ?? 0) + reward;
  state.mission = null;
  return reward;
}
