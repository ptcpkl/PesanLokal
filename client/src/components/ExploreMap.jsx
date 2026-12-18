import OriginPicker from './map/OriginPicker.jsx';
import { deviceOrigin } from '../lib/origin.js';
import ExploreRail from './map/ExploreRail.jsx';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { MapContainer, Marker, ScaleControl, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import axios from 'axios';
import { motion, AnimatePresence } from 'motion/react';
import { Star, Navigation, X, Search, List, AlertTriangle, ChevronLeft, ChevronRight, Tag, Radar } from 'lucide-react';
import { Utensils, Coffee, ShoppingBag, Wrench, CakeSlice, Shirt, Scissors, Share2, UserRound, Clock3, Bookmark, Banknote, ChevronDown, SlidersHorizontal } from 'lucide-react';
import ProfileMenu from './ProfileMenu.jsx';
import BusinessDetailPanel, { googleTravelMode } from './BusinessDetailPanel.jsx';
import SmartSearchHints from './SmartSearchHints.jsx';
import MapToolbar from './map/MapToolbar.jsx';
import SearchBox, { pushRecent } from './map/SearchBox.jsx';
import { BaseTiles, BusinessMarkers, RouteLayer, FitResults, CAT_STYLE } from './map/MapLayers.jsx';
import { MapControls, LayerPicker, RouteCard, NavigationOverlay, PlacePreview } from './map/MapUI.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { toPlace } from '../lib/businessForm.js';
import { geocodeArea } from '../lib/geocode.js';
import { parseQuery, searchBusinesses, sortLabel } from '../../../shared/smartSearch.mjs';
import { indexRoute, progressAt, travelHeading } from '../lib/navigation.js';
import { fetchRoutes, fmtDistance } from '../lib/routing.js';
import { fetchFavorites, saveFavorite } from '../lib/businessApi.js';
import { openStatus, distanceKm } from '../lib/place.js';

const DEFAULT_CENTER = [-6.2, 106.816666]; // Acuan jarak sebelum lokasi pengguna tersedia.

const CATEGORIES = {
  kuliner: { key: 'kuliner', ...CAT_STYLE.kuliner, accent: CAT_STYLE.kuliner.color },
  jasa: { key: 'jasa', ...CAT_STYLE.jasa, accent: CAT_STYLE.jasa.color },
  toko: { key: 'toko', ...CAT_STYLE.toko, accent: CAT_STYLE.toko.color },
};

const catOf = (key) => CATEGORIES[key] ?? { key, label: key ?? 'Usaha', emoji: '📍', accent: '#4A90D9' };

// titik biru pengguna dengan lingkar akurasi lembut
const userIcon = L.divIcon({
  className: '',
  html: `<div style="width:20px;height:20px;background:#2F7BD8;border:3px solid #fff;border-radius:50%;
    box-shadow:0 0 0 8px rgba(47,123,216,.2),0 2px 6px rgba(15,30,61,.35)"></div>`,
  iconSize: [20, 20],
  iconAnchor: [10, 10],
});
const areaIcon = L.divIcon({
  className: '',
  html: '<div style="width:16px;height:16px;background:#FFC914;border:3px solid #0F1E3D;border-radius:4px;transform:rotate(45deg)"></div>',
  iconSize: [16, 16],
  iconAnchor: [8, 8],
});

const isDesktop = () => window.matchMedia('(min-width: 768px)').matches;

// Desktop panels occupy their own columns. Only the mobile sheet overlaps the map.
function MapFocus({ target, route, panelOpen, sheetVh }) {
  const map = useMap();
  useEffect(() => {
    const left = 40;
    const bottom = panelOpen && !isDesktop() ? Math.round(window.innerHeight * (sheetVh / 100)) + 20 : 40;
    if (route) {
      map.flyToBounds(route.coords, { paddingTopLeft: [left, 90], paddingBottomRight: [70, bottom], duration: 0.6 });
    } else if (target) {
      const z = Math.max(map.getZoom(), 16);
      const pt = map.project([target.latitude, target.longitude], z).add([(40 - left) / 2, (bottom - (isDesktop() ? 40 : 130)) / 2]);
      map.flyTo(map.unproject(pt, z), z, { duration: 0.6 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, route?.coords, panelOpen, sheetVh, map]);
  return null;
}

function FlyToPoint({ point }) {
  const map = useMap();
  useEffect(() => {
    if (point) map.flyTo(point.pos, point.zoom ?? 16, { duration: 0.6 });
  }, [point, map]);
  return null;
}

function MapResize() {
  const map = useMap();
  useEffect(() => {
    const observer = new ResizeObserver(() => map.invalidateSize({ animate: false }));
    observer.observe(map.getContainer());
    return () => observer.disconnect();
  }, [map]);
  return null;
}

// Keep Leaflet's attribution upright, outside the rotating map surface.
function MapCredits({ host }) {
  const map = useMap();
  useEffect(() => {
    const node = map.attributionControl.getContainer();
    const parent = node.parentNode;
    host.current.appendChild(node);
    return () => { parent.appendChild(node); };
  }, [map, host]);
  return null;
}

function FollowPosition({ position, onPause }) {
  const map = useMap();
  const centered = useRef(false);
  useEffect(() => {
    map.on('dragstart', onPause);
    return () => { map.off('dragstart', onPause); };
  }, [map, onPause]);
  useEffect(() => {
    if (!position) {
      centered.current = false;
      return;
    }
    if (!centered.current) {
      map.stop().setView(position, 17, { animate: false });
      centered.current = true;
    } else {
      map.panTo(position, { animate: true, duration: 0.35 });
    }
  }, [map, position]);
  return null;
}

function Stars({ value }) {
  return (
    <span className="inline-flex" aria-hidden="true">
      {[1, 2, 3, 4, 5].map((n) => <Star key={n} size={11} className={n <= Math.round(value) ? 'text-yellow-400 fill-yellow-400' : 'text-blue-300 fill-blue-100'} />)}
    </span>
  );
}

// kartu hasil ala daftar Google Maps: teks kiri, foto kanan, tombol rute
function BusinessListItem({ biz, active, distance, why, rank, onClick, onRoute, onHover }) {
  const st = openStatus(biz.open_hours, biz.is_open);
  const cat = catOf(biz.category);
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onClick}
      onMouseEnter={() => onHover(biz.id)}
      onMouseLeave={() => onHover(null)}
      onFocus={() => onHover(biz.id)}
      onBlur={() => onHover(null)}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick(); } }}
      className={`w-full text-left px-5 py-4 border-b border-slate-200 transition-colors cursor-pointer ${active ? 'bg-slate-100' : 'bg-white hover:bg-slate-50'}`}
    >
      <div className="flex gap-3">
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-base text-slate-900 leading-tight">
            {rank != null && <span className="text-navy-500 font-semibold mr-1">{rank}.</span>}{biz.name}
          </p>
          {biz.price_range?.min != null && <p className="text-[13px] text-slate-600 mt-1">Mulai Rp{Number(biz.price_range.min).toLocaleString('id-ID')}</p>}
          {biz.rating != null && (
            <p className="text-xs text-navy-500 flex items-center gap-1 mt-0.5">
              <span className="text-navy-800">{Number(biz.rating).toFixed(1).replace('.', ',')}</span>
              <Stars value={biz.rating} /> ({biz.reviews ?? 0})
            </p>
          )}
          <p className="text-[13px] text-slate-600 mt-1 line-clamp-2">
            {biz.subcategory ?? cat.label}{distance != null ? ` · ${fmtDistance(distance)}` : ''}{biz.address ? ` · ${biz.address.split(',')[0]}` : ''}
          </p>
          {st && (
            <p className="text-xs mt-0.5">
              <span className={`font-semibold ${st.open ? (st.soon ? 'text-yellow-600' : 'text-success') : 'text-danger'}`}>{st.label}</span>
              {st.detail && <span className="text-navy-500"> · {st.detail}</span>}
            </p>
          )}
          {why?.length > 0 && <p className="text-[11px] font-semibold text-success mt-0.5 truncate">✓ {why.join(' · ')}</p>}
          {biz.promo && (
            <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-bold text-navy-800 bg-yellow-300/60 px-2 py-0.5 rounded-full">
              <Tag size={10} /> {biz.promo}
            </p>
          )}
        </div>
        {(biz.photo || biz.photo_url) && (
          <img src={biz.photo ?? biz.photo_url} alt="" className="size-20 md:size-[86px] rounded-xl object-cover shrink-0 bg-slate-100" loading="lazy" />
        )}
      </div>
      {biz.description && <p className="text-[13px] text-slate-600 mt-2 line-clamp-2">{biz.description}</p>}
      <button
        type="button"
        onKeyDown={e => e.stopPropagation()}
        onClick={(e) => { e.stopPropagation(); onRoute(biz); }}
        className="mt-3 w-full inline-flex justify-center items-center gap-2 bg-cyan-100 hover:bg-cyan-200 text-teal-800 text-[13px] font-semibold px-3 py-2 rounded-full transition-colors"
      >
        <Navigation size={12} /> Petunjuk Arah
      </button>
    </div>
  );
}

export default function ExploreMap({ query, sharedId, setParams }) {
  const { user } = useAuth();
  const active = Boolean(query || sharedId);
  const [businesses, setBusinesses] = useState([]);
  const [businessLoading, setBusinessLoading] = useState(active);
  const [price, setPrice] = useState(0);
  const [rating, setRating] = useState(0);
  const [bounds, setBounds] = useState(null);
  const [autoArea, setAutoArea] = useState(false);
  const [moved, setMoved] = useState(false);
  const mapRef = useRef(null);
  const [filter, setFilter] = useState('semua');
  const [onlyOpen, setOnlyOpen] = useState(false);
  const [onlyPromo, setOnlyPromo] = useState(false);
  const [onlyFav, setOnlyFav] = useState(false);
  const [favoritePlaces, setFavoritePlaces] = useState([]);
  const favorites = useMemo(() => favoritePlaces.map(place => place.id), [favoritePlaces]);
  const [draft, setDraft] = useState(null);
  const [fitTrigger, setFitTrigger] = useState(1);
  const [area, setArea] = useState(null);
  const [areaState, setAreaState] = useState({});
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [loadError, setLoadError] = useState(null);
  const [selected, setSelected] = useState(null);
  const [preview, setPreview] = useState(null);
  const [hoveredId, setHoveredId] = useState(null);
  const [dirIntent, setDirIntent] = useState(false);
  const [panelView, setPanelView] = useState('place');
  const [collapsed, setCollapsed] = useState(false);
  const [nearbyOf, setNearbyOf] = useState(null);
  const [flyPoint, setFlyPoint] = useState(null);
  const [layer, setLayer] = useState('osm');
  const [manual, setManual] = useState(null);
  const [picker, setPicker] = useState(null);
  const [userPos, setUserPos] = useState(DEFAULT_CENTER);
  const [hasPreciseLocation, setHasPreciseLocation] = useState(false);
  const [locating, setLocating] = useState(false);
  const [route, setRoute] = useState(null);
  const [routing, setRouting] = useState(false);
  const [routeMode, setRouteMode] = useState('driving');
  const [routeError, setRouteError] = useState(null);
  const [focusStep, setFocusStep] = useState(null);
  const [navigating, setNavigating] = useState(false);
  const [progress, setProgress] = useState(null);
  const [tracking, setTracking] = useState(false);
  const [heading, setHeading] = useState(null);
  const movement = useRef({ anchor: null, angle: null });
  const credits = useRef(null);
  const positionIcon = useMemo(() => {
    if (!(navigating || tracking) || !Number.isFinite(heading)) return userIcon;
    return L.divIcon({
      className: '', iconSize: [36, 36], iconAnchor: [18, 18],
      html: `<svg viewBox="0 0 36 36" style="transform:rotate(${heading}deg);filter:drop-shadow(0 2px 3px #0F1E3D66)"><path d="M18 2 32 32 18 26 4 32Z" fill="#176AD6" stroke="white" stroke-width="3" stroke-linejoin="round"/></svg>`,
    });
  }, [navigating, tracking, heading]);
  const [navMessage, setNavMessage] = useState('');
  const [following, setFollowing] = useState(true);
  const [previewStep, setPreviewStep] = useState(null);
  const navStep = previewStep ?? progress?.step ?? 0;
  const pauseFollow = useCallback(() => {
    setFollowing(false);
    setTracking(false);
  }, []);
  const lastReroute = useRef(0);
  const [mobileListOpen, setMobileListOpen] = useState(false);
  const [notice, setNotice] = useState(null);
  const routeCtrl = useRef(null);

  const flash = (text) => {
    setNotice(text);
    setTimeout(() => setNotice(null), 3500);
  };

  // A late location fix must not override a search, a shared place or live navigation.
  const locationRequest = useRef(0);
  const initialCenter = useRef(!active);
  const locate = useCallback((fly = false, initial = false) => {
    const request = ++locationRequest.current;
    if (!navigator.geolocation?.getCurrentPosition) {
      if (fly || (initial && initialCenter.current)) flash('Gunakan tombol pin untuk memilih lokasi tanpa GPS.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        if (request !== locationRequest.current) return;
        const { pos, previewOnly } = deviceOrigin(p);
        setManual(null);
        setUserPos(pos);
        setHasPreciseLocation(!previewOnly);
        setLocating(false);
        if (fly || (initial && initialCenter.current)) setFlyPoint({ pos, zoom: 16 });
      },
      (err) => {
        if (request !== locationRequest.current) return;
        setHasPreciseLocation(false);
        setLocating(false);
        if (fly || (initial && initialCenter.current)) {
          flash(err.code === 1 ? 'Tanpa GPS, gunakan tombol pin untuk memilih titik awal.' : 'Lokasi belum bisa dideteksi. Coba lagi di area terbuka.');
          setFitTrigger(n => n + 1);
        }
      },
      { timeout: 12000, enableHighAccuracy: true, maximumAge: 0 }
    );
  }, []);

  useEffect(() => {
    if (active) initialCenter.current = false;
  }, [active]);

  useEffect(() => {
    // Defer one tick so StrictMode's trial mount never starts a second request.
    const timer = setTimeout(() => locate(false, true), 0);
    return () => {
      clearTimeout(timer);
      locationRequest.current++;
    };
  }, [locate]);

  useEffect(() => {
    setFavoritePlaces([]);
    if (!user) return;
    const controller = new AbortController();
    fetchFavorites(controller.signal).then(setFavoritePlaces).catch(() => {});
    return () => controller.abort();
  }, [user]);

  useEffect(() => {
    if (!active) {
      setBusinessLoading(false);
      setBusinesses([]);
      setLoadError(null);
      return;
    }
    const controller = new AbortController();
    setBusinessLoading(true);
    setLoadError(null);
    // The API uses this origin for ordering only. Distances are recalculated below.
    axios.get('/api/businesses', { params: { lat: DEFAULT_CENTER[0], lng: DEFAULT_CENTER[1] }, signal: controller.signal })
      .then(({ data }) => {
        if (!Array.isArray(data)) throw new Error('Respons daftar usaha tidak valid');
        if (!controller.signal.aborted) setBusinesses(data.map(row => toPlace({ ...row, source: 'api' })));
      })
      .catch(error => {
        if (!axios.isCancel(error)) {
          setLoadError('Daftar usaha gagal dimuat. Periksa koneksi lalu coba lagi.');
          flash('Daftar usaha gagal dimuat. Periksa koneksi lalu muat ulang.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setBusinessLoading(false);
      });
    return () => controller.abort();
  }, [active, loadAttempt]);

  useEffect(() => {
    if (!sharedId) return;
    const loaded = businesses.find(b => String(b.id) === sharedId);
    if (loaded) {
      setSelected(current => current?.id === loaded.id ? current : loaded);
      return;
    }
    const controller = new AbortController();
    axios.get(`/api/businesses/${sharedId}`, { signal: controller.signal })
      .then(({ data }) => setSelected(toPlace({ ...data, source: 'api' })))
      .catch(error => { if (!axios.isCancel(error)) flash('Usaha tidak ditemukan atau belum tayang.'); });
    return () => controller.abort();
  }, [sharedId, businesses]);

  const persistFavorite = async (biz, saved) => {
    await saveFavorite(biz.id, saved);
    setFavoritePlaces(current => saved ? [...current.filter(place => place.id !== biz.id), biz] : current.filter(place => place.id !== biz.id));
  };

  const select = (biz, { directions = false } = {}) => {
    if (route && route.bizId !== biz?.id) clearRoute();
    setTracking(false);
    setDraft(null);
    setDirIntent(directions);
    setSelected(biz);
    setPreview(null);
    setCollapsed(false);
    if (biz) setParams((p) => { const n = new URLSearchParams(p); n.set('usaha', String(biz.id)); return n; }, { replace: true });
  };

  const closeDetail = (nextQuery) => {
    clearRoute();
    setDraft(null);
    setSelected(null);
    setDirIntent(false);
    setPanelView('place');
    setParams((p) => {
      const n = new URLSearchParams(p);
      n.delete('usaha');
      if (typeof nextQuery === 'string') {
        if (nextQuery.trim()) n.set('q', nextQuery.trim());
        else n.delete('q');
      }
      return n;
    }, { replace: true });
  };

  // Riwayat konsumen disimpan per akun di browser; membuka detail usaha mencatat kunjungan.
  useEffect(() => {
    if (!selected || user?.account_type !== 'konsumen' || !user?.id) return;
    const key = `pl_visit_history_${user.id}`;
    try {
      const current = JSON.parse(localStorage.getItem(key) || '[]');
      const entry = {
        id: selected.id,
        name: selected.name,
        address: selected.address,
        category: selected.category,
        photo_url: selected.photo_url || selected.photo,
        visited_at: new Date().toISOString(),
      };
      const next = [entry, ...current.filter(item => String(item.id) !== String(selected.id))].slice(0, 30);
      localStorage.setItem(key, JSON.stringify(next));
    } catch { /* Riwayat tidak mengganggu pembukaan detail usaha jika storage diblokir. */ }
  }, [selected, user?.id, user?.account_type]);

  // HP: ketuk pin → kartu ringkas dulu (seperti Google Maps); desktop langsung panel detail
  const onMarker = (biz) => {
    if (isDesktop()) select(biz);
    else {
      setTracking(false);
      if (selected) closeDetail();
      setPreview(biz);
    }
  };

  const getRoute = useCallback(async (biz, mode, chosen = manual) => {
    setTracking(false);
    routeCtrl.current?.abort();
    const ctrl = new AbortController();
    routeCtrl.current = ctrl;
    locationRequest.current++;
    setLocating(false);
    setRouting(true);
    setRoute(null);
    setRouteError(null);
    setFocusStep(null);
    let origin;
    try {
      let start = chosen;
      if (!start) {
        const fix = await new Promise((resolve, reject) => {
          if (!navigator.geolocation?.getCurrentPosition) return reject(new Error('GPS'));
          navigator.geolocation.getCurrentPosition(resolve, reject, {
            enableHighAccuracy: true, maximumAge: 5000, timeout: 10000,
          });
        });
        if (ctrl.signal.aborted) return;
        start = deviceOrigin(fix);
        if (!navigator.geolocation.watchPosition) start.previewOnly = true;
        setManual(null);
        setUserPos(start.pos);
        setHasPreciseLocation(!start.previewOnly);
      }
      origin = start.pos;
      const routes = await fetchRoutes(origin, [biz.latitude, biz.longitude], mode, { signal: ctrl.signal });
      if (ctrl.signal.aborted) return;
      if (!routes) {
        setRoute(null);
        setRouteError({ bizId: biz.id, message: 'Rute tidak ditemukan untuk moda ini. Coba moda lain atau buka Google Maps.' });
        return;
      }
      setRoute({ ...routes[0], origin, start, routes, active: 0, to: biz.name, bizId: biz.id, dest: [biz.latitude, biz.longitude], mode });
    } catch (err) {
      if (ctrl.signal.aborted || err.name === 'AbortError') return;
      setRoute(null);
      if (!origin) {
        setHasPreciseLocation(false);
        setRouteError({ bizId: biz.id, location: true, message: err.code === 1
          ? 'Izin lokasi tidak diberikan. Pilih titik awal untuk melihat rute tanpa GPS.'
          : 'Posisi perangkat belum tersedia. Pilih titik awal di peta atau cari alamat.' });
        return;
      }
      setRouteError({ bizId: biz.id, message: 'Layanan rute sedang tidak tersedia. Gunakan Google Maps sebagai cadangan.' });
    } finally {
      if (routeCtrl.current === ctrl) setRouting(false);
    }
  }, [manual]);

  useEffect(() => () => routeCtrl.current?.abort(), []);

  const pickAlt = (i) => setRoute((r) => (r ? { ...r, ...r.routes[i], active: i } : r));
  const clearRoute = () => { routeCtrl.current?.abort(); setRouting(false); setRouteError(null); setRoute(null); setNavigating(false); setFocusStep(null); };

  const openPicker = (forRoute = false) => {
    const center = mapRef.current.getCenter().wrap();
    setPicker({
      forRoute,
      pos: manual?.pos ?? route?.origin ?? (hasPreciseLocation ? userPos : [center.lat, center.lng]),
    });
  };
  const chooseOrigin = start => {
    initialCenter.current = false;
    locationRequest.current++;
    setLocating(false);
    setTracking(false);
    setManual(start);
    setArea(null);
    setPicker(null);
    if (picker.forRoute && selected) {
      setFlyPoint(null);
      getRoute(selected, routeMode, start);
    } else {
      clearRoute();
      setFlyPoint({ pos: start.pos, zoom: 16 });
    }
  };

  const resumeFollow = () => {
    setPreviewStep(null);
    setFlyPoint(null);
    setFollowing(true);
  };
  const startNav = () => {
    if (!route || routing) return;
    setProgress(null);
    setNavMessage(route.start.previewOnly ? '' : 'Mencari sinyal GPS…');
    movement.current = { anchor: userPos, angle: null };
    setHeading(null);
    lastReroute.current = 0;
    if (route.start.previewOnly) goStep(0);
    else resumeFollow();
    setTracking(false);
    setNavigating(true);
    setPreview(null);
    setMobileListOpen(false);
    setCollapsed(true);
  };
  const exitNav = () => {
    setNavigating(false);
    setCollapsed(false);
    setFlyPoint(null);
    setProgress(null);
    setPreviewStep(null);
  };
  const goStep = (i) => {
    if (!route?.steps[i]) return;
    pauseFollow();
    setPreviewStep(i);
    setFlyPoint({ pos: route.steps[i].at, zoom: 17 });
  };

  useEffect(() => {
    if (navigating && route?.start.previewOnly) return;
    if (!(navigating && route) && !tracking) return;
    if (!navigator.geolocation?.watchPosition) {
      setTracking(false);
      flash('Browser ini tidak mendukung GPS.');
      return;
    }
    locationRequest.current++;
    setLocating(false);
    const index = navigating ? indexRoute(route) : null;
    let previous = null, misses = 0, pending = null, stale, stopped = false;
    const watch = navigator.geolocation.watchPosition(async fix => {
      if (stopped || fix.timestamp < movement.current.timestamp) return;
      clearTimeout(stale);
      if (navigating) stale = setTimeout(() => setNavMessage('Menunggu pembaruan GPS…'), 15000);
      const { latitude, longitude, accuracy } = fix.coords;
      if (accuracy > 65 || Date.now() - fix.timestamp > 15000) {
        if (navigating) setNavMessage('Sinyal GPS lemah. Menunggu posisi akurat…');
        else flash('Sinyal GPS lemah. Menunggu posisi akurat…');
        return;
      }
      const pos = [latitude, longitude];
      setManual(null);
      setUserPos(pos);
      setHasPreciseLocation(true);
      movement.current = travelHeading(movement.current.anchor, fix, movement.current.angle);
      movement.current.timestamp = fix.timestamp;
      setHeading(movement.current.angle);
      if (!navigating) return;
      const current = progressAt(route, index, pos, previous, accuracy);
      setProgress(current);
      if (!current.offRoute) {
        previous = current.offset;
        misses = 0;
        pending?.abort();
        pending = null;
        setNavMessage('');
        if (current.arrived) {
          stopped = true;
          clearTimeout(stale);
          navigator.geolocation.clearWatch(watch);
          resumeFollow();
        }
        return;
      }
      if (pending) return;
      setNavMessage('Di luar rute. Memeriksa posisi…');
      if (++misses < 2 || Date.now() - lastReroute.current < 15000) return;
      lastReroute.current = Date.now();
      const ctrl = new AbortController();
      pending = ctrl;
      setNavMessage('Mencari rute baru…');
      try {
        const routes = await fetchRoutes(pos, route.dest, route.mode, {
          signal: ctrl.signal, alternatives: false,
        });
        if (ctrl.signal.aborted) return;
        if (!routes) throw new Error('Rute tidak tersedia');
        setRoute({ ...route, ...routes[0], origin: pos, routes, active: 0 });
        setProgress(null);
        setNavMessage('Rute diperbarui. Menunggu GPS…');
        resumeFollow();
      } catch {
        if (!ctrl.signal.aborted) setNavMessage('Rute baru belum tersedia. Mencoba lagi saat GPS diperbarui.');
      } finally {
        if (pending === ctrl) pending = null;
      }
    }, error => {
      if (stopped) return;
      clearTimeout(stale);
      const reason = error.code === 1 ? 'Izinkan akses lokasi untuk mengikuti GPS.' : 'Sinyal GPS terputus…';
      if (error.code === 1) setHasPreciseLocation(false);
      if (navigating) setNavMessage(reason);
      else { setTracking(false); flash(reason); }
    }, { enableHighAccuracy: true, maximumAge: 0, timeout: 12000 });
    return () => {
      stopped = true;
      clearTimeout(stale);
      pending?.abort();
      navigator.geolocation.clearWatch(watch);
    };
  }, [navigating, route, tracking]);

  // ── Smart Search ──
  const search = nearbyOf ? '' : query;
  const parsed = useMemo(() => parseQuery(search), [search]);
  const reference = manual?.pos ?? userPos;
  const searchOrigin = area?.pos ?? reference;
  const anchor = useMemo(() => nearbyOf ? [nearbyOf.latitude, nearbyOf.longitude] : searchOrigin, [nearbyOf, searchOrigin]);
  const q = search.trim();
  const sortedBy = q ? sortLabel(parsed) : 'jarak terdekat';

  // "toko sembako di kemang": area yang tidak cocok dengan alamat usaha dijadikan titik acuan jarak
  useEffect(() => {
    const text = parsed.area;
    if (!text) {
      setArea((a) => (a?.source === 'query' ? null : a));
      setAreaState({});
      return undefined;
    }
    if (businessLoading || businesses.some(b => String(b.address ?? '').toLowerCase().includes(text.toLowerCase()))) {
      setArea(a => a?.source === 'query' ? null : a);
      setAreaState({});
      return undefined;
    }
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      setAreaState({ loading: true });
      try {
        const hit = await geocodeArea(text, { signal: ctrl.signal });
        if (hit) {
          setArea({ ...hit, source: 'query' });
          setAreaState({});
          setFitTrigger((n) => n + 1);
        } else setAreaState({ error: `Area "${text}" tidak ditemukan — jarak memakai lokasimu.` });
      } catch (err) {
        if (err.name !== 'AbortError') setAreaState({ error: 'Gagal mencari area. Coba lagi.' });
      }
    }, 600);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [parsed.area, businesses, businessLoading]);

  const applyManualArea = async (text) => {
    setAreaState({ loading: true });
    try {
      const hit = await geocodeArea(text);
      if (!hit) { setAreaState({ error: `Area "${text}" tidak ditemukan.` }); return; }
      setArea({ ...hit, source: 'manual' });
      setAreaState({});
      setFitTrigger((n) => n + 1);
    } catch {
      setAreaState({ error: 'Gagal mencari area. Coba lagi.' });
    }
  };

  // The public catalog already includes all approved places. Search that same
  // snapshot so a distant result never disappears behind the nearby API radius.
  const visible = useMemo(() => {
    if (!q && !nearbyOf) return selected ? [{ biz: selected, dist: distanceKm(anchor, [selected.latitude, selected.longitude]) }] : [];
    const pool = onlyFav ? favoritePlaces : businesses;
    const base = pool.filter((b) => {
      if (price && !(b.price_range?.min != null && Number(b.price_range.min) <= price)) return false;
      if (rating && !(Number(b.rating) >= rating)) return false;
      if (bounds && !bounds.contains([b.latitude, b.longitude])) return false;
      if (filter !== 'semua' && b.category !== filter) return false;
      if (onlyOpen && !openStatus(b.open_hours, b.is_open)?.open) return false;
      if (onlyPromo && !b.promo) return false;
      if (onlyFav && !favorites.includes(b.id)) return false;
      return !(nearbyOf && b.id === nearbyOf.id);
    });
    if (q) return searchBusinesses(base, parsed, anchor, { limit: base.length }).results.map((r) => ({ biz: r.biz, dist: r.dist, why: r.why }));
    return base
      .map((b) => ({ biz: b, dist: distanceKm(anchor, [b.latitude, b.longitude]) }))
      .sort((a, b) => a.dist - b.dist);
  }, [businesses, selected, q, parsed, price, rating, bounds, filter, onlyOpen, onlyPromo, onlyFav, favorites, nearbyOf, anchor, favoritePlaces]);

  const resultPoints = useMemo(() => visible.map((v) => [v.biz.latitude, v.biz.longitude]), [visible]);

  const fitKey = JSON.stringify([fitTrigger, q, price, rating, filter, onlyOpen, onlyPromo, onlyFav]);
  const searchLoading = businessLoading && Boolean(q);

  const submitSearch = (text) => {
    initialCenter.current = false;
    setRating(0);
    setPrice(0);
    setBounds(null);
    setMoved(false);
    const term = text.trim();
    if (term) pushRecent(term);
    setDraft(null);
    setTracking(false);
    setNearbyOf(null);
    setPreview(null);
    setSelected(null);
    setDirIntent(false);
    setPanelView('place');
    setMobileListOpen(false);
    setCollapsed(false);
    setFilter('semua');
    setOnlyOpen(false);
    setOnlyPromo(false);
    setOnlyFav(false);
    setArea(null);
    setFlyPoint(null);
    clearRoute();
    setFitTrigger(n => n + 1);
    setParams(term ? { q: term } : {}, { replace: true });
  };

  const pickPlace = (biz) => {
    clearRoute();
    setMobileListOpen(false);
    select(biz);
  };

  const originLabel = nearbyOf ? `dari ${nearbyOf.name}` : area ? `dari ${area.label}` : manual ? 'dari titik pilihan' : hasPreciseLocation ? 'dari lokasimu' : 'dari titik perkiraan';
  const needsLocation = Boolean(q) && sortedBy === 'jarak terdekat' && !hasPreciseLocation && !manual && !area && !nearbyOf;

  const showNearby = (biz) => {
    setNearbyOf(biz);
    setFilter('semua');
    setDraft(null);
    closeDetail(biz.name);
    setFlyPoint({ pos: [biz.latitude, biz.longitude], zoom: 16 });
    if (!isDesktop()) setMobileListOpen(true);
  };

  const quick = [['Kuliner',Utensils],['Kopi',Coffee],['Toko',ShoppingBag],['Jasa',Wrench],['Jajanan',CakeSlice],['Laundry',Shirt],['Pangkas rambut',Scissors]];
  const icons = { semua: SlidersHorizontal, kuliner: Utensils, toko: ShoppingBag, jasa: Wrench, open: Clock3, promo: Tag, fav: Bookmark };
  const chips = [
    { key: 'semua', label: 'Semua', active: filter === 'semua' && !price && !rating && !bounds && !onlyOpen && !onlyPromo && !onlyFav, onClick: () => { setPrice(0); setRating(0); setBounds(null); setFilter('semua'); setOnlyOpen(false); setOnlyPromo(false); setOnlyFav(false); } },
    ...Object.values(CATEGORIES).map((c) => ({ key: c.key, label: c.label, active: filter === c.key, onClick: () => setFilter((f) => (f === c.key ? 'semua' : c.key)) })),
    { key: 'open', label: 'Buka sekarang', active: onlyOpen, onClick: () => setOnlyOpen((v) => !v) },
    { key: 'promo', label: 'Promo', active: onlyPromo, onClick: () => setOnlyPromo((v) => !v) },
    ...(user ? [{ key: 'fav', label: 'Favoritku', active: onlyFav, onClick: () => setOnlyFav((v) => !v) }] : []),
  ];

  const chipCls = enabled => `shrink-0 inline-flex items-center gap-1.5 h-9 px-3 text-[13px] font-semibold shadow-[0_1px_5px_#12273c40] transition-colors ${active ? 'rounded-lg' : 'rounded-full'} ${enabled ? 'bg-[#007c83] text-white' : 'bg-white hover:bg-slate-100 text-slate-800'}`;

  const searchArea = () => {
    if (selected) closeDetail();
    setBounds(mapRef.current.getBounds());
    setMoved(false);
  };
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !active || navigating) return;
    const dragged = () => {
      if (autoArea) setBounds(map.getBounds());
      else setMoved(true);
    };
    map.on('dragend', dragged);
    return () => { map.off('dragend', dragged); };
  }, [active, autoArea, navigating]);

  const shareResults = async () => {
    const url = new URL(window.location.href);
    if (query) url.searchParams.delete('usaha');
    try {
      if (navigator.share) await navigator.share({ title: 'PesanLokal', url: url.href });
      else { await navigator.clipboard.writeText(url.href); flash('Tautan pencarian disalin'); }
    } catch (err) {
      if (err.name !== 'AbortError') flash('Salin tautan dari bilah alamat browser.');
    }
  };

  const resetFilters = () => submitSearch('');

  const resultList = (onPick) => (
    <>
      {!nearbyOf && (
        <details className="text-xs text-slate-600" open={Boolean(areaState.error)}>
          <summary className="cursor-pointer px-6 pb-2 hover:text-teal-700">Urut {sortedBy} · Atur lokasi</summary>
        <SmartSearchHints
          search={search}
          parsed={parsed}
          sortedBy={sortedBy}
          originLabel={originLabel}
          needsLocation={needsLocation}
          area={area}
          areaState={areaState}
          onLocate={() => locate(true)}
          onArea={applyManualArea}
          onClearArea={() => { setArea(null); setAreaState({}); }}
        />
        </details>
      )}
      {nearbyOf && (
        <div className="flex items-center gap-2 px-4 py-2.5 bg-blue-100 border-b border-blue-200 text-sm">
          <Radar size={15} className="text-info shrink-0" />
          <span className="flex-1 min-w-0 truncate text-navy-700">Di sekitar <b>{nearbyOf.name}</b></span>
          <button type="button" onClick={resetFilters} className="p-1 rounded-full hover:bg-blue-200 text-navy-500" aria-label="Hapus filter sekitar"><X size={14} /></button>
        </div>
      )}
      {!q && businessLoading && businesses.length === 0 && (
        <div className="px-4 py-6 space-y-4" role="status" aria-live="polite" aria-label="Memuat daftar usaha">
          <div className="flex items-center gap-3 px-1 pb-2">
            <span className="relative flex h-9 w-9 items-center justify-center rounded-full bg-yellow-100 text-yellow-600">
              <Search size={17} className="animate-pulse" />
              <span className="absolute inset-0 rounded-full border-2 border-yellow-400/60 border-t-transparent animate-spin" />
            </span>
            <div>
              <p className="text-sm font-bold text-navy-800">Memuat usaha sekitar...</p>
              <p className="text-xs text-navy-500">Mengambil lokasi dan informasi usaha</p>
            </div>
          </div>
          {[0, 1, 2].map((n) => (
            <div key={n} className="flex gap-3 animate-pulse">
              <div className="flex-1 space-y-2 py-1">
                <div className="h-3 w-3/4 rounded-full bg-blue-100" />
                <div className="h-2.5 w-1/2 rounded-full bg-blue-50" />
                <div className="h-2.5 w-2/3 rounded-full bg-blue-50" />
              </div>
              <div className="h-20 w-20 rounded-xl bg-blue-100" />
            </div>
          ))}
        </div>
      )}
      {visible.map(({ biz, dist, why }, i) => (
        <BusinessListItem
          key={biz.id}
          biz={biz}
          distance={dist}
          why={why}
          rank={q ? i + 1 : null}
          active={selected?.id === biz.id}
          onHover={setHoveredId}
          onClick={() => onPick(biz)}
          onRoute={(b) => { onPick(b, true); getRoute(b, routeMode); }}
        />
      ))}
      {q && searchLoading && (
        <div className="px-4 py-6 space-y-4" role="status" aria-live="polite" aria-label="Sedang mencari usaha">
          <div className="flex items-center gap-3 px-1 pb-2">
            <span className="relative flex h-9 w-9 items-center justify-center rounded-full bg-yellow-100 text-yellow-600">
              <Search size={17} className="animate-pulse" />
              <span className="absolute inset-0 rounded-full border-2 border-yellow-400/60 border-t-transparent animate-spin" />
            </span>
            <div>
              <p className="text-sm font-bold text-navy-800">Sedang mencari usaha...</p>
              <p className="text-xs text-navy-500">Menelusuri usaha yang paling cocok untukmu</p>
            </div>
          </div>
          {[0, 1, 2].map((n) => (
            <div key={n} className="flex gap-3 animate-pulse">
              <div className="flex-1 space-y-2 py-1">
                <div className="h-3 w-3/4 rounded-full bg-blue-100" />
                <div className="h-2.5 w-1/2 rounded-full bg-blue-50" />
                <div className="h-2.5 w-2/3 rounded-full bg-blue-50" />
              </div>
              <div className="h-20 w-20 rounded-xl bg-blue-100" />
            </div>
          ))}
        </div>
      )}
      {!businessLoading && loadError && (
        <div className="px-6 py-10 text-center" role="alert">
          <p className="text-sm text-navy-700">{loadError}</p>
          <button type="button" onClick={() => setLoadAttempt(n => n + 1)} className="mt-3 text-xs font-bold text-navy-700 border border-blue-300 hover:bg-blue-50 px-4 py-2 rounded-full transition-colors">Coba lagi</button>
        </div>
      )}
      {!businessLoading && !loadError && visible.length === 0 && (
        <div className="text-center px-6 py-10">
          <p className="text-sm text-navy-700">Tidak ada usaha yang cocok dengan pencarianmu.</p>
          <p className="text-xs text-navy-500 mt-1">Coba kata lain, perluas area, atau hapus filter.</p>
          <button type="button" onClick={resetFilters} className="mt-3 text-xs font-bold text-navy-700 border border-blue-300 hover:bg-blue-50 px-4 py-2 rounded-full transition-colors">Reset pencarian</button>
        </div>
      )}
    </>
  );

  const headingUp = navigating && following;
  const panelOpen = Boolean(selected) && !collapsed && !navigating;
  const sheetVh = panelView === 'directions' ? 50 : 72;
  const externalOrigin = navigating && !route?.start.previewOnly ? userPos : route?.origin;
  const gmapsUrl = route ? `https://www.google.com/maps/dir/?api=1&origin=${externalOrigin[0]},${externalOrigin[1]}&destination=${route.dest[0]},${route.dest[1]}&travelmode=${googleTravelMode(route.mode)}` : '#';
  const showRouteCard = route && !navigating && !routing && (!selected || collapsed || (!isDesktop() && !panelOpen));
  const resultCount = searchLoading && q ? 'Sedang mencari usaha...' : `${visible.length} hasil · urut ${nearbyOf ? `jarak ${originLabel}` : sortedBy}`;

  const searchBox = (variant) => (
    <SearchBox
      value={draft ?? (variant === 'panel' && search ? search : selected?.name || search)}
      onChange={setDraft}
      onBack={selected ? () => closeDetail() : preview ? () => setPreview(null) : active ? resetFilters : undefined}
      onSubmit={submitSearch}
      onPickPlace={pickPlace}
      pool={active ? businesses : []}
      origin={searchOrigin}
      variant={variant}
      placeholder="Cari usaha atau menu"
    />
  );

  return (
    <div className="relative h-dvh w-full font-body flex overflow-hidden">
      {picker && <OriginPicker initial={picker.pos} onCancel={() => setPicker(null)} onPick={chooseOrigin} />}
      {!navigating && <>
        <ExploreRail user={user} favorites={favoritePlaces} onSearch={submitSearch} onPlace={pickPlace} />
        <div className="hidden md:block absolute top-3 right-4 z-[1200]">
          {user ? <ProfileMenu /> : <Link to="/login" aria-label="Masuk" title="Masuk" className="grid place-items-center size-10 rounded-full bg-white text-[#007c83] shadow-md ring-2 ring-[#007c83]"><UserRound size={21}/></Link>}
        </div>
      </>}

      {active && !collapsed && !navigating && (
        <aside aria-label="Hasil pencarian" className={`hidden ${selected ? 'min-[1180px]:flex' : 'md:flex'} flex-col shrink-0 bg-white border-r border-slate-200 z-[1050] w-[min(26rem,36vw)] min-w-[320px] shadow-sm`}>
          <header className="shrink-0 px-3 pt-3">
            {searchBox('panel')}
            <div className="flex items-center justify-between px-3 pt-5 pb-2">
              <h1 className="text-xl font-medium text-slate-900">Hasil <span className="text-sm text-slate-500" aria-live="polite">{businessLoading ? '…' : visible.length}</span></h1>
              <button className="inline-flex items-center gap-2 text-[#007c83] text-sm font-semibold" onClick={shareResults}><Share2 size={16}/>Bagikan</button>
            </div>
          </header>
          <div key={query} className="flex-1 overflow-y-auto overscroll-contain">
            {resultList((b, dir) => select(b, { directions: dir }))}
          </div>
          <label className="flex items-center gap-3 border-t border-slate-200 px-5 py-3 text-sm text-slate-700">
            <input type="checkbox" className="size-4 accent-[#007c83]" checked={autoArea} onChange={e => {
              setAutoArea(e.target.checked);
              if (e.target.checked) searchArea();
              else setBounds(null);
            }} />Perbarui hasil saat peta digeser
          </label>
        </aside>
      )}

      <AnimatePresence>
        {selected && !navigating && (
          <motion.div
            key="panel"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            style={{ '--sheet-h': `min(${sheetVh}dvh, calc(100dvh - 5rem - env(safe-area-inset-top)))` }}
            className={`absolute z-[1150] inset-x-0 bottom-0 h-[var(--sheet-h)] rounded-t-3xl overflow-hidden shadow-2xl shadow-navy-900/30 border-t border-blue-200 transition-[height] duration-300
              md:static md:shrink-0 md:h-auto md:w-[min(25rem,42vw)] md:rounded-3xl md:m-2 md:border md:border-slate-200 md:shadow-md
              ${collapsed ? 'md:hidden' : ''}`}
          >
            <div className="md:hidden absolute top-2 left-1/2 -translate-x-1/2 z-20 w-10 h-1.5 rounded-full bg-white/80 shadow" aria-hidden="true" />
            <BusinessDetailPanel
              key={selected.id}
              biz={selected}
              category={catOf(selected.category)}
              userPos={reference}
              manual={manual}
              onPickOrigin={() => openPicker(true)}
              onGPS={() => getRoute(selected, routeMode, null)}
              hasPreciseLocation={hasPreciseLocation}
              route={route}
              routing={routing}
              routeError={routeError}
              routeMode={routeMode}
              onRouteMode={mode => {
                if (routeMode === mode) return;
                setRouteMode(mode);
                getRoute(selected, mode);
              }}
              onRoute={(biz, mode) => getRoute(biz, mode ?? routeMode)}
              onClearRoute={clearRoute}
              onPickAlt={pickAlt}
              onStartNav={startNav}
              focusStep={focusStep}
              onFocusStep={(i) => { setFocusStep(i); if (route?.steps[i]) setFlyPoint({ pos: route.steps[i].at, zoom: 17 }); }}
              onViewChange={setPanelView}
              onClose={closeDetail}
              onNearby={showNearby}
              isSaved={favoritePlaces.some(place => place.id === selected.id)}
              onSaveFavorite={persistFavorite}
              startInDirections={dirIntent}
            />
          </motion.div>
        )}
      </AnimatePresence>

      <div className="relative flex-1 min-w-0">
        {active && !navigating && (
          <button type="button" onClick={() => setCollapsed(v => !v)}
            className="hidden md:flex absolute left-0 top-1/2 -translate-y-1/2 z-[1160] w-6 h-12 items-center justify-center bg-white rounded-r-lg shadow-md text-slate-700 hover:bg-blue-50"
            aria-label={collapsed ? 'Tampilkan panel samping' : 'Ciutkan panel samping'}>
            {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
          </button>
        )}
        {!navigating && (
          <div className={`absolute inset-x-3 top-[calc(0.75rem+env(safe-area-inset-top))] z-[1190] md:inset-x-auto md:left-4 md:top-4 md:w-[24rem] ${active && !collapsed ? 'md:hidden' : ''}`}>
            {searchBox('floating')}
          </div>
        )}
        {!navigating && !preview && (
          <MapToolbar key={active ? "filters" : "categories"} className={`absolute inset-x-3 top-[calc(4.5rem+env(safe-area-inset-top))] z-[1060] md:right-20 md:top-4 ${!active || selected ? 'hidden md:block' : 'block'} ${!active || collapsed ? 'md:left-[26rem] max-[990px]:md:top-[4.75rem] max-[990px]:md:left-3' : 'md:left-3'}`}>
            {!active ? quick.map(([name, Icon]) => (
              <button key={name} className={chipCls(false)} onClick={() => submitSearch(name)}><Icon size={15}/>{name}</button>
            )) : <>
              {[[price,setPrice,Banknote,'Harga',[[25000,'≤ Rp25 rb'],[50000,'≤ Rp50 rb'],[100000,'≤ Rp100 rb']]], [rating,setRating,Star,'Rating',[[3,'3+'],[4,'4+'],[4.5,'4,5+']]]].map(([value,setValue,Icon,label,options]) => (
                <label key={label} className={chipCls(value > 0)}>
                  <Icon size={15}/><select className="cursor-pointer appearance-none bg-transparent outline-offset-2 field-sizing-content" value={value} aria-label={label}
                    onChange={e => { if (selected) closeDetail(); setValue(Number(e.target.value)); }}>
                    <option className="text-slate-900 bg-white" value="0">{label}</option>
                    {options.map(([key,text]) => <option className="text-slate-900 bg-white" key={key} value={key}>{text}</option>)}
                  </select><ChevronDown size={13}/>
                </label>
              ))}
              {chips.map(c => {
                const Icon = icons[c.key];
                return <button key={c.key} type="button" onClick={() => { if (selected) closeDetail(); c.onClick(); }} aria-pressed={c.active} className={chipCls(c.active)}><Icon size={15}/>{c.label}</button>;
              })}
            </>}
          </MapToolbar>
        )}
        {active && !collapsed && !navigating && !preview && !autoArea && (moved || bounds) && (
          <button onClick={moved ? searchArea : () => setBounds(null)} className="hidden md:flex absolute z-[1050] top-20 left-1/2 -translate-x-1/2 bg-white shadow-md rounded-full px-4 py-2 text-sm items-center gap-2 whitespace-nowrap">
            {moved ? <><Search size={15}/>Telusuri area ini</> : <><X size={15}/>Hapus batas area</>}
          </button>
        )}

        {active && businessLoading && !q && (
          <div className="absolute top-20 left-1/2 -translate-x-1/2 z-[1080] pointer-events-none">
            <div className="flex items-center gap-2.5 rounded-full bg-white/95 border border-blue-100 shadow-lg px-4 py-2.5 text-sm font-semibold text-navy-800">
              <span className="relative flex h-5 w-5 items-center justify-center text-yellow-600">
                <Search size={14} />
                <span className="absolute inset-0 rounded-full border-2 border-yellow-400/70 border-t-transparent animate-spin" />
              </span>
              Memuat usaha di peta...
            </div>
          </div>
        )}
        <div className="absolute inset-0 overflow-hidden">
          {/* A square as wide as the viewport diagonal covers the corners at every bearing. */}
          <div className={headingUp
            ? 'absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 [--side:142vmax] supports-[width:hypot(3px,4px)]:[--side:hypot(100dvw,100dvh)] motion-safe:transition-transform motion-safe:duration-300'
            : 'absolute inset-0'}
            style={headingUp ? {
              width: 'var(--side)', height: 'var(--side)',
              transform: `rotate(${-(heading ?? 0)}deg)`,
            } : undefined}>
            <MapContainer ref={mapRef} center={DEFAULT_CENTER} zoom={15} zoomControl={false} className="h-full w-full" zoomSnap={0.5} wheelPxPerZoomLevel={90}>
              <MapResize />
              {headingUp && <MapCredits host={credits} />}
              <BaseTiles layer={layer} />
              <BusinessMarkers
                items={navigating ? [] : visible}
                context={[]}
                selectedId={selected?.id ?? preview?.id}
                hoveredId={hoveredId}
                favorites={favorites}
                onSelect={onMarker}
                onHover={setHoveredId}
              />
              {!navigating && selected && !visible.some((v) => v.biz.id === selected.id) && (
                <BusinessMarkers items={[{ biz: selected }]} context={[]} selectedId={selected.id} hoveredId={null} favorites={favorites} onSelect={() => {}} onHover={() => {}} />
              )}
              {(navigating || tracking) && <FollowPosition position={following && hasPreciseLocation ? userPos : null} onPause={pauseFollow} />}
              <RouteLayer route={route} navigating={navigating} progress={progress} origin={route?.origin ?? userPos} onPickAlt={pickAlt} focusStep={navigating ? navStep : focusStep} onStep={(i) => (navigating ? goStep(i) : setFocusStep(i))} />
              {area && <Marker position={area.pos} icon={areaIcon} interactive={false} zIndexOffset={-550} title={`Titik acuan: ${area.label}`} />}
              {(manual || route?.start.previewOnly) && <Marker position={manual?.pos ?? route.origin} icon={areaIcon} title="Titik awal rute" interactive={false} zIndexOffset={800} />}
              {!manual && hasPreciseLocation && <Marker position={userPos} icon={positionIcon} title="Lokasi kamu" interactive={false} zIndexOffset={navigating || tracking ? 1500 : -600} />}
              {!navigating && <MapFocus target={selected ?? preview} route={route?.bizId === selected?.id ? route : null} panelOpen={panelOpen || Boolean(preview)} sheetVh={preview ? 36 : sheetVh} />}
              <FlyToPoint point={flyPoint} />
              <FitResults
                trigger={bounds || sharedId || selected || navigating || nearbyOf || businessLoading ? null : fitKey}
                points={area ? [...resultPoints, area.pos] : resultPoints}
                padding={{ paddingTopLeft: [isDesktop() && !collapsed ? 40 : 30, isDesktop() ? 80 : 170], paddingBottomRight: [70, 60] }}
              />
              {!navigating && <ScaleControl position="bottomright" imperial={false} />}
              {!navigating && !preview && (!panelOpen || isDesktop()) && (
                <MapControls
                  onPickOrigin={() => openPicker(panelView === 'directions' && !!selected)}
                  manual={manual}
                  onLocate={() => {
                    if (route?.start.previewOnly && selected) { getRoute(selected, routeMode, null); return; }
                    setFollowing(true);
                    setFlyPoint(null);
                    movement.current = { anchor: null, angle: null };
                    setHeading(null);
                    setTracking(on => !on);
                  }}
                  locating={locating}
                  following={tracking}
                  canFit={visible.length > 0 && !selected && !nearbyOf}
                  onFitResults={() => { setBounds(null); setMoved(false); setFitTrigger(n => n + 1); }}
                />
              )}
            </MapContainer>
          </div>
          <div ref={credits} className="absolute bottom-0 right-0 z-[1000] bg-white/90 text-[10px] text-navy-800" />
        </div>

        {!preview && !navigating && <div className={active && !selected ? 'block' : 'hidden md:block'}><LayerPicker layer={layer} onChange={setLayer} /></div>}

        {active && !preview && !selected && !navigating && (
          <button
            type="button"
            onClick={() => loadError ? setLoadAttempt(n => n + 1) : setMobileListOpen(true)}
            className="md:hidden absolute bottom-6 left-24 z-[1000] flex items-center gap-1.5 bg-white text-navy-800 text-sm font-semibold px-4 py-3 rounded-full shadow-lg shadow-navy-900/25"
          >
            <List size={16} /> {businessLoading ? 'Memuat…' : loadError ? 'Coba lagi' : visible.length ? `Daftar (${visible.length})` : 'Tidak ada hasil'}
          </button>
        )}

        {/* ringkasan rute saat panel ditutup/diciutkan */}
        <AnimatePresence>
          {showRouteCard && (
            <div className="absolute bottom-24 md:bottom-6 left-1/2 -translate-x-1/2 z-[1100]">
              <RouteCard route={route} onPickAlt={pickAlt} onStart={startNav} onClose={clearRoute} gmapsUrl={gmapsUrl} />
            </div>
          )}
        </AnimatePresence>

        {navigating && route && (
          <NavigationOverlay route={route} step={navStep} onStep={goStep} onExit={exitNav} progress={progress} message={navMessage} preview={previewStep !== null} following={following} onResume={resumeFollow} gmapsUrl={gmapsUrl} />
        )}

        <AnimatePresence>
          {preview && !selected && !navigating && (
            <PlacePreview
              key={preview.id}
              biz={preview}
              dist={distanceKm(reference, [preview.latitude, preview.longitude])}
              category={catOf(preview.category)}
              onDetail={() => select(preview)}
              onRoute={() => { select(preview, { directions: true }); getRoute(preview, routeMode); }}
              onClose={() => setPreview(null)}
            />
          )}
        </AnimatePresence>

        <AnimatePresence>
          {notice && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              role="status"
              className="absolute bottom-24 left-1/2 -translate-x-1/2 z-[1300] max-w-sm bg-navy-800 text-blue-50 text-sm px-4 py-3 rounded-xl shadow-xl flex items-start gap-2"
            >
              <AlertTriangle size={15} className="text-yellow-500 shrink-0 mt-0.5" /> {notice}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* ── Daftar hasil (HP) ── */}
      <AnimatePresence>
        {mobileListOpen && !navigating && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="md:hidden absolute inset-0 z-[1200] bg-navy-900/45"
            onClick={() => setMobileListOpen(false)}
          >
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ duration: 0.25, ease: 'easeOut' }}
              onClick={(e) => e.stopPropagation()}
              className="absolute bottom-0 left-0 right-0 max-h-[78dvh] pb-[env(safe-area-inset-bottom)] flex flex-col bg-white rounded-t-3xl"
            >
              <div className="px-4 pt-3 pb-3 border-b border-blue-200 space-y-2">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-heading font-bold text-sm text-navy-800">{resultCount}</p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button type="button" onClick={() => { setMobileListOpen(false); setFitTrigger((n) => n + 1); }} className="text-xs font-bold text-info px-2.5 py-1.5 rounded-full hover:bg-blue-100">Lihat di peta</button>
                    <button type="button" onClick={() => setMobileListOpen(false)} className="p-2 rounded-full hover:bg-blue-100 text-navy-500" aria-label="Tutup daftar usaha">
                      <X size={18} />
                    </button>
                  </div>
                </div>
              </div>
              <div className="overflow-y-auto">
                {resultList((b, dir) => { select(b, { directions: dir }); setMobileListOpen(false); })}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
