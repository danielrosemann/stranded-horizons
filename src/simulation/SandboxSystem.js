// Sandbox mode (Kampagne 3 step 1): no waves, no game over, heat stays
// as the consequence system. Nothing forbidden, consequences instead.
export function isSandbox(search) {
  return new URLSearchParams(search).get('mode') === 'sandbox';
}
export function applySandbox(state) {
  state.mode = 'sandbox';
  state.phase = 'playing';
  state.wave.status = 'sandbox';
  state.player.hp = Math.max(state.player.hp, 1);
  return state;
}
export function sandboxTick(state) {
  if (state.mode !== 'sandbox') return state;
  if (state.player.hp < 1) state.player.hp = 1; // no game over
  return state;
}
