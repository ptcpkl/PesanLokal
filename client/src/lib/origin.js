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

// Invoke from a user gesture. Each retry must ask the browser for a fresh fix.
export async function requestOrigin(geo) {
  if (!geo?.getCurrentPosition) throw new Error('NO_GEOLOCATION');
  const fix = await new Promise((resolve, reject) => {
    geo.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: true, maximumAge: 0, timeout: 12000,
    });
  });
  const start = deviceOrigin(fix);
  if (!geo.watchPosition) start.previewOnly = true;
  return start;
}

export function locationHelp(error) {
  if (error.code === 1) return 'Buka pengaturan situs di browser, pilih Lokasi → Izinkan, lalu tekan Coba lagi. Kamu juga bisa memilih titik tanpa GPS.';
  if (error.message === 'NO_GEOLOCATION') return 'Lokasi perangkat tidak tersedia. Gunakan HTTPS atau pilih titik secara manual.';
  return 'Lokasi perangkat belum tersedia. Coba lagi atau pilih alamat dan pin tanpa GPS.';
}
