// Kampagne 3 step 2: steal/drive ambient cars and HSB buses with E.
// Theft raises heat (consequence, not a ban).
export function nearestVehicle(player, vehicles, radius = 48) {
  let best = null, bestD = radius;
  for (const v of vehicles) {
    const d = Math.hypot(v.x - player.x, v.y - player.y);
    if (d < bestD) { best = v; bestD = d; }
  }
  return best;
}
export function enterVehicle(state, vehicle) {
  if (!vehicle || state.player.vehicle) return false;
  state.player.vehicle = vehicle.id;
  vehicle.driver = 'player';
  if (!vehicle.owned) state.heat = (state.heat ?? 0) + 1;
  return true;
}
export function exitVehicle(state, vehicles) {
  const v = vehicles.find((x) => x.id === state.player.vehicle);
  if (v) v.driver = null;
  state.player.vehicle = null;
  return !!v;
}
export function driveVehicle(vehicle, input, dt) {
  if (!vehicle || vehicle.driver !== 'player') return vehicle;
  vehicle.angle = (vehicle.angle ?? 0) + (input.turn ?? 0) * dt * 2.4;
  const speed = (input.throttle ?? 0) * (vehicle.maxSpeed ?? 260);
  vehicle.x += Math.cos(vehicle.angle) * speed * dt;
  vehicle.y += Math.sin(vehicle.angle) * speed * dt;
  return vehicle;
}
