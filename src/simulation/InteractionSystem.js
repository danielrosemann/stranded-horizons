// Kampagne 3 step 5: every object reacts, nothing is pure decoration.
export const INTERACTIONS = {
  door: (s) => ({ message: 'Door opened' }),
  vending: (s) => { s.player.hp = Math.min(s.player.maxHp ?? 100, s.player.hp + 10); return { message: 'Snack: +10 HP' }; },
  bench: () => ({ message: 'Sat down. Heat cools faster.' }),
  jumppad: (s) => { s.player.vy = -720; return { message: 'Boing' }; },
};
export function interact(state, kind) {
  const fn = INTERACTIONS[kind];
  return fn ? fn(state) : { message: 'Nothing happens' };
}
