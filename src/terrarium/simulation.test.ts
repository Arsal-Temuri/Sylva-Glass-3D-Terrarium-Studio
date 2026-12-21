import test from 'node:test';
import assert from 'node:assert/strict';
import {
  VESSEL_SOIL_RADIUS,
  WATER_BASIN_CENTER,
  WATER_LEVEL_Y,
  addItemToLayout,
  clampToVessel,
  computeSunState,
  createDefaultStudioState,
  createStarterItems,
  deserializeStudioState,
  formatClockHour,
  removeItemFromLayout,
  seededRandom,
  serializeStudioState,
  terrainHeightAt,
  updateItemInLayout,
} from './simulation';

test('seededRandom is deterministic for the same seed', () => {
  const a = seededRandom(4242);
  const b = seededRandom(4242);
  for (let i = 0; i < 8; i++) {
    assert.equal(a(), b());
  }
});

test('terrainHeightAt produces higher back-left mound than front-right water basin', () => {
  const moundY = terrainHeightAt(-0.68, -0.52);
  const basinY = terrainHeightAt(WATER_BASIN_CENTER.x, WATER_BASIN_CENTER.z);
  assert.ok(moundY > 0.85, `Expected mound > 0.85, got ${moundY}`);
  assert.ok(basinY < WATER_LEVEL_Y, `Expected basin ${basinY} below water level ${WATER_LEVEL_Y}`);
  assert.ok(moundY - basinY > 0.3, 'Terrain should have clear topographical relief');
});

test('clampToVessel keeps out-of-bounds placements safely inside each vessel shape', () => {
  for (const vessel of ['dome', 'geodesic', 'cylinder'] as const) {
    const clamped = clampToVessel(10, -8, vessel, 0.35);
    const dist = Math.hypot(clamped.x, clamped.z);
    assert.ok(dist < VESSEL_SOIL_RADIUS, `Dist ${dist} exceeded vessel radius for ${vessel}`);
    assert.ok(dist > 1.2, `Clamped point should sit near inner boundary, got ${dist}`);
  }
});

test('computeSunState shifts sun altitude, temperature, and labels across time of day', () => {
  const dawn = computeSunState(6.75, 0, 0);
  const midday = computeSunState(12.5, 0, 0);
  const golden = computeSunState(17.5, 0, 0);
  const night = computeSunState(22.0, 0, 0);

  assert.equal(formatClockHour(12.5), '12:30 PM');
  assert.equal(dawn.phaseLabel, 'Dawn');
  assert.equal(midday.phaseLabel, 'Midday');
  assert.equal(golden.phaseLabel, 'Golden Hour');
  assert.equal(night.isNight, true);

  assert.ok(midday.sunPosition[1] > dawn.sunPosition[1], 'Midday sun must be higher than dawn');
  assert.ok(midday.sunIntensity > night.sunIntensity, 'Midday must be brighter than night');
  assert.ok(golden.sunColor.r > golden.sunColor.b, 'Golden hour light must be warm');
  assert.ok(night.sunColor.b > night.sunColor.r, 'Moonlight must be cool');

  const mistyMidday = computeSunState(12.5, 0.9, 0.8);
  assert.ok(mistyMidday.fogDensity > midday.fogDensity, 'Mist and rain increase fog density');
  assert.ok(mistyMidday.sunIntensity < midday.sunIntensity, 'Rain softly damps direct sunlight');
});

test('layout CRUD operations add, clamp, scale, rotate, and remove specimens cleanly', () => {
  const initial = createStarterItems();
  assert.ok(initial.length >= 10, 'Starter composition should include rich botanical arrangement');

  const { items: withNew, added } = addItemToLayout(initial, 'dome', 'fern', 5, 5, 1, 9001);
  assert.equal(withNew.length, initial.length + 1);
  assert.ok(Math.hypot(added.x, added.z) < VESSEL_SOIL_RADIUS);

  const updated = updateItemInLayout(withNew, 'dome', added.id, {
    scale: 2.5, // should clamp to 1.65
    rotation: Math.PI / 2,
    variant: 4, // wraps to 1
  });
  const target = updated.find((i) => i.id === added.id)!;
  assert.equal(target.scale, 1.65);
  assert.equal(target.rotation, Math.PI / 2);
  assert.equal(target.variant, 1);

  const afterRemove = removeItemFromLayout(updated, added.id);
  assert.equal(afterRemove.length, initial.length);
});

test('serializeStudioState and deserializeStudioState round-trip safely and handle malformed input', () => {
  const state = createDefaultStudioState();
  state.vessel = 'geodesic';
  state.atmosphere = { timeOfDay: 17.5, mist: 0.72, rain: 0.55 };

  const restored = deserializeStudioState(serializeStudioState(state));
  assert.equal(restored.vessel, 'geodesic');
  assert.equal(restored.items.length, state.items.length);
  assert.equal(restored.atmosphere.mist, 0.72);
  assert.equal(restored.atmosphere.rain, 0.55);

  const fallback = deserializeStudioState('{broken json');
  assert.equal(fallback.vessel, 'dome');
  assert.ok(fallback.items.length > 0);
});
