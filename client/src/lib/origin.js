// Coordinates entered in the Indonesian map search use latitude first.
export function parsePoint(text) {
  const match = text.trim().match(/^([+-]?\d+(?:\.\d+)?)\s*[,;]\s*([+-]?\d+(?:\.\d+)?)$/);
  if (!match) return null;
  const pos = [Number(match[1]), Number(match[2])];
  if (Math.abs(pos[0]) > 90 || Math.abs(pos[1]) > 180) throw new RangeError('Koordinat di luar batas.');
  return pos;
}

export function deviceOrigin(fix) {
  const { latitude, longitude, accuracy } = fix.coords;
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude) ||
      Math.abs(latitude) > 90 || Math.abs(longitude) > 180) throw new Error('Posisi tidak tersedia');
  const precise = Number.isFinite(accuracy) && accuracy >= 0 && accuracy <= 65;
  const radius = Number.isFinite(accuracy) && accuracy > 65
    ? ' ±' + Math.ceil(accuracy).toLocaleString('id-ID') + ' m' : '';
  return {
    pos: [latitude, longitude],
    label: precise ? 'Lokasi kamu' : 'Perkiraan perangkat' + radius,
    previewOnly: !precise,
  };
}
