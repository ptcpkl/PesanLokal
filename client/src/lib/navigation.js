import { distanceKm } from './place.js';

const meters = (a, b) => distanceKm(a, b) * 1000;

// OSRM's full geometry and its steps share the same ordered road vertices.
export function indexRoute(route) {
  const { coords, steps } = route;
  const lengths = [0];
  for (let i = 1; i < coords.length; i++) {
    lengths.push(lengths[i - 1] + meters(coords[i - 1], coords[i]));
  }
  let vertex = 0;
  const turns = steps.map(step => {
    const offset = lengths[Math.min(vertex, lengths.length - 1)];
    vertex += step.segments;
    return step.type === 'arrive' ? lengths.at(-1) : offset;
  });
  return { lengths, turns, total: lengths.at(-1) };
}

// Project the GPS fix onto the polyline in a local tangent plane. Prefer
// continuity near crossings, without jumping ahead to a later loop.
export function progressAt(route, index, pos, previous = null, accuracy = 0) {
  const { lengths, turns, total } = index;
  const { coords, dest } = route;
  const scale = Math.cos(pos[0] * Math.PI / 180);
  let best = null;
  for (let i = 1; i < coords.length; i++) {
    const a = coords[i - 1], b = coords[i];
    const x = (b[1] - a[1]) * scale, y = b[0] - a[0];
    const dot = (pos[1] - a[1]) * scale * x + (pos[0] - a[0]) * y;
    const t = Math.min(1, Math.max(0, dot / (x * x + y * y || 1)));
    const point = [a[0] + t * y, a[1] + t * (b[1] - a[1])];
    const offset = lengths[i - 1] + t * (lengths[i] - lengths[i - 1]);
    const gap = meters(pos, point);
    const score = gap + (previous == null ? 0 : Math.min(28, Math.abs(offset - previous) * 0.08));
    if (!best || score < best.score) best = { score, gap, offset, point, segment: i };
  }
  const toPin = meters(pos, dest);
  const arrived = toPin <= 20 && accuracy <= 30;
  const lastMeters = !arrived && total - best.offset < 25 &&
    toPin <= meters(coords.at(-1), dest) + 35 && meters(coords.at(-1), dest) > 20;
  const offRoute = !arrived && !lastMeters && best.gap > Math.max(40, accuracy * 1.5);
  const step = turns.findIndex(offset => offset > best.offset + 5);
  const next = arrived || step < 0 ? turns.length - 1 : step;
  const left = Math.max(0, total - best.offset);
  const fraction = total > 0 ? left / total : 0;
  return {
    ...best, arrived, offRoute, lastMeters, step: next,
    toTurn: (lastMeters ? toPin : Math.max(0, turns[next] - best.offset)) / 1000,
    km: arrived ? 0 : lastMeters ? toPin / 1000 : route.km * fraction,
    min: arrived ? 0 : Math.max(1, Math.round(route.min * fraction)),
  };
}

// Keep angles continuous across north so a 359° → 1° turn only moves 2°.
export function travelHeading(anchor, fix, previous) {
  const { latitude, longitude, heading, speed, accuracy } = fix.coords;
  const point = [latitude, longitude];
  const moved = anchor ? meters(anchor, point) : 0;
  const reliable = moved >= Math.max(4, accuracy * 0.75);
  let bearing;
  if (speed !== 0 && Number.isFinite(heading) && heading >= 0 && heading < 360) {
    bearing = heading;
  } else if (reliable && speed !== 0) {
    const east = (longitude - anchor[1]) * Math.cos(latitude * Math.PI / 180);
    bearing = Math.atan2(east, latitude - anchor[0]) * 180 / Math.PI;
  }
  if (bearing == null) return { anchor: !anchor || speed === 0 ? point : anchor, angle: previous };
  const delta = ((bearing - (previous ?? 0) + 540) % 360 + 360) % 360 - 180;
  return {
    anchor: !anchor || reliable ? point : anchor,
    angle: previous != null && Math.abs(delta) < 3
      ? previous : (previous ?? 0) + delta,
  };
}
