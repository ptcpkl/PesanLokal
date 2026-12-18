import BrandLogo from '../components/BrandLogo.jsx';
import { useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Map as MapIcon, Home } from 'lucide-react';
import { gsap, useGSAP, useMagnetic, prefersReducedMotion, EASE_OUT } from '../lib/gsap.js';

// rute "tersesat": jalur digambar, pin jatuh di titik buntu, angka 404 diacak lalu terbaca
const ROUTE = 'M40 250 C 120 250, 140 170, 220 170 S 320 90, 400 120 S 470 210, 540 150';

export default function NotFound() {
  const root = useRef(null);
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const homeRef = useMagnetic(0.25);

  useGSAP(() => {
    if (prefersReducedMotion()) return;
    const tl = gsap.timeline({ defaults: { ease: EASE_OUT } });
    tl.from('[data-route]', { drawSVG: 0, duration: 1.6, ease: 'power2.inOut' })
      .from('[data-pin]', { y: -60, autoAlpha: 0, duration: 0.9, ease: 'bounce.out' }, '-=0.5')
      .from('[data-ripple]', { scale: 0, autoAlpha: 0, transformOrigin: '50% 50%', duration: 0.8 }, '-=0.3')
      .to('[data-code]', { duration: 1.1, scrambleText: { text: '404', chars: '0123456789', speed: 0.6 } }, 0.2)
      .from('[data-copy] > *', { y: 24, autoAlpha: 0, stagger: 0.08, duration: 0.8 }, 0.4);
    gsap.to('[data-ripple]', { scale: 1.6, autoAlpha: 0, duration: 1.8, repeat: -1, ease: 'power1.out', delay: 2.4, transformOrigin: '50% 50%' });
  }, { scope: root });

  return (
    <main ref={root} className="relative min-h-dvh overflow-hidden bg-navy-900 text-blue-50 font-body flex items-center">
      <div className="pointer-events-none absolute inset-0 bg-contour-dark opacity-70" aria-hidden="true" />
      <div className="pointer-events-none absolute -top-40 -right-40 w-[38rem] h-[38rem] bg-[radial-gradient(circle,rgba(255,201,20,.13),transparent_65%)]" aria-hidden="true" />

      <div className="relative w-full max-w-6xl mx-auto px-6 py-16 grid lg:grid-cols-2 gap-10 items-center">
        <div data-copy>
          <Link to="/" className="inline-flex items-center gap-2 font-heading font-extrabold text-lg">
            <BrandLogo dark className="w-32 sm:w-36" />
          </Link>
          <p className="mt-10 font-mono text-[11px] font-bold tracking-[0.25em] text-yellow-400">GALAT · RUTE TIDAK DITEMUKAN</p>
          <h1 className="mt-3 font-heading font-extrabold leading-none">
            <span data-code className="block text-[7rem] sm:text-[9rem] text-yellow-500 tabular-nums" aria-label="404">404</span>
            <span className="block text-3xl sm:text-4xl mt-2">Sepertinya kamu salah belok.</span>
          </h1>
          <p className="mt-4 text-blue-300 max-w-md leading-relaxed">
            Alamat <code className="font-mono text-[13px] bg-white/10 px-1.5 py-0.5 rounded break-all">{pathname}</code> tidak ada di peta kami. Kembali ke beranda atau jelajahi usaha di sekitarmu.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link ref={homeRef} to="/" className="inline-flex items-center gap-2 bg-yellow-500 hover:bg-yellow-400 text-navy-900 font-heading font-bold px-5 py-3 rounded-2xl shadow-key transition-colors">
              <Home size={17} /> Ke beranda
            </Link>
            <Link to="/explore" className="inline-flex items-center gap-2 bg-white/10 hover:bg-white/15 ring-1 ring-white/15 font-heading font-bold px-5 py-3 rounded-2xl transition-colors">
              <MapIcon size={17} /> Buka peta
            </Link>
            <button type="button" onClick={() => navigate(-1)} className="inline-flex items-center gap-2 text-blue-300 hover:text-white font-semibold px-3 py-3 transition-colors">
              <ArrowLeft size={16} /> Halaman sebelumnya
            </button>
          </div>
        </div>

        <svg viewBox="0 0 580 320" className="w-full max-w-xl mx-auto" role="img" aria-label="Ilustrasi rute yang berakhir di jalan buntu">
          <g stroke="rgba(184,216,234,.12)" strokeWidth="18" strokeLinecap="round" fill="none">
            <path d="M0 250 H580" /><path d="M220 0 V320" /><path d="M400 0 V320" /><path d="M0 120 H580" />
          </g>
          <path d={ROUTE} fill="none" stroke="rgba(255,201,20,.18)" strokeWidth="10" strokeLinecap="round" />
          <path data-route d={ROUTE} fill="none" stroke="#FFC914" strokeWidth="4" strokeLinecap="round" />
          <circle cx="40" cy="250" r="9" fill="#0A1428" stroke="#FFC914" strokeWidth="4" />
          <circle data-ripple cx="540" cy="150" r="26" fill="none" stroke="#E05252" strokeWidth="2" />
          <g data-pin>
            <path d="M540 150 c-18 -22 -24 -32 -24 -44 a24 24 0 1 1 48 0 c0 12 -6 22 -24 44z" fill="#E05252" />
            <circle cx="540" cy="106" r="9" fill="#0A1428" />
          </g>
          <g transform="translate(470 230)">
            <rect width="104" height="34" rx="10" fill="rgba(255,255,255,.08)" stroke="rgba(255,255,255,.15)" />
            <text x="52" y="22" textAnchor="middle" fontFamily="JetBrains Mono, monospace" fontSize="12" fill="#B8D8EA">JALAN BUNTU</text>
          </g>
        </svg>
      </div>
    </main>
  );
}
