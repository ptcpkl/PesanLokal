import test from 'node:test';
import assert from 'node:assert/strict';
import { indexRoute, progressAt, travelHeading } from '../src/lib/navigation.js';

const route = {
  coords: [[0, 0], [0, .005], [.005, .005], [.005, .01]],
  dest: [.005, .01], km: 1.67, min: 9,
  steps: [{ type: 'depart', segments: 2 }, { type: 'turn', segments: 1 }, { type: 'arrive', segments: 0 }],
};
const index = indexRoute(route);

test('jarak belokan mengikuti lengkungan jalan', () => {
  const first = progressAt(route, index, [0, 0]);
  assert.equal(first.step, 1);
  assert.ok(first.toTurn > 1.10 && first.toTurn < 1.12);
  const mid = progressAt(route, index, [.002, .005]);
  assert.ok(mid.toTurn < .34 && mid.min < first.min);
});

test('GPS yang melompati belokan langsung memilih langkah berikutnya', () => {
  const current = progressAt(route, index, [.005, .007]);
  assert.equal(current.step, 2);
  assert.equal(current.arrived, false);
  assert.ok(current.km < .35);
});

test('toleransi keluar jalur mengikuti akurasi GPS', () => {
  const pos = [0.0005, .002];
  assert.equal(progressAt(route, index, pos, null, 5).offRoute, true);
  assert.equal(progressAt(route, index, pos, null, 45).offRoute, false);
});

test('akhir jalan belum tentu pin usaha', () => {
  const current = progressAt({ ...route, dest: [.005, .011] }, index, route.dest);
  assert.equal(current.lastMeters, true);
  assert.equal(current.arrived, false);
  assert.ok(current.km > .1);
});

test('sampai dekat pin dengan GPS akurat mengakhiri hitung mundur', () => {
  assert.equal(progressAt(route, index, route.dest, null, 60).arrived, false);
  const current = progressAt(route, index, route.dest, null, 5);
  assert.equal(current.arrived, true);
  assert.equal(current.km, 0);
  assert.equal(current.min, 0);
});

test('segmen dengan dua titik identik tidak menghasilkan NaN', () => {
  const same = { ...route, coords: [route.dest, route.dest] };
  assert.equal(progressAt(same, indexRoute(same), route.dest).offset, 0);
});

test('heading follows the shortest turn and ignores stationary GPS noise', () => {
  const fix = (heading, speed = 1) => ({ coords: { latitude: 0, longitude: 0, accuracy: 5, heading, speed } });
  assert.equal(travelHeading(null, fix(1), 357).angle, 361);
  assert.equal(travelHeading(null, fix(358), 2).angle, -2);
  assert.equal(travelHeading(null, fix(177, 0), 90).angle, 90);
  assert.equal(travelHeading(null, fix(91), 90).angle, 90);
});

test('without a course sensor, accumulate movement and reject small fixes', () => {
  const move = (longitude, accuracy = 5) => ({ coords: { latitude: 0, longitude, accuracy, heading: null } });
  const start = travelHeading(null, move(0), null);
  const noise = travelHeading(start.anchor, move(.00001), start.angle);
  assert.equal(noise.angle, null);
  assert.equal(travelHeading(noise.anchor, move(.0001), null).angle, 90);
  assert.equal(travelHeading(noise.anchor, move(.0001, 50), null).angle, null);
});
