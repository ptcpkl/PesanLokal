import test from 'node:test';
import assert from 'node:assert/strict';
import { deviceOrigin, parsePoint } from '../src/lib/origin.js';
import { fetchRoutes } from '../src/lib/routing.js';

test('latitude first, negative coordinates, address and invalid range', () => {
  assert.deepEqual(parsePoint(' -6.6000, 106.8 '), [-6.6, 106.8]);
  assert.deepEqual(parsePoint('0;0'), [0, 0]);
  assert.equal(parsePoint('Jl. Pemuda, Semarang'), null);
  assert.throws(() => parsePoint('120, 190'), RangeError);
});

test('imprecise fixes allow route previews only', () => {
  const fix = accuracy => deviceOrigin({ coords: { latitude: -6, longitude: 107, accuracy } });
  assert.equal(fix(65).previewOnly, false);
  for (const value of [66, 1200, null, -2, undefined]) {
    assert.equal(fix(value).previewOnly, true);
    assert.deepEqual(fix(value).pos, [-6,107]);
  }
  assert.throws(() => deviceOrigin({ coords: { latitude: NaN, longitude: 107 } }));
});

test('cancelling an obsolete request skips the fallback server', async t => {
  const c = new AbortController();
  const fetch = t.mock.method(globalThis, 'fetch', async (url, {signal}) => {
    assert.match(url, /106.8,-6.6;106.81,-6.59/);
    c.abort();
    assert.equal(signal.aborted, true);
    throw new DOMException('Dibatalkan', 'AbortError');
  });
  await assert.rejects(fetchRoutes([-6.6,106.8],[-6.59,106.81],'driving',{signal:c.signal}), { name:'AbortError' });
  assert.equal(fetch.mock.callCount(), 1);
});
