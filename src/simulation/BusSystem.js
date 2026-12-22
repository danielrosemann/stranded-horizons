import { makeEntity, spawnEntity, queryByKind, removeEntity } from '../core/EntityStore.js';
import { HSB_LINES, HSB_FARES } from '../data/hsb-lines.js';

// HSB buses on their real Hanau routes. Game time runs faster than real
// time: 1 game second = 1 timetable minute, so a 15-min Takt spawns a
// bus every 15s and stops dwell 2s. Only active on the Hanau map.
// Boarding: press E near a dwelling bus, pay the real RMV fare in coins
// (1 coin = 1 EUR): short trip 2.35 up to 3 stops, else single 3.80.
// Day ticket 7.75 auto-buys when it beats singles for the run.
export const GAME_SEC_PER_TIMETABLE_MIN = 1;

function scalePoint(state, pt) {
  return { x: pt[0] * state.world.width / 1600, y: pt[1] * state.world.height / 1000 };
}

export function initBuses(state) {
  state.buses = { nextSpawnMs: {}, ticket: null, spentEur: 0, rides: 0 };
  for (const line of HSB_LINES) {
    // Stagger first departures across the Takt like a real timetable.
    state.buses.nextSpawnMs[line.ref] = (Number(line.ref) % line.taktMin) * 1000;
  }
}

export function updateBuses(state, dt, ctx) {
  if (!state.arena || !state.arena.map) return;
  if (!state.buses) initBuses(state);
  for (const line of HSB_LINES) {
    if (state.timeMs >= state.buses.nextSpawnMs[line.ref]) {
      spawnBus(state, line);
      state.buses.nextSpawnMs[line.ref] = state.timeMs + line.taktMin * GAME_SEC_PER_TIMETABLE_MIN * 1000;
    }
  }
  for (const bus of [...queryByKind(state.store, 'bus')]) {
    if (bus.data.dwellUntilMs > state.timeMs) continue;
    const target = bus.data.path[bus.data.seg + 1];
    if (!target) {
      if (state.ridingBusId === bus.id) state.ridingBusId = null;
      removeEntity(state.store, bus);
      continue;
    }
    const dx = target.x - bus.position.x;
    const dy = target.y - bus.position.y;
    const dist = Math.hypot(dx, dy);
    const step = bus.data.speed * dt;
    if (dist <= step) {
      bus.position.x = target.x; bus.position.y = target.y;
      bus.data.seg += 1;
      const stop = bus.data.stops.find((s) => !s.served && Math.hypot(s.at.x - target.x, s.at.y - target.y) < 46);
      if (stop) {
        stop.served = true;
        bus.data.dwellUntilMs = state.timeMs + 2000;
        bus.data.currentStop = stop.name;
        ctx.bus.emit('ui:waveStatus', `Linie ${bus.data.ref} · ${stop.name}`);
      }
    } else {
      bus.position.x += (dx / dist) * step;
      bus.position.y += (dy / dist) * step;
      bus.data.heading = Math.atan2(dy, dx);
    }
    if (state.ridingBusId === bus.id) {
      state.player.position.x = bus.position.x;
      state.player.position.y = bus.position.y;
    }
  }
}

function spawnBus(state, line) {
  const path = line.path.map((pt) => scalePoint(state, pt));
  const stops = line.stops.map((s) => ({ name: s.name, at: scalePoint(state, s.at), served: false }));
  spawnEntity(state.store, makeEntity('bus', `line-${line.ref}`, path[0].x, path[0].y, {
    radius: 30,
    data: {
      ref: line.ref, taktMin: line.taktMin, path, stops, seg: 0,
      speed: 130, dwellUntilMs: 0, heading: 0, currentStop: null
    }
  }));
}

// E key: board a dwelling bus nearby, or alight at the current stop.
export function tryBoardOrAlight(state, ctx) {
  if (state.ridingBusId) {
    const bus = queryByKind(state.store, 'bus').find((b) => b.id === state.ridingBusId);
    state.ridingBusId = null;
    if (bus) {
      state.player.position.x = bus.position.x + 44;
      state.player.position.y = bus.position.y + 20;
      ctx.bus.emit('ui:waveStatus', `Ausgestiegen · ${bus.data.currentStop || 'unterwegs'}`);
    }
    return true;
  }
  const bus = queryByKind(state.store, 'bus').find((b) =>
    b.data.dwellUntilMs > state.timeMs &&
    Math.hypot(b.position.x - state.player.position.x, b.position.y - state.player.position.y) < 90);
  if (!bus) return false;
  if (!state.buses) initBuses(state);
  const remainingStops = bus.data.stops.filter((s) => !s.served).length;
  let fare = remainingStops <= 3 ? HSB_FARES.shortTrip : HSB_FARES.single;
  let ticketName = remainingStops <= 3 ? 'Kurzstrecke' : 'Einzelfahrt';
  if (state.buses.ticket === 'day') { fare = 0; ticketName = 'Tageskarte'; }
  else if (state.buses.spentEur + fare >= HSB_FARES.day) {
    fare = Math.max(0, HSB_FARES.day - state.buses.spentEur);
    ticketName = 'Tageskarte';
    state.buses.ticket = 'day';
  }
  const costCoins = Math.ceil(fare);
  if (state.player.coins < costCoins) {
    ctx.bus.emit('ui:waveStatus', `Nicht genug Coins für ${ticketName} (${fare.toFixed(2)} €)`);
    return true;
  }
  state.player.coins -= costCoins;
  state.buses.spentEur += fare;
  state.buses.rides += 1;
  state.ridingBusId = bus.id;
  ctx.bus.emit('sfx:buy');
  ctx.bus.emit('ui:waveStatus', `Linie ${bus.data.ref} · ${ticketName} ${fare.toFixed(2)} € · E zum Aussteigen`);
  return true;
}
