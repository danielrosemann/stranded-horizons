import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialState, resetRun } from '../src/core/GameState.js';
import { queryByKind } from '../src/core/EntityStore.js';
import { updateBuses, tryBoardOrAlight } from '../src/simulation/BusSystem.js';

const ctx = { bus: { emit() {} } };
const META = { prospector: 0, maxHealth: 0, speed: 0, damage: 0, magnet: 0, regen: 0, armor: 0 };
function hanauState(coins = 100) {
  const state = createInitialState({ width: 1600, height: 1000 }, { ...META });
  state.citySeed = 'hanau';
  resetRun(state, state.meta, state.world, 0, false);
  state.player.coins = coins;
  return state;
}
function run(state, seconds) {
  for (let t = 0; t < seconds * 60; t++) {
    state.timeMs += 1000 / 60;
    updateBuses(state, 1 / 60, ctx);
  }
}

test('buses spawn per takt and complete routes without leaking', () => {
  const state = hanauState();
  run(state, 120);
  const buses = queryByKind(state.store, 'bus');
  assert.ok(buses.length > 0, 'buses on road');
  assert.ok(buses.length < 80, `no leak, got ${buses.length}`);
  for (const bus of buses) {
    assert.ok(Number.isFinite(bus.position.x) && Number.isFinite(bus.position.y));
  }
});

test('no buses outside Hanau', () => {
  const state = createInitialState({ width: 1280, height: 800 }, { ...META });
  state.citySeed = 42;
  resetRun(state, state.meta, state.world, 0, false);
  run(state, 60);
  assert.equal(queryByKind(state.store, 'bus').length, 0);
});

test('boarding pays fare, riding follows bus, alighting offsets player', () => {
  const state = hanauState(100);
  run(state, 30);
  const bus = queryByKind(state.store, 'bus').find((b) => b.data.dwellUntilMs > state.timeMs)
    || queryByKind(state.store, 'bus')[0];
  assert.ok(bus, 'a bus exists');
  bus.data.dwellUntilMs = state.timeMs + 5000;
  state.player.position.x = bus.position.x;
  state.player.position.y = bus.position.y;
  const before = state.player.coins;
  assert.equal(tryBoardOrAlight(state, ctx), true);
  assert.equal(state.ridingBusId, bus.id);
  assert.ok(state.player.coins < before, 'fare paid');
  bus.data.dwellUntilMs = 0;
  run(state, 3);
  assert.equal(state.player.position.x, bus.position.x);
  assert.equal(tryBoardOrAlight(state, ctx), true);
  assert.equal(state.ridingBusId, null);
  assert.notEqual(state.player.position.x, bus.position.x);
});

test('insufficient coins blocks boarding without charging', () => {
  const state = hanauState(0);
  run(state, 30);
  const bus = queryByKind(state.store, 'bus')[0];
  bus.data.dwellUntilMs = state.timeMs + 5000;
  state.player.position.x = bus.position.x;
  state.player.position.y = bus.position.y;
  tryBoardOrAlight(state, ctx);
  assert.equal(state.ridingBusId, undefined);
  assert.equal(state.player.coins, 0);
});

test('day ticket caps total spend at 7.75', () => {
  const state = hanauState(1000);
  run(state, 30);
  for (let ride = 0; ride < 6; ride++) {
    const bus = queryByKind(state.store, 'bus')[ride % 3];
    bus.data.dwellUntilMs = state.timeMs + 5000;
    bus.data.stops.forEach((s) => { s.served = false; });
    state.player.position.x = bus.position.x;
    state.player.position.y = bus.position.y;
    tryBoardOrAlight(state, ctx);
    tryBoardOrAlight(state, ctx); // alight
  }
  assert.ok(state.buses.spentEur <= 7.75 + 1e-9, `spent ${state.buses.spentEur}`);
  assert.equal(state.buses.ticket, 'day');
});

test('boarding far from any bus does nothing', () => {
  const state = hanauState();
  state.player.position.x = -5000;
  state.player.position.y = -5000;
  assert.equal(tryBoardOrAlight(state, ctx), false);
});

test('riding a bus that despawns does not crash', () => {
  const state = hanauState();
  run(state, 30);
  const bus = queryByKind(state.store, 'bus')[0];
  bus.data.dwellUntilMs = state.timeMs + 5000;
  state.player.position.x = bus.position.x;
  state.player.position.y = bus.position.y;
  tryBoardOrAlight(state, ctx);
  bus.data.seg = bus.data.path.length; // force end of route
  bus.data.dwellUntilMs = 0;
  run(state, 2);
  assert.equal(queryByKind(state.store, 'bus').find((b) => b.id === bus.id), undefined);
});

test('despawned bus clears riding state', () => {
  const state = hanauState();
  run(state, 30);
  const bus = queryByKind(state.store, 'bus')[0];
  bus.data.dwellUntilMs = state.timeMs + 5000;
  state.player.position.x = bus.position.x;
  state.player.position.y = bus.position.y;
  tryBoardOrAlight(state, ctx);
  bus.data.seg = bus.data.path.length;
  bus.data.dwellUntilMs = 0;
  run(state, 2);
  assert.equal(state.ridingBusId, null);
});

test('long run: bus count stays bounded over 10 minutes', () => {
  const state = hanauState();
  let max = 0;
  for (let s = 0; s < 600; s++) {
    run(state, 1);
    max = Math.max(max, queryByKind(state.store, 'bus').length);
  }
  assert.ok(max < 60, `max buses ${max}`);
});

test('every line eventually serves a stop', () => {
  const state = hanauState();
  const served = new Set();
  for (let s = 0; s < 240; s++) {
    run(state, 1);
    for (const bus of queryByKind(state.store, 'bus')) {
      if (bus.data.currentStop) served.add(bus.data.ref);
    }
  }
  assert.ok(served.size >= 8, `lines serving stops: ${[...served]}`);
});
