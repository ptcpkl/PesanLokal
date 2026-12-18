import BrandLogo from '../components/BrandLogo.jsx';
import { useEffect, useState, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, useScroll, useTransform, AnimatePresence, useMotionValueEvent } from 'motion/react';
import {
  MapPin, Search, Store, ArrowRight, Star, BadgeCheck, Clock,
  Phone, ChevronRight, Wallet, MousePointer2, Bell, Tag, Info,
  ChefHat, CupSoda, Wheat, Hammer, Scissors, WashingMachine, Cookie, Shirt,
  Leaf, Flame, Citrus, X, LayoutGrid, LogOut, Sparkles, Menu, UserRound,
} from 'lucide-react';
import { useAuth, useBusinessStatus } from '../context/AuthContext.jsx';
import { scrollReveal } from '../lib/scrollReveal.js';
import { gsap, ScrollTrigger, useGSAP, splitLines, useMagnetic, useScrollChoreography, prefersReducedMotion, EASE_OUT } from '../lib/gsap.js';
import { fetchNearbyPlaces, toCard } from '../lib/placeCards.js';
import SectionTag from '../components/landing/SectionTag.jsx';
import TrendingSection from '../components/landing/TrendingSection.jsx';
import PersonalizedPromoSection from '../components/landing/PersonalizedPromoSection.jsx';
import JourneySection from '../components/landing/JourneySection.jsx';
import PhotoStory from '../components/landing/PhotoStory.jsx';
import TrustSection from '../components/landing/TrustSection.jsx';
import SiteFooter from '../components/landing/SiteFooter.jsx';
import { SUGGESTIONS } from '../../../shared/smartSearch.mjs';
import { fetchConsumerNotifications } from '../lib/businessApi.js';

const MotionLink = motion.create(Link);

const IMG = (id, w = 640) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${w}&q=70`;

const PHOTOS = {
  warung: IMG('photo-1555396273-367ea4eb4db5'),          // kedai makan / food counter
  sate: IMG('photo-1529563021893-cc83c992d75d'),         // sate bakar
  nasi: IMG('photo-1512058564366-18510be2db19'),         // nasi + lauk
  kopi: IMG('photo-1509042239860-f550ce710b93'),         // kopi
  pasar: IMG('photo-1542838132-92c53300491e'),           // toko sembako / pasar
  laundry: IMG('photo-1545173168-9f1947eebb7f'),         // laundry
  mie: IMG('photo-1555126634-323283e090fa'),             // mie
  kue: IMG('photo-1578985545062-69928b1d9587'),          // kue
};

const CATEGORIES = [
  { icon: ChefHat, label: 'Warung Makan', grad: 'from-red-400 to-red-600' },
  { icon: CupSoda, label: 'Kopi & Minuman', grad: 'from-amber-500 to-amber-700' },
  { icon: Wheat, label: 'Sembako', grad: 'from-emerald-500 to-emerald-700' },
  { icon: Hammer, label: 'Servis & Jasa', grad: 'from-navy-600 to-navy-900' },
  { icon: Scissors, label: 'Pangkas Rambut', grad: 'from-info to-navy-700' },
  { icon: WashingMachine, label: 'Laundry', grad: 'from-sky-400 to-sky-600' },
  { icon: Cookie, label: 'Kue & Snack', grad: 'from-pink-400 to-rose-600' },
  { icon: Shirt, label: 'Jahit', grad: 'from-purple-500 to-purple-700' },
];

const popularity = (b) => (b.rating ?? 0) * b.reviews;

// cerita demo peta: tiga langkah yang dijalankan mengikuti scroll
const DEMO_STEPS = [
  { t: 'Cari', d: 'Ketik apa yang kamu butuhkan.' },
  { t: 'Pilih', d: 'Usaha terdekat muncul di peta.' },
  { t: 'Ikuti rutenya', d: 'Jalan kaki atau motor, langsung sampai.' },
];
// pengisi pratinjau bila usaha tayang di database masih sedikit
const DEMO_FILL = [
  { id: 'd1', name: 'Kopi Kampung Senja', rating: 4.6, dist: '350 m' },
  { id: 'd2', name: 'Laundry Kilat 24', rating: 4.6, dist: '700 m' },
  { id: 'd3', name: 'Toko Sembako Berkah', rating: 4.7, dist: '1,1 km' },
  { id: 'd4', name: 'Bakso Mas Gondrong', rating: 4.5, dist: '1,4 km' },
];
const DEMO_PINS = [
  { l: '76%', t: '27%', main: true },
  { l: '38%', t: '44%' },
  { l: '58%', t: '62%' },
  { l: '88%', t: '56%' },
];

const NAV_LINKS = [
  { to: '/explore', label: 'Peta Usaha' },
  { href: '#kategori', label: 'Kategori' },
  { href: '#promo', label: 'Lagi Rame' },
  { href: '#daftar', label: 'Untuk Pemilik Usaha' },
];

// muncul setiap kali masuk layar, mengikuti arah gulir (atas/bawah)
const reveal = scrollReveal(0.2);

// hero selalu di viewport awal — animate langsung agar tak bergantung IntersectionObserver
const hero = (delay = 0) => ({
  initial: { opacity: 0, y: 16 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.45, ease: 'easeOut', delay },
});

export default function Landing() {
  const [activeSection, setActiveSection] = useState('');
  useEffect(() => {
    const update = () => {
      const current = NAV_LINKS.find(({ href }) => {
        if (!href) return false;
        const rect = document.querySelector(href)?.getBoundingClientRect();
        const marker = Math.min(innerHeight * 0.35, 260);
        return rect && rect.top <= marker && rect.bottom > marker;
      });
      setActiveSection(current?.href || '');
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, []);
  const { user, logout } = useAuth();
  const { hasBusiness } = useBusinessStatus();
  useEffect(() => {
    if (!user || user.role === 'admin' || user.account_type !== 'konsumen') {
      setPromoNotificationCount(0);
      return undefined;
    }
    const ctrl = new AbortController();
    fetchConsumerNotifications(ctrl.signal)
      .then(items => { if (!ctrl.signal.aborted) setPromoNotificationCount(items.length); })
      .catch(() => {});
    return () => ctrl.abort();
  }, [user?.id, user?.role, user?.account_type]);

  const navigate = useNavigate();

  const toggleNotifications = async () => {
    if (notificationOpen) { setNotificationOpen(false); return; }
    setNotificationOpen(true);
    setNotificationLoading(true);
    try {
      const items = await fetchConsumerNotifications();
      setNotificationItems(items);
    } catch {
      setNotificationItems([]);
    } finally {
      setNotificationLoading(false);
    }
  };

  const [q, setQ] = useState('');
  const [profileOpen, setProfileOpen] = useState(false);
  const [navSearchOpen, setNavSearchOpen] = useState(false);
  const [promoNotificationCount, setPromoNotificationCount] = useState(0);
  const [notificationOpen, setNotificationOpen] = useState(false);
  const [notificationItems, setNotificationItems] = useState([]);
  const [notificationLoading, setNotificationLoading] = useState(false);

  // parallax lembut pada komposisi hero
  const { scrollY } = useScroll();
  const heroParallax = useTransform(scrollY, [0, 500], [0, 70]);

  // navbar pill → kotak penuh: toggle kelas + transisi CSS 700ms easeOutQuint (pola quran.nu.or.id).
  // radius pakai 32px riil (bukan 999 yang di-clamp browser) agar seluruh durasi terlihat beranimasi
  const [scrolled, setScrolled] = useState(false);
  const [navOnBlue, setNavOnBlue] = useState(false);
  useMotionValueEvent(scrollY, 'change', (v) => setScrolled((s) => (s ? v > 8 : v > 24)));

  useEffect(() => {
    const updateNavTheme = () => {
      const x = Math.min(window.innerWidth - 2, Math.max(2, window.innerWidth / 2));
      let el = document.elementFromPoint(x, Math.min(window.innerHeight - 2, 92));
      let dark = false;
      while (el && el !== document.documentElement) {
        const bg = getComputedStyle(el).backgroundColor;
        const m = bg.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
        if (m && (+m[1] + +m[2] + +m[3]) > 0) {
          dark = (0.2126 * +m[1] + 0.7152 * +m[2] + 0.0722 * +m[3]) < 105;
          break;
        }
        el = el.parentElement;
      }
      setNavOnBlue(dark);
    };
    updateNavTheme();
    window.addEventListener('scroll', updateNavTheme, { passive: true });
    window.addEventListener('resize', updateNavTheme);
    return () => {
      window.removeEventListener('scroll', updateNavTheme);
      window.removeEventListener('resize', updateNavTheme);
    };
  }, []);

  // detail usaha yang dibuka dari kartu "Lagi rame"
  const [selected, setSelected] = useState(null);

  const rootRef = useRef(null);
  const heroTitleRef = useRef(null);
  const heroArtRef = useRef(null);
  const menuRef = useRef(null);
  const menuTl = useRef(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const searchBtnRef = useMagnetic(0.3);
  const mapCtaRef = useMagnetic(0.3);
  useScrollChoreography(rootRef);

  // hero: judul naik per baris, komposisi foto terbuka dari lingkaran, foto kecil menyusul
  useGSAP(() => {
    splitLines(heroTitleRef.current, { delay: 0.1, duration: 1.2, stagger: 0.12 });
    if (prefersReducedMotion()) return undefined;
    const q = gsap.utils.selector(heroArtRef);
    gsap.timeline({ defaults: { ease: EASE_OUT }, delay: 0.2 })
      .from(q('[data-hero-main]'), { clipPath: 'circle(0% at 50% 50%)', scale: 1.15, duration: 1.4 })
      .from(q('[data-hero-float]'), { scale: 0, opacity: 0, duration: 0.9, stagger: 0.08, ease: 'back.out(1.7)' }, 0.45)
      .from(q('[data-hero-tag]'), { x: (i) => (i % 2 ? -40 : 40), opacity: 0, duration: 0.8, stagger: 0.1 }, 0.8);
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return undefined;
    const layers = q('[data-depth]').map((el) => ({
      d: Number(el.dataset.depth),
      x: gsap.quickTo(el, 'x', { duration: 1, ease: 'power3.out' }),
      y: gsap.quickTo(el, 'y', { duration: 1, ease: 'power3.out' }),
    }));
    const el = heroArtRef.current;
    const onMove = (e) => {
      const r = el.getBoundingClientRect();
      const nx = (e.clientX - r.left) / r.width - 0.5;
      const ny = (e.clientY - r.top) / r.height - 0.5;
      layers.forEach((l) => { l.x(nx * l.d); l.y(ny * l.d); });
    };
    const onLeave = () => layers.forEach((l) => { l.x(0); l.y(0); });
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerleave', onLeave);
    return () => { el.removeEventListener('pointermove', onMove); el.removeEventListener('pointerleave', onLeave); };
  }, { scope: rootRef });

  // menu HP: panel membuka dengan clip-path lalu tautan masuk berurutan
  useGSAP(() => {
    const q = gsap.utils.selector(menuRef);
    menuTl.current = gsap.timeline({ paused: true, defaults: { ease: EASE_OUT } })
      .set(menuRef.current, { display: 'block' })
      .fromTo(menuRef.current, { clipPath: 'inset(0 0 100% 0 round 28px)' }, { clipPath: 'inset(0 0 0% 0 round 28px)', duration: 0.6, ease: 'power4.out' })
      .from(q('[data-menu-item]'), { y: 24, opacity: 0, duration: 0.5, stagger: 0.05 }, 0.15);
  }, { scope: menuRef });

  useEffect(() => {
    const tl = menuTl.current;
    if (!tl) return;
    if (prefersReducedMotion()) { tl.progress(menuOpen ? 1 : 0).pause(); if (!menuOpen) gsap.set(menuRef.current, { display: 'none' }); return; }
    if (menuOpen) tl.timeScale(1).play();
    else tl.timeScale(1.6).reverse();
  }, [menuOpen]);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') setMenuOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menuOpen]);

  // pratinjau aplikasi memakai usaha tayang dari database, diurutkan dari yang paling ramai
  const [featured, setFeatured] = useState([]);
  useEffect(() => {
    const ctrl = new AbortController();
    fetchNearbyPlaces(undefined, undefined, ctrl.signal)
      .then((list) => setFeatured(list.map((b) => toCard(b)).sort((a, b) => popularity(b) - popularity(a))))
      .catch(() => {});
    return () => ctrl.abort();
  }, []);

  // demo peta (pola "product tour" showcase GSAP): bingkai 3D merata, lalu cari → pin jatuh → rute tergambar & ditelusuri.
  // desktop: section di-pin dan di-scrub; HP: diputar sekali saat terlihat
  const demoRef = useRef(null);
  useGSAP(() => {
    if (prefersReducedMotion()) return undefined;
    const q = gsap.utils.selector(demoRef);
    const route = q('[data-demo-route="main"]')[0];
    const dot = q('[data-demo-dot]')[0];
    const len = route.getTotalLength();
    const trace = { p: 0 };
    const place = () => {
      const pt = route.getPointAtLength(len * trace.p);
      dot.style.left = `${(pt.x / 400) * 100}%`;
      dot.style.top = `${(pt.y / 320) * 100}%`;
    };
    const fills = q('[data-demo-fill]');
    const labels = q('[data-demo-label]');
    const step = (i, at) => [
      [fills[i], { scaleX: 0 }, { scaleX: 1, duration: 1, ease: 'none' }, at],
      [labels[i], { opacity: 0.35 }, { opacity: 1, duration: 0.3 }, at],
    ];

    const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
    tl.from(q('[data-demo-frame]'), {
      rotateX: 26, scale: 0.84, y: 70, transformPerspective: 1600, transformOrigin: '50% 0%', duration: 1.1, ease: 'power2.out',
    });
    [...step(0, 1.1), ...step(1, 2.3), ...step(2, 3.5)].forEach(([el, from, to, at]) => tl.fromTo(el, from, to, at));
    tl.fromTo(q('[data-demo-type]'), { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', duration: 0.7, ease: 'steps(12)' }, 1.15)
      .from(q('[data-demo-item]'), { x: -24, autoAlpha: 0, duration: 0.5, stagger: 0.12 }, 1.75)
      .from(q('[data-demo-pin]'), { y: -46, autoAlpha: 0, scale: 0.4, duration: 0.6, stagger: 0.12, ease: 'back.out(2.2)' }, 2.35)
      .fromTo(q('[data-demo-ring]'), { scale: 0.3, autoAlpha: 0.9 }, { scale: 2.4, autoAlpha: 0, duration: 0.7, ease: 'power2.out' }, 2.95)
      .fromTo(q('[data-demo-route]'), { drawSVG: '0%' }, { drawSVG: '100%', duration: 0.9, ease: 'power1.inOut' }, 3.55)
      .fromTo(dot, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.1 }, 3.55)
      .fromTo(trace, { p: 0 }, { p: 1, duration: 0.9, ease: 'power1.inOut', onUpdate: place }, 3.55)
      .from(q('[data-demo-card]'), { y: 26, autoAlpha: 0, scale: 0.94, duration: 0.5, ease: 'back.out(1.8)' }, 4.25)
      .to({}, { duration: 0.4 });
    place();

    const mm = gsap.matchMedia();
    mm.add('(min-width: 1024px)', () => {
      const section = demoRef.current;
      ScrollTrigger.create({
        trigger: section,
        start: () => (section.offsetHeight > window.innerHeight ? 'bottom bottom' : 'top top'),
        end: '+=180%',
        pin: true,
        scrub: 0.8,
        animation: tl,
        refreshPriority: 1,
        invalidateOnRefresh: true,
      });
      ScrollTrigger.sort();
      ScrollTrigger.refresh();
    });
    mm.add('(max-width: 1023px)', () => {
      ScrollTrigger.create({ trigger: q('[data-demo-frame]')[0], start: 'top 75%', once: true, onEnter: () => tl.timeScale(1.4).play(0) });
      tl.pause(0);
    });
    return () => mm.revert();
  }, { scope: demoRef });

  const goSearch = (e) => {
    e.preventDefault();
    navigate(q.trim() ? `/explore?q=${encodeURIComponent(q.trim())}` : '/explore');
  };

  // tautan menu ke bagian halaman: gulir halus, lalu bagian tujuan ditandai (garis sapu + judul terbuka)
  const arriveRef = useRef(null);
  const arrive = (target) => {
    gsap.timeline()
      .fromTo(arriveRef.current, { scaleX: 0, autoAlpha: 1 }, { scaleX: 1, duration: 0.7, ease: 'power3.out' })
      .to(arriveRef.current, { autoAlpha: 0, duration: 0.4 }, '+=0.2');
    const head = target.querySelector('h2');
    if (head) {
      gsap.fromTo(head, { clipPath: 'inset(0 100% 0 0)', y: 18 }, {
        clipPath: 'inset(0 0% 0 0)', y: 0, duration: 0.9, ease: EASE_OUT, clearProps: 'clipPath,transform',
      });
    }
  };
  const goSection = (e, href) => {
    const target = document.querySelector(href);
    if (!target) return;
    e.preventDefault();
    setMenuOpen(false);
    window.history.replaceState(null, '', href);
    if (prefersReducedMotion()) { target.scrollIntoView(); return; }
    if (!e.currentTarget.hasAttribute('data-menu-item')) {
      gsap.fromTo(e.currentTarget, { scale: 0.88 }, { scale: 1, duration: 0.5, ease: 'back.out(3)', clearProps: 'transform' });
    }
    gsap.to(window, {
      scrollTo: { y: target, offsetY: 64 }, duration: 1.1, ease: 'power3.inOut', overwrite: true,
      onComplete: () => arrive(target),
    });
  };

  return (
    <div ref={rootRef} className="min-h-screen bg-white font-body text-navy-800 overflow-x-clip">
      {/* ═══ Navbar pill navy — selalu terlihat, area sekitarnya blur ═══ */}
      <header className={`fixed inset-x-0 z-50 transition-all duration-500 ${scrolled || navSearchOpen ? 'top-3' : 'top-0'}`}>
        <div className={`relative transition-all duration-500 ${scrolled || navSearchOpen ? 'px-4' : 'px-0'}`}>
        <nav
          className={`mx-auto pl-5 sm:pl-8 pr-5 sm:pr-8 h-16 sm:h-[4.5rem] flex items-center gap-3 sm:gap-8 border transition-all duration-500 ${scrolled || navSearchOpen
            ? `max-w-7xl rounded-[32px] shadow-xl ${navSearchOpen ? 'bg-white text-navy-800 border-blue-200 shadow-black/15' : navOnBlue ? 'bg-white/95 text-navy-800 border-white shadow-black/15' : 'bg-navy-800/95 text-blue-50 border-navy-700 shadow-navy-900/25'}`
            : 'w-full max-w-none rounded-none border-transparent bg-transparent text-navy-800 shadow-none'}`}
        >
          {navSearchOpen ? (
            <form onSubmit={goSearch} className="flex items-center gap-3 w-full min-w-0">
              <Search size={21} className="text-navy-500 shrink-0" />
              <input
                autoFocus
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Cari usaha, produk, atau layanan..."
                aria-label="Cari usaha"
                className="flex-1 min-w-0 bg-transparent outline-none text-navy-800 placeholder:text-navy-400 text-base"
              />
              {q.trim() && (
                <button type="submit" aria-label="Cari" className="shrink-0 rounded-full bg-yellow-500 hover:bg-yellow-400 text-navy-900 px-4 py-2 text-sm font-bold">
                  Cari
                </button>
              )}
              <button
                type="button"
                onClick={() => { setNavSearchOpen(false); setQ(''); }}
                aria-label="Tutup pencarian"
                className="w-10 h-10 shrink-0 rounded-full bg-blue-50 hover:bg-blue-100 text-navy-700 flex items-center justify-center"
              >
                <X size={18} />
              </button>
            </form>
          ) : (
            <>
          <Link to="/" aria-current={!activeSection ? "page" : undefined} className="flex items-center shrink-0" aria-label="PesanLokal">
            <BrandLogo dark={scrolled && !navOnBlue} className="w-[clamp(7.25rem,36vw,10.5rem)]" />
          </Link>
          <div className={`hidden lg:flex items-center gap-7 text-sm font-semibold mx-auto transition-colors ${!scrolled || navOnBlue ? 'text-navy-600' : 'text-blue-300'}`}>
            {NAV_LINKS.map((l) => (l.to
              ? <Link key={l.label} to={l.to} data-scramble className="link-sweep hover:text-yellow-500 transition-colors">{l.label}</Link>
              : <a key={l.label} href={l.href} aria-current={activeSection === l.href ? "location" : undefined} onClick={(e) => goSection(e, l.href)} data-scramble className="link-sweep inline-block hover:text-yellow-500 transition-colors">{l.label}</a>))}
            <button
              type="button"
              onClick={() => setNavSearchOpen(true)}
              aria-label="Buka pencarian"
              title="Cari usaha"
              className="w-9 h-9 shrink-0 rounded-full bg-white hover:bg-blue-50 text-navy-800 border border-blue-200 shadow-sm flex items-center justify-center transition-colors"
            >
              <Search size={17} />
            </button>
          </div>
          <div className="ml-auto lg:ml-0 flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              aria-expanded={menuOpen}
              aria-controls="landing-menu"
              aria-label={menuOpen ? 'Tutup menu' : 'Buka menu'}
              className={`lg:hidden w-10 h-10 shrink-0 rounded-full border flex items-center justify-center hover:border-yellow-500 hover:text-yellow-500 transition-colors ${!scrolled || navOnBlue ? 'border-navy-300 text-navy-800' : 'border-blue-300/40 text-blue-50'}`}
            >
              {menuOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
            {!user && (
              <>
                <Link to="/login" className={`hidden sm:block text-sm font-bold px-5 py-2.5 rounded-full border hover:border-yellow-500 hover:text-yellow-500 transition-colors ${!scrolled || navOnBlue ? 'text-navy-800 border-navy-300' : 'text-blue-50 border-blue-300/40'}`}>
                  Masuk
                </Link>
                <MotionLink to="/register" whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.95 }} className="hidden sm:block bg-yellow-500 hover:bg-yellow-400 text-navy-800 text-sm font-heading font-bold px-5 py-2.5 rounded-full transition-colors">
                  Daftar
                </MotionLink>
              </>
            )}

            {user && user.role !== 'admin' && user.account_type === 'konsumen' && (
              <button type="button" onClick={toggleNotifications} aria-expanded={notificationOpen} aria-label="Notifikasi promo dan informasi" title="Notifikasi promo dan informasi" className={`relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full border transition-colors ${!scrolled || navOnBlue ? 'border-navy-300 text-navy-800 hover:border-yellow-500' : 'border-blue-300/40 text-blue-50 hover:border-yellow-500'}`}>
                <Bell size={17}/>
                {promoNotificationCount > 0 && <span className="absolute right-2 top-2 h-2 w-2 rounded-full border border-white bg-red-500" />}
              </button>
            )}
            {user && user.role !== 'admin' && user.email_verified && (
              <MotionLink to={user.account_type === 'konsumen' ? "/akun" : hasBusiness ? "/dashboard" : "/daftar-usaha"} whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.95 }} aria-label={user.account_type === 'konsumen' ? "Akun Konsumen" : hasBusiness ? "Dashboard Usaha" : "Daftarkan Usaha"} className="flex items-center gap-1.5 bg-yellow-500 hover:bg-yellow-400 text-navy-800 text-sm font-heading font-bold px-3 sm:px-5 py-2.5 rounded-full transition-colors">
                {user.account_type === 'konsumen' ? <UserRound size={15} /> : hasBusiness ? <LayoutGrid size={15} /> : <Store size={15} />} <span className="hidden sm:inline">{user.account_type === 'konsumen' ? "Akun Konsumen" : hasBusiness ? "Dashboard Usaha" : "Daftarkan Usaha"}</span>
              </MotionLink>
            )}
            {user && user.role === 'admin' && (
              <MotionLink to="/admin" whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.95 }} className="flex items-center gap-1.5 bg-yellow-500 hover:bg-yellow-400 text-navy-800 text-sm font-heading font-bold px-5 py-2.5 rounded-full transition-colors">
                <LayoutGrid size={15} /> Dashboard
              </MotionLink>
            )}
            {user && (
              <div className="relative">
                <button
                  onClick={() => setProfileOpen((o) => !o)}
                  title={user.name}
                  aria-label="Menu profil"
                  className={`w-10 h-10 shrink-0 rounded-full bg-blue-300 text-navy-800 font-heading font-extrabold text-sm flex items-center justify-center border-2 transition-colors ${
                    profileOpen ? 'border-blue-50' : 'border-yellow-500 hover:border-blue-50'
                  }`}
                >
                  {user.name.slice(0, 1)}
                </button>
                <AnimatePresence>
                  {profileOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 8, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 6, scale: 0.97 }}
                      transition={{ duration: 0.16 }}
                      className="absolute right-0 top-13 w-56 bg-white text-navy-800 rounded-2xl shadow-xl shadow-navy-900/20 border border-blue-200 overflow-hidden"
                    >
                      <div className="px-4 py-3.5 bg-blue-50 border-b border-blue-200">
                        <p className="text-sm font-heading font-bold truncate">{user.name}</p>
                        <p className="text-[11px] text-navy-500 capitalize">{user.role === 'admin' ? 'Administrator' : user.account_type === 'konsumen' ? 'Konsumen' : 'Pelaku Usaha'}</p>
                      </div>
                      <div className="p-1.5 text-sm font-semibold">
                        {user.role === 'admin' ? (
                          <Link to="/admin" className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl hover:bg-blue-50 transition-colors">
                            <LayoutGrid size={15} className="text-navy-500" /> Dashboard Admin
                          </Link>
                        ) : (
                          <>
                            {user.account_type === 'konsumen' && (
                              <Link to="/akun" className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl hover:bg-blue-50 transition-colors">
                                <UserRound size={15} className="text-navy-500" /> Akun Konsumen
                              </Link>
                            )}
                            {user.account_type !== 'konsumen' && hasBusiness && (
                              <Link to="/dashboard" className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl hover:bg-blue-50 transition-colors">
                                <LayoutGrid size={15} className="text-navy-500" /> Dashboard Usaha
                              </Link>
                            )}
                            {user.email_verified && !hasBusiness && (
                              <Link to="/daftar-usaha" className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl hover:bg-blue-50 transition-colors">
                                <Store size={15} className="text-navy-500" /> Daftarkan Usaha
                              </Link>
                            )}
                          </>
                        )}
                        <Link to="/explore" className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl hover:bg-blue-50 transition-colors">
                          <MapPin size={15} className="text-navy-500" /> Peta Usaha
                        </Link>
                        <button
                          onClick={() => { logout(); setProfileOpen(false); }}
                          className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-danger hover:bg-danger/10 transition-colors"
                        >
                          <LogOut size={15} /> Keluar
                        </button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}
          </div>

            </>
          )}
        </nav>
        {/* panel menu HP */}
        <div
          ref={menuRef}
          id="landing-menu"
          style={{ display: 'none' }}
          className={`lg:hidden absolute left-4 right-4 top-[4.75rem] rounded-[28px] p-3 shadow-2xl transition-colors ${navOnBlue ? 'bg-white text-navy-800 shadow-black/15 border border-blue-200' : 'bg-navy-800 text-blue-50 shadow-navy-900/40'}`}
        >
          <nav aria-label="Menu utama" className="flex flex-col">
            {NAV_LINKS.map((l, i) => {
              const cls = 'group flex items-center justify-between px-4 py-4 rounded-2xl font-heading font-bold text-lg hover:bg-navy-700 transition-colors';
              const inner = <><span><span className="font-data text-xs text-yellow-500 mr-3">0{i + 1}</span>{l.label}</span><ArrowRight size={18} className="text-blue-300 transition-transform group-hover:translate-x-1" /></>;
              return l.to
                ? <Link key={l.label} data-menu-item to={l.to} onClick={() => setMenuOpen(false)} className={cls}>{inner}</Link>
                : <a key={l.label} data-menu-item href={l.href} aria-current={activeSection === l.href ? "location" : undefined} onClick={(e) => goSection(e, l.href)} className={cls}>{inner}</a>;
            })}
          </nav>
          {!user && (
            <div className="sm:hidden mt-2 grid grid-cols-2 gap-2">
              <Link data-menu-item to="/login" onClick={() => setMenuOpen(false)} className="flex items-center justify-center border border-blue-300/40 font-heading font-bold py-3.5 rounded-2xl">
                Masuk
              </Link>
              <Link data-menu-item to="/register" onClick={() => setMenuOpen(false)} className="flex items-center justify-center gap-2 bg-yellow-500 text-navy-900 font-heading font-bold py-3.5 rounded-2xl">
                Daftar <ArrowRight size={16} />
              </Link>
            </div>
          )}
        </div>
        </div>
      </header>
      <div ref={arriveRef} className="fixed top-16 inset-x-0 h-[3px] bg-yellow-500 origin-left z-40 pointer-events-none invisible" aria-hidden="true" />

      {/* ═══ Hero: teks + kolase foto UMKM ═══ */}
      <section data-chapter="Beranda" className="relative min-h-screen flex items-center overflow-hidden bg-blue-50">
        {/* gelembung dekoratif (ref: Gxap) */}
        <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
          {/* liquid shapes bermetamorfosis */}
          <div className="blob-morph absolute -top-16 -left-20 w-80 h-80 bg-blue-300/30" />
          <div className="blob-morph-slow absolute bottom-16 right-[40%] w-44 h-44 bg-yellow-500/15" />
          <span className="animate-float absolute top-16 left-[6%] w-4 h-4 rounded-full bg-blue-300/60" />
          <span className="animate-float-delay absolute top-32 right-[14%] w-6 h-6 rounded-full bg-yellow-500/25" />
          <span className="animate-float-slow absolute bottom-36 left-[22%] w-3 h-3 rounded-full bg-navy-500/20" />
          <span className="animate-float absolute top-1/2 right-[32%] w-2.5 h-2.5 rounded-full bg-blue-400/50" />
          <span className="animate-float-delay absolute bottom-44 right-[5%] w-10 h-10 rounded-full border-2 border-blue-300/70" />
          <span className="animate-float-slow absolute top-20 left-[40%] w-8 h-8 rounded-full border-2 border-yellow-500/35" />
          <span className="animate-float absolute bottom-52 left-[3%] w-5 h-5 rounded-full border-2 border-navy-500/15" />
        </div>
        <div className="relative w-full max-w-6xl mx-auto px-5 py-24 lg:py-28 grid lg:grid-cols-2 gap-12 items-center">
          <div>
            {/* tag seleksi ala Figma (ref: Olivia "Hello There!") */}
            <motion.div {...hero(0)} className="relative inline-block">
              <span className="inline-block border border-dashed border-navy-600 bg-white text-navy-700 text-sm font-semibold px-4 py-1.5">
                Halo Tetangga! 👋
              </span>
              {['-top-1 -left-1', '-top-1 -right-1', '-bottom-1 -left-1', '-bottom-1 -right-1'].map((pos) => (
                <span key={pos} className={`absolute ${pos} w-2 h-2 bg-yellow-500 border border-navy-800`} />
              ))}
            </motion.div>
            <h1
              ref={heroTitleRef}
              className="font-heading font-extrabold text-4xl lg:text-[3.3rem] leading-[1.15] mt-5"
            >
              <span className="italic text-yellow-600 underline decoration-yellow-500 decoration-[5px] underline-offset-8">Warung sebelah,</span>
              <br />ketemu sekali cari.
            </h1>
            <motion.p {...hero(0.12)} className="text-navy-500 mt-5 max-w-md leading-relaxed">
              Peta usaha lokal yang diisi langsung oleh pemiliknya — jam buka benar, lokasi tepat,
              promo asli. Tanpa komisi, tanpa perantara.
            </motion.p>

            <motion.form
              {...hero(0.18)}
              onSubmit={goSearch}
              className="mt-7 flex items-center gap-2 bg-white border border-blue-300 rounded-full p-1.5 pl-5 shadow-lg shadow-navy-800/5 max-w-md focus-within:border-navy-600 transition-colors"
            >
              <Search size={19} className="text-navy-500 shrink-0" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Coba: warung terdekat, kuliner murah…"
                aria-label="Cari usaha"
                className="w-full outline-none text-navy-800 placeholder:text-navy-500/50"
              />
              <button
                ref={searchBtnRef}
                type="submit"
                className="shrink-0 bg-yellow-500 hover:bg-yellow-400 text-navy-800 font-heading font-bold text-sm px-6 py-3 rounded-full shadow-md shadow-yellow-500/30 transition-colors"
              >
                Cari
              </button>
            </motion.form>

          </div>

          {/* komposisi blob ala Broccoli: foto utama di blob kuning + elemen melayang */}
          <motion.div
            ref={heroArtRef}
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.55, ease: 'easeOut', delay: 0.1 }}
            style={{ y: heroParallax }}
            className="relative h-[26rem] hidden sm:block"
          >
            {/* blob kuning utama */}
            <svg viewBox="0 0 200 200" className="absolute inset-0 m-auto w-full h-full" aria-hidden="true">
              <path
                fill="#FFC914"
                transform="translate(100 100) rotate(20)"
                d="M38.1,-65.1C50.4,-58.2,61.9,-50,69.3,-38.7C76.8,-27.4,80.2,-13.7,79.7,-0.3C79.2,13.1,74.7,26.2,67.2,37.4C59.7,48.6,49.2,57.9,37.2,64.4C25.2,70.9,12.6,74.6,-0.7,75.8C-14,77,-28,75.7,-40.2,69.3C-52.4,62.9,-62.8,51.4,-69.5,38.1C-76.2,24.8,-79.2,9.9,-77.6,-4.3C-76,-18.5,-69.8,-32,-60.7,-42.8C-51.6,-53.6,-39.6,-61.7,-26.9,-68.3C-14.2,-74.9,-0.8,-80,11.9,-78.3C24.6,-76.6,37.8,-72,38.1,-65.1Z"
              />
            </svg>
            {/* blob kecil powder blue di belakang */}
            <svg viewBox="0 0 200 200" className="absolute -left-6 top-2 w-32 h-32" aria-hidden="true">
              <path
                fill="#B8D8EA"
                transform="translate(100 100)"
                d="M42.8,-62.3C55.2,-54.8,64.5,-42.5,69.9,-28.6C75.3,-14.7,76.8,0.8,72.5,14.5C68.2,28.2,58.1,40.1,46,49.6C33.9,59.1,19.8,66.2,4.4,67.7C-11,69.2,-27.7,65.1,-40.9,56.1C-54.1,47.1,-63.8,33.2,-68.5,17.6C-73.2,2,-72.9,-15.3,-65.9,-29.1C-58.9,-42.9,-45.2,-53.2,-31,-60.3C-16.8,-67.4,-2.1,-71.3,11.4,-69.4C24.9,-67.5,30.4,-69.8,42.8,-62.3Z"
              />
            </svg>
            {/* foto utama bulat */}
            <img
              data-hero-main
              data-depth="10"
              src={PHOTOS.nasi}
              alt="Nasi dan lauk khas warung"
              className="absolute inset-0 m-auto w-60 h-60 lg:w-64 lg:h-64 object-cover rounded-full border-[6px] border-white shadow-2xl shadow-navy-800/25"
            />
            {/* elemen makanan melayang — pembungkus menerima gerak GSAP, gambar tetap memakai animasi CSS */}
            <span data-hero-float data-depth="34" className="absolute left-4 top-10"><img src={PHOTOS.sate} alt="Sate ayam" className="animate-float w-20 h-20 object-cover rounded-full border-4 border-white shadow-lg shadow-navy-800/15" /></span>
            <span data-hero-float data-depth="48" className="absolute right-6 top-20"><img src={PHOTOS.kopi} alt="Kopi" className="animate-float-delay w-16 h-16 object-cover rounded-full border-4 border-white shadow-lg shadow-navy-800/15" /></span>
            <span data-hero-float data-depth="26" className="absolute left-12 bottom-14"><img src={PHOTOS.kue} alt="Kue" className="animate-float-slow w-16 h-16 object-cover rounded-full border-4 border-white shadow-lg shadow-navy-800/15" /></span>
            <span data-hero-float data-depth="60" className="absolute left-1/3 -top-1" aria-hidden="true"><span className="animate-float-delay block bg-white rounded-full p-2.5 shadow-lg shadow-navy-800/10"><Leaf size={16} className="text-success" /></span></span>
            <span data-hero-float data-depth="52" className="absolute right-10 bottom-28" aria-hidden="true"><span className="animate-float block bg-white rounded-full p-2.5 shadow-lg shadow-navy-800/10"><Flame size={16} className="text-danger" /></span></span>
            <span data-hero-float data-depth="40" className="absolute -left-2 top-1/2" aria-hidden="true"><span className="animate-float-slow block bg-white rounded-full p-2.5 shadow-lg shadow-navy-800/10"><Citrus size={16} className="text-yellow-600" /></span></span>
            {/* label kursor ala Figma (ref: Olivia) */}
            <div data-hero-tag className="absolute -right-3 top-[42%] flex items-center gap-1">
              <MousePointer2 size={15} className="text-navy-800 fill-navy-800 -rotate-90" />
              <span className="bg-navy-800 text-blue-50 text-[11px] font-bold px-3 py-1.5 rounded-full rounded-tl-none shadow-lg">Warung Favorit</span>
            </div>
            <div data-hero-tag className="absolute left-0 bottom-32 flex items-center gap-1">
              <MousePointer2 size={15} className="text-yellow-600 fill-yellow-500" />
              <span className="bg-yellow-500 text-navy-800 text-[11px] font-bold px-3 py-1.5 rounded-full rounded-tl-none shadow-lg">UMKM Lokal</span>
            </div>
            {/* kartu info mengambang */}
            <div data-hero-tag className="absolute right-0 bottom-2 bg-white rounded-2xl shadow-xl shadow-navy-800/15 p-3.5 flex items-center gap-3">
              <img src={PHOTOS.nasi} alt="" className="w-11 h-11 rounded-xl object-cover" />
              <div>
                <p className="font-heading font-bold text-xs">Warung terdekat</p>
                <p className="text-[11px] text-navy-500 flex items-center gap-1 mt-0.5">
                  <MapPin size={10} className="text-navy-500" /> Jarak & jam buka · <span className="text-success font-bold">Buka</span>
                </p>
              </div>
            </div>
          </motion.div>
        </div>
        {/* wave berlapis menuju section putih (ref: Gxap) */}
        <div className="absolute bottom-0 left-0 right-0 pointer-events-none" aria-hidden="true">
          <svg viewBox="0 0 1440 120" preserveAspectRatio="none" className="w-full h-16 lg:h-24 block">
            <path fill="#B8D8EA" opacity="0.5" d="M0,40 C240,90 480,10 720,40 C960,70 1200,110 1440,60 L1440,120 L0,120 Z" />
            <path fill="#DCEBF5" opacity="0.8" d="M0,70 C260,100 520,30 780,55 C1040,80 1260,105 1440,85 L1440,120 L0,120 Z" />
            <path fill="#FFFFFF" d="M0,95 C280,70 560,112 840,98 C1080,86 1280,100 1440,105 L1440,120 L0,120 Z" />
          </svg>
        </div>
      </section>

      {/* ═══ Dua ticker menyilang berlawanan arah ═══ */}
      <div className="relative my-4">
        {/* pita navy menyilang — teks berjalan ke kanan */}
        <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 bg-navy-800 text-blue-300 overflow-hidden py-2.5 rotate-[1.5deg] scale-[1.02]" aria-hidden="true">
          <div className="animate-marquee-reverse flex gap-10 whitespace-nowrap font-heading font-semibold text-xs w-max">
            {[...Array(2)].map((_, dup) => (
              <div key={dup} className="flex gap-10">
                {['PesanLokal', 'Dari tetangga untuk tetangga', 'UMKM naik kelas', 'Belanja dekat rumah', 'Dukung usaha lokal', 'PesanLokal'].map((t, i) => (
                  <span key={`${t}-${i}`} className="flex items-center gap-10">{t} <span className="text-yellow-500">✦</span></span>
                ))}
              </div>
            ))}
          </div>
        </div>
        {/* pita kuning — teks berjalan ke kiri */}
        <div className="relative bg-yellow-500 text-navy-800 overflow-hidden py-3 border-y-2 border-navy-800 -rotate-1 scale-[1.02]">
          <div className="animate-marquee flex gap-10 whitespace-nowrap font-heading font-bold text-sm w-max">
            {[...Array(2)].map((_, dup) => (
              <div key={dup} className="flex gap-10">
                {['Info langsung dari pemilik', 'Verifikasi admin ≤ 24 jam', '0% komisi selamanya', 'Pencarian radius 2 km', 'Daftar 10 menit dari HP', 'Promo & status buka real-time'].map((t) => (
                  <span key={t} className="flex items-center gap-10">{t} <span>✱</span></span>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ═══ Preview aplikasi — membesar mengikuti scroll (ref: video REDSUN) ═══ */}
      <section data-chapter="Peta" ref={demoRef} className="relative overflow-hidden bg-navy-900 py-16 lg:pt-24 lg:pb-10 lg:min-h-svh lg:flex lg:flex-col lg:justify-center">
        <div className="absolute inset-0 bg-[radial-gradient(55%_45%_at_50%_55%,rgba(74,144,217,.16),transparent)] pointer-events-none" aria-hidden="true" />
        <div className="relative max-w-6xl mx-auto px-5">
          <motion.div {...reveal} className="text-center max-w-xl mx-auto">
            <p className="text-xs font-bold uppercase tracking-widest text-yellow-500">Lihat cara kerjanya</p>
            <h2 data-split className="font-heading font-extrabold text-2xl sm:text-3xl text-blue-50 mt-3">
              Satu peta, <span className="italic text-yellow-500">semua usaha</span> tetanggamu
            </h2>
          </motion.div>

          {/* tiga langkah; bilah kuning terisi mengikuti animasi demo */}
          <ol className="mt-8 max-w-4xl mx-auto grid grid-cols-3 gap-4 sm:gap-8">
            {DEMO_STEPS.map((s, i) => (
              <li key={s.t}>
                <span className="block h-0.5 bg-white/10 rounded-full overflow-hidden"><span data-demo-fill className="block h-full bg-yellow-500 origin-left" /></span>
                <p data-demo-label className="mt-3">
                  <span className="font-data text-[11px] text-yellow-500">0{i + 1}</span>
                  <span className="block font-heading font-bold text-sm sm:text-base text-blue-50 mt-0.5">{s.t}</span>
                  <span className="hidden sm:block text-xs text-blue-300 mt-0.5">{s.d}</span>
                </p>
              </li>
            ))}
          </ol>

          {/* mock layar Explore */}
          <div
            data-demo-frame
            className="mt-8 max-w-4xl mx-auto bg-white rounded-2xl sm:rounded-3xl shadow-2xl shadow-black/40 ring-1 ring-white/10 overflow-hidden will-change-transform"
          >
            {/* chrome jendela */}
            <div className="flex items-center gap-1.5 px-5 h-10 bg-blue-100 border-b border-blue-200">
              <span className="w-2.5 h-2.5 rounded-full bg-danger/70" />
              <span className="w-2.5 h-2.5 rounded-full bg-yellow-500/80" />
              <span className="w-2.5 h-2.5 rounded-full bg-success/70" />
              <span className="mx-auto bg-white text-navy-500 text-[10px] font-semibold px-4 py-1 rounded-full">pesanlokal.id/explore</span>
            </div>
            <div className="grid grid-cols-[130px_1fr] sm:grid-cols-[220px_1fr] h-64 sm:h-80">
              {/* sidebar mini */}
              <div className="border-r border-blue-200 p-3 space-y-2.5 overflow-hidden">
                <div className="relative flex items-center gap-1.5 bg-blue-100 rounded-lg px-2.5 py-2 text-navy-500">
                  <Search size={11} className="shrink-0" />
                  <span className="relative text-[10px] font-semibold">
                    <span className="invisible">warung dekat</span>
                    <span data-demo-type className="absolute inset-0 text-navy-800 whitespace-nowrap demo-caret">warung dekat</span>
                  </span>
                </div>
                {[...featured, ...DEMO_FILL].slice(0, 4).map((b, i) => (
                  <div key={`demo-${i}`} data-demo-item className={`flex items-center gap-2 rounded-lg p-1 -m-1 ${i === 0 ? 'bg-blue-50 ring-1 ring-blue-200' : ''}`}>
                    {b.img
                      ? <img src={b.img} alt="" loading="lazy" decoding="async" className="w-9 h-9 rounded-lg object-cover shrink-0" />
                      : <span className="w-9 h-9 shrink-0 rounded-lg bg-blue-100 text-navy-600 font-heading font-bold text-xs flex items-center justify-center">{b.name.slice(0, 1)}</span>}
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold truncate">{b.name}</p>
                      <p className="text-[10px] text-navy-500 truncate">
                        {b.rating != null && <>{b.rating.toFixed(1)} ★ · </>}{b.dist}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
              {/* area peta mini */}
              <div className="relative bg-blue-100 overflow-hidden">
                <div className="absolute inset-0 bg-dots opacity-70" aria-hidden="true" />
                <svg className="absolute inset-0 w-full h-full" viewBox="0 0 400 320" preserveAspectRatio="none" aria-hidden="true">
                  <path d="M0 90 q120 18 400 -10" stroke="#fff" strokeWidth="13" fill="none" />
                  <path d="M150 0 q-14 160 30 320" stroke="#fff" strokeWidth="13" fill="none" />
                  <path d="M0 230 q200 -26 400 16" stroke="#fff" strokeWidth="9" fill="none" />
                  {/* rute ke pin utama, digambar saat langkah 3 */}
                  <path data-demo-route d="M70 265 q40 -40 85 -82 q50 -48 150 -98" stroke="#16294F" strokeWidth="7" fill="none" strokeLinecap="round" />
                  <path data-demo-route="main" d="M70 265 q40 -40 85 -82 q50 -48 150 -98" stroke="#4A90D9" strokeWidth="4" fill="none" strokeLinecap="round" />
                </svg>
                {/* titik pengguna di awal rute */}
                <span className="absolute w-4 h-4 -translate-x-1/2 -translate-y-1/2 bg-info border-2 border-white rounded-full shadow-md" style={{ left: '17.5%', top: '82.8%' }} />
                {/* penanda yang menelusuri rute */}
                <span data-demo-dot className="absolute w-3 h-3 -translate-x-1/2 -translate-y-1/2 bg-yellow-500 ring-2 ring-navy-800 rounded-full" style={{ left: '17.5%', top: '82.8%' }} aria-hidden="true" />
                {DEMO_PINS.map((p, i) => (
                  <span
                    key={i}
                    data-demo-pin
                    className={`absolute -translate-x-1/2 -translate-y-full ${p.main ? 'w-7 h-7' : 'w-5 h-5'}`}
                    style={{ left: p.l, top: p.t }}
                  >
                    {p.main && <span data-demo-ring className="absolute left-1/2 top-full -ml-3 -mt-3 w-6 h-6 rounded-full border-2 border-yellow-500" aria-hidden="true" />}
                    <span
                      className={`block w-full h-full border-2 border-white -rotate-45 shadow-md ${p.main ? 'bg-navy-800' : 'bg-navy-600'}`}
                      style={{ borderRadius: '50% 50% 50% 4px' }}
                    />
                  </span>
                ))}
                {/* kartu info di peta */}
                <div data-demo-card className="absolute right-3 bottom-3 bg-white rounded-xl shadow-lg p-2.5 flex items-center gap-2">
                  <img src={featured[0]?.img ?? PHOTOS.sate} alt="" loading="lazy" decoding="async" className="w-9 h-9 rounded-lg object-cover" />
                  <div>
                    <p className="text-[10px] font-bold">{featured[0]?.name ?? DEMO_FILL[0].name}</p>
                    <p className="text-[10px] text-navy-500">{featured[0]?.dist ?? DEMO_FILL[0].dist} · 6 mnt</p>
                  </div>
                  <span className="bg-yellow-500 text-navy-800 text-[9px] font-bold px-2 py-1 rounded-md">Rute</span>
                </div>
              </div>
            </div>
          </div>

          <motion.div {...reveal} className="text-center mt-8">
            <Link
              ref={mapCtaRef}
              to="/explore"
              className="inline-flex items-center gap-2 bg-yellow-500 hover:bg-yellow-400 text-navy-800 font-bold text-sm px-7 py-3.5 rounded-full shadow-lg shadow-yellow-500/25 transition-colors"
            >
              Coba petanya sekarang <ArrowRight size={16} />
            </Link>
          </motion.div>
        </div>
      </section>

      {/* ═══ Kategori — grid ikon ═══ */}
      <section data-chapter="Kategori" id="kategori" className="max-w-6xl mx-auto px-5 py-16">
        <motion.div {...reveal} className="flex items-end justify-between">
          <div>
            <SectionTag n="01" label="Kategori" />
            <h2 data-split className="font-heading font-extrabold text-2xl mt-3">
              <span className="italic text-yellow-600">Jelajahi</span> per kategori
            </h2>
            <p className="text-navy-500 text-sm mt-1.5">Dari sarapan sampai sol sepatu — semua ada di sekitarmu.</p>
          </div>
          <Link to="/explore" className="hidden sm:flex items-center gap-1 text-sm font-bold text-navy-700 hover:text-yellow-600 transition-colors">
            Buka peta <ChevronRight size={16} />
          </Link>
        </motion.div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-8">
          {CATEGORIES.map((c, i) => (
            <motion.div key={c.label} {...scrollReveal(0.2, i * 0.03)} whileHover={{ y: -5 }}>
              <Link
                to="/explore"
                data-cursor="Jelajah"
                className="group flex flex-col items-center gap-4 bg-white hover:bg-yellow-500 border border-blue-200 hover:border-yellow-500 rounded-[1.8rem] py-8 px-4 shadow-sm hover:shadow-xl hover:shadow-yellow-500/30 transition-all duration-300"
              >
                <span className="w-20 h-20 rounded-full bg-white border border-blue-200 group-hover:border-transparent group-hover:shadow-md flex items-center justify-center transition-all duration-300">
                  <c.icon size={30} strokeWidth={1.5} className="text-navy-800" />
                </span>
                <div className="text-center">
                  <p className="font-heading font-bold text-sm text-navy-800">{c.label}</p>
                  <p className="text-xs text-navy-500 group-hover:text-navy-700 mt-0.5 transition-colors">Lihat di peta</p>
                </div>
              </Link>
            </motion.div>
          ))}
        </div>

        <div className="sm:hidden text-center mt-6">
          <Link to="/explore" className="inline-flex items-center gap-1 text-sm font-bold text-navy-700">
            Buka peta <ChevronRight size={15} />
          </Link>
        </div>
      </section>

      {/* ═══ 02 Lagi rame — filter kategori interaktif ═══ */}
      <PersonalizedPromoSection />
      <div data-chapter="Lagi rame"><TrendingSection onSelect={setSelected} /></div>

      {/* ═══ 03 Kenapa bisa dipercaya — bento grid verifikasi & keamanan ═══ */}
      <div data-chapter="Terpercaya"><TrustSection /></div>

      {/* ═══ 04 Perjalanan usaha — milestone interaktif + kisah pencapaian ═══ */}
      <div data-chapter="Perjalanan"><JourneySection /></div>

      {/* ═══ Cerita foto: scroll-driven image storytelling (4 foto) ═══ */}
      <div data-chapter="Cerita"><PhotoStory /></div>

      {/* ═══ CTA ═══ */}
      <section data-chapter="Mulai" className="bg-blue-50 border-t border-blue-200">
        <div className="max-w-6xl mx-auto px-5 py-16">
        <motion.div {...reveal} className="relative overflow-hidden rounded-3xl">
          <img src={PHOTOS.mie} alt="" loading="lazy" decoding="async" className="absolute inset-0 w-full h-full object-cover" />
          <div className="absolute inset-0 bg-navy-900/80" />
          <div className="relative px-8 py-14 sm:px-14 flex flex-col sm:flex-row items-center justify-between gap-6">
            <div className="text-center sm:text-left">
              <h2 data-split className="font-heading font-extrabold text-2xl sm:text-3xl text-blue-50">
                Usahamu layak <span className="bg-yellow-500 text-navy-800 px-2 rounded-lg">ditemukan.</span>
              </h2>
              <p className="text-blue-300 text-sm mt-2 flex items-center justify-center sm:justify-start gap-1.5">
                <Clock size={14} /> Daftar 10 menit · Gratis selamanya untuk UMKM mikro
              </p>
            </div>
            <MotionLink
              to={!user ? '/register' : user.role === 'admin' ? '/admin' : hasBusiness ? '/dashboard' : '/daftar-usaha'}
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.96 }}
              className="shrink-0 flex items-center gap-2 bg-yellow-500 hover:bg-yellow-400 text-navy-800 font-heading font-bold px-7 py-4 rounded-full shadow-lg shadow-yellow-500/25 transition-colors"
            >
              {!user ? <><Store size={18} /> Buat Akun Dulu</> : user.role === 'admin' ? <><LayoutGrid size={18} /> Dashboard</> : hasBusiness ? <><LayoutGrid size={18} /> Dashboard Usaha</> : <><Store size={18} /> Daftarkan Usaha</>}
            </MotionLink>
          </div>
        </motion.div>
        </div>
      </section>

      <SiteFooter />

      {/* ═══ Modal detail usaha — dibuka dari kartu "Lagi rame" ═══ */}
      <AnimatePresence>
        {selected && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSelected(null)}
            className="fixed inset-0 z-[60] bg-navy-900/60 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, y: 32, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 24, scale: 0.96 }}
              transition={{ duration: 0.28, ease: 'easeOut' }}
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-md bg-white rounded-3xl overflow-hidden shadow-2xl"
            >
              <div className="relative h-48">
                <img src={selected.img} alt={selected.name} className="w-full h-full object-cover" />
                <div className="absolute inset-0 bg-gradient-to-t from-navy-900/60 to-transparent" aria-hidden="true" />
                <button
                  onClick={() => setSelected(null)}
                  className="absolute top-3 right-3 bg-white/90 hover:bg-white text-navy-800 p-2 rounded-full shadow transition-colors"
                  aria-label="Tutup"
                >
                  <X size={16} />
                </button>
                {selected.promo && (
                  <span className="absolute top-3 left-3 bg-yellow-500 text-navy-800 text-[11px] font-bold px-2.5 py-1 rounded-lg shadow">
                    {selected.promo}
                  </span>
                )}
                <div className="absolute bottom-3 left-4 text-white">
                  <p className="font-heading font-extrabold text-lg leading-tight">{selected.name}</p>
                  <p className="text-xs text-blue-200">{selected.cat}</p>
                </div>
              </div>
              <div className="p-5">
                <div className="flex items-center gap-2 flex-wrap text-xs">
                  <span className="flex items-center gap-1 bg-blue-100 text-navy-700 font-bold px-2.5 py-1.5 rounded-lg">
                    <Star size={12} className="text-yellow-500 fill-yellow-500" /> {selected.rating != null ? selected.rating.toFixed(1) : 'Belum ada rating'} ({selected.reviews} ulasan)
                  </span>
                  <span className="flex items-center gap-1 bg-blue-100 text-navy-700 font-semibold px-2.5 py-1.5 rounded-lg">
                    <MapPin size={12} /> {selected.dist}
                  </span>
                  <span className="flex items-center gap-1 bg-blue-100 text-navy-700 font-semibold px-2.5 py-1.5 rounded-lg">
                    <Clock size={12} /> {selected.hours}
                  </span>
                  <span className={`font-bold px-2.5 py-1.5 rounded-lg ${selected.open ? 'bg-success/10 text-success' : 'bg-danger/10 text-danger'}`}>
                    {selected.open ? 'Buka sekarang' : 'Sedang tutup'}
                  </span>
                </div>
                <p className="text-sm text-navy-500 leading-relaxed mt-4">{selected.desc}</p>
                <div className="flex gap-2 mt-5">
                  <MotionLink
                    to={`/explore?usaha=${encodeURIComponent(selected.id)}`}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.97 }}
                    className="flex-1 flex items-center justify-center gap-1.5 bg-navy-800 hover:bg-navy-700 text-blue-50 text-sm font-bold py-3 rounded-xl transition-colors"
                  >
                    <MapPin size={15} /> Lihat di Peta
                  </MotionLink>
                  <motion.a
                    href={`https://wa.me/${String(selected.phone ?? '').replace(/\D/g, '')}`}
                    target="_blank"
                    rel="noreferrer"
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.97 }}
                    className="flex items-center gap-1.5 bg-yellow-500 hover:bg-yellow-400 text-navy-800 text-sm font-bold px-5 py-3 rounded-xl transition-colors"
                  >
                    <Phone size={15} /> Hubungi
                  </motion.a>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {notificationOpen && (
          <>
            <motion.button type="button" aria-label="Tutup notifikasi" initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} onClick={()=>setNotificationOpen(false)} className="fixed inset-0 z-[80] cursor-default bg-navy-950/10" />
            <motion.aside initial={{opacity:0,y:-28,scale:.97}} animate={{opacity:1,y:0,scale:1}} exit={{opacity:0,y:-28,scale:.97}} transition={{type:'spring',stiffness:380,damping:30}} className="fixed right-3 top-24 z-[81] w-[min(92vw,390px)] overflow-hidden rounded-3xl border border-blue-100 bg-white shadow-2xl sm:right-6">
              <div className="flex items-center justify-between border-b border-blue-100 bg-white px-5 py-4">
                <div><h2 className="font-heading text-lg font-extrabold text-navy-900">Notifikasi</h2><p className="text-xs text-navy-500">Promo dan informasi untukmu</p></div>
                <button type="button" onClick={()=>setNotificationOpen(false)} aria-label="Tutup notifikasi" className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-50 text-navy-700 hover:bg-blue-100"><X size={17}/></button>
              </div>
              <div className="max-h-[min(65vh,520px)] overflow-y-auto">
                {notificationLoading ? <div className="flex items-center justify-center gap-2 p-10 text-sm text-navy-500"><span className="h-4 w-4 animate-spin rounded-full border-2 border-blue-200 border-t-navy-700"/> Memuat notifikasi...</div>
                : notificationItems.length === 0 ? <div className="px-6 py-10 text-center"><Bell size={27} className="mx-auto text-navy-300"/><p className="mt-3 text-sm font-bold text-navy-800">Belum ada notifikasi</p><p className="mt-1 text-xs text-navy-500">Promo dari usaha favoritmu akan muncul di sini.</p></div>
                : notificationItems.map((item,index)=><button key={item.business_id+'-'+index} type="button" onClick={()=>{setNotificationOpen(false);navigate('/explore?usaha='+encodeURIComponent(item.business_id));}} className="flex w-full items-start gap-3 border-b border-blue-50 px-5 py-4 text-left transition-colors hover:bg-blue-50">
                    <span className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${item.type==='promo'?'bg-yellow-100 text-yellow-700':'bg-blue-100 text-navy-700'}`}>{item.type==='promo'?<Tag size={17}/>:<Info size={17}/>}</span>
                    <span className="min-w-0 flex-1"><span className="block text-sm font-bold text-navy-900">{item.name}</span><span className="mt-1 block text-xs leading-relaxed text-navy-600">{item.type==='promo'?(item.promo||'Ada promo baru dari usaha favoritmu.'):'Ada informasi terbaru dari usaha favoritmu.'}</span><span className="mt-1.5 block text-[10px] font-semibold uppercase tracking-wide text-navy-400">{item.type==='promo'?'Promo usaha':'Informasi usaha'}</span></span>
                    <ChevronRight size={16} className="mt-2 shrink-0 text-navy-300"/>
                  </button>)}
              </div>
              <div className="border-t border-blue-100 bg-blue-50/70 px-5 py-3"><button type="button" onClick={()=>{setNotificationOpen(false);navigate('/akun?tab=notifications');}} className="w-full text-center text-xs font-extrabold text-navy-700 hover:text-yellow-700">Lihat semua notifikasi</button></div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}