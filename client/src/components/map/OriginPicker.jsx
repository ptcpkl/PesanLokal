import { useEffect, useRef, useState } from 'react';
import { MapContainer, useMapEvents } from 'react-leaflet';
import { LocateFixed, MapPin, Search, X } from 'lucide-react';
import { BaseTiles } from './MapLayers.jsx';
import { geocodeArea } from '../../lib/geocode.js';
import { parsePoint } from '../../lib/origin.js';

function PickCenter({ onChange }) {
  const map = useMapEvents({
    click(e) { map.panTo(e.latlng, { animate: false }); },
    moveend() {
      const { lat, lng } = map.getCenter().wrap();
      onChange([+lat.toFixed(6), +lng.toFixed(6)]);
    },
  });
  useEffect(() => {
    const resize = new ResizeObserver(() => map.invalidateSize({ animate: false }));
    resize.observe(map.getContainer());
    return () => resize.disconnect();
  }, [map]);
  return null;
}

export default function OriginPicker({ initial, onCancel, onPick, onGPS }) {
  const dialog = useRef(null);
  const map = useRef(null);
  const request = useRef(null);
  const [pos, setPos] = useState(initial);
  const [query, setQuery] = useState('');
  const [hit, setHit] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    const el = dialog.current;
    el.showModal();
    return () => { request.current?.abort(); request.current = null; el.close(); };
  }, []);

  const search = async e => {
    e.preventDefault();
    const text = query.trim();
    if (!text) return;
    request.current?.abort();
    const ctrl = new AbortController();
    const timeout = setTimeout(() => ctrl.abort(), 10000);
    request.current = ctrl;
    setLoading(true);
    setError('');
    try {
      const point = parsePoint(text);
      const result = point ? { pos: point } : await geocodeArea(text, { signal: ctrl.signal });
      if (ctrl.signal.aborted) return;
      if (!result) return setError('Alamat tidak ditemukan. Tambahkan nama kota atau geser peta.');
      setQuery('');
      setHit(result);
      setPos(result.pos);
      map.current.setView(result.pos, 16, { animate: false });
    } catch (err) {
      if (request.current === ctrl) setError(err instanceof RangeError ? err.message : 'Pencarian alamat gagal. Ketuk peta atau masukkan koordinat.');
    } finally {
      clearTimeout(timeout);
      if (request.current === ctrl) setLoading(false);
    }
  };
  const label = hit && Math.abs(pos[0] - hit.pos[0]) < 0.00001 &&
    Math.abs(pos[1] - hit.pos[1]) < 0.00001 ? hit.label : null;
  const coords = pos.map(n => n.toFixed(5)).join(', ');

  return (
    <dialog ref={dialog} aria-label="Pilih titik awal" onCancel={onCancel}
      className="m-auto w-[min(32rem,95vw)] max-h-[92dvh] overflow-y-auto rounded-3xl bg-white text-navy-800 shadow-2xl backdrop:bg-slate-950/45">
      <header className="flex items-center justify-between pl-5 pr-2 pt-2">
        <h2 className="font-heading font-bold text-lg">Pilih titik awal</h2>
        <button type="button" aria-label="Batal" onClick={onCancel} className="p-3"><X size={20}/></button>
      </header>
      <p className="text-sm px-5 text-slate-600">Tanpa GPS, isi alamat atau geser peta sampai pin berada di titik awalmu.</p>
      <form className="m-3 flex rounded-full border border-slate-300 focus-within:ring-2 focus-within:ring-teal-600 p-1" onSubmit={search}>
        <input type="search" aria-label="Alamat atau koordinat" placeholder="Alamat, kota atau koordinat" value={query}
          className="min-w-0 flex-1 px-3 text-base outline-none" onChange={e => {
            request.current?.abort();
            request.current = null;
            setLoading(false);
            setError('');
            setQuery(e.target.value);
          }} />
        <button type="submit" aria-label="Cari titik awal" disabled={loading || !query.trim()} className="rounded-full size-10 grid place-items-center bg-teal-700 text-white disabled:bg-slate-400"><Search size={18}/></button>
      </form>
      {onGPS && <button type="button" onClick={onGPS} aria-label="Gunakan lokasi perangkat"
        className="mx-4 mb-3 flex items-center gap-2 rounded-full bg-teal-50 px-4 py-3 text-sm font-semibold text-teal-800 hover:bg-teal-100">
        <LocateFixed size={17}/> Gunakan lokasi perangkat (GPS)
      </button>}
      {error && <p role="alert" className="text-sm px-4 pb-2 text-danger">{error}</p>}
      <div className="relative h-[clamp(10rem,40dvh,22rem)]">
        <MapContainer ref={map} center={initial} zoom={14} className="h-full w-full">
          <BaseTiles layer="osm" />
          <PickCenter onChange={point => {
            setPos(point);
            if (!loading) { setQuery(''); setError(''); }
          }} />
        </MapContainer>
        <MapPin size={38} className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-full z-[1100] pointer-events-none fill-teal-700 text-white drop-shadow-md" />
      </div>
      <footer className="p-4">
        <p className="truncate text-sm font-semibold" aria-live="polite">{loading ? 'Mencari alamat…' : label ? hit.detail : 'Titik pada peta'}</p>
        <p className="text-xs text-slate-600 mt-1">{coords}</p>
        <button type="button" disabled={loading} className="w-full rounded-full bg-teal-700 py-3 text-white font-bold mt-3 disabled:opacity-50"
          onClick={e => query.trim() ? search(e) : onPick({ pos, label: label || coords, previewOnly: true })}>{query.trim() ? 'Cari di peta' : 'Gunakan titik ini'}</button>
      </footer>
    </dialog>
  );
}
