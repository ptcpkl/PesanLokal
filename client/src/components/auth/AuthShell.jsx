import BrandLogo from '../BrandLogo.jsx';
import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { Heart, History, Bell } from 'lucide-react';
import BackButton from '../BackButton.jsx';
import { gsap, useGSAP, splitLines, prefersReducedMotion, EASE_OUT } from '../../lib/gsap.js';

const FACTS = [
  { icon: Heart, t: 'Favorit', d: 'simpan usaha pilihan' },
  { icon: History, t: 'Riwayat', d: 'temukan lagi kapan saja' },
  { icon: Bell, t: 'Info terbaru', d: 'promo & kabar usaha' },
];
// jalur rute dari rumah ke warung; panjangnya dihitung saat animasi agar garis "tergambar"
const ROUTE = 'M70 330 C 140 300, 150 230, 220 214 S 330 170, 360 104';
const ROADS = ['M0 250 Q 200 205 440 238', 'M150 0 Q 132 190 196 400', 'M0 120 Q 240 84 440 128', 'M330 0 Q 300 210 360 400'];

// panggung visual kiri halaman masuk/daftar: peta mini dengan rute yang tergambar menuju warung
function AuthStage({ title, accent, subtitle }) {
  const root = useRef(null);

  useGSAP(() => {
    const q = gsap.utils.selector(root);
    if (prefersReducedMotion()) return;
    const route = q('[data-route]')[0];
    const len = route.getTotalLength();
    gsap.set(route, { strokeDasharray: len, strokeDashoffset: len });

    const tl = gsap.timeline({ defaults: { ease: EASE_OUT } });
    tl.from(q('[data-road]'), { opacity: 0, duration: 1.2, stagger: 0.08 }, 0)
      .from(q('[data-home]'), { scale: 0, transformOrigin: '50% 50%', duration: 0.6, ease: 'back.out(2)' }, 0.2)
      .to(route, { strokeDashoffset: 0, duration: 1.6, ease: 'power2.inOut' }, 0.35)
      .from(q('[data-pin]'), { y: -40, opacity: 0, duration: 0.8, ease: 'bounce.out' }, 1.5)
      .from(q('[data-fact]'), { y: 24, opacity: 0, duration: 0.8, stagger: 0.08 }, 0.7);
    splitLines(q('[data-title]')[0], { delay: 0.15, duration: 1.2 });
    splitLines(q('[data-sub]')[0], { delay: 0.45, duration: 1 });
  }, { scope: root });

  return (
    <div ref={root} className="relative overflow-hidden bg-navy-900 text-blue-50 flex flex-col min-h-[17rem] lg:min-h-0 lg:h-full">
      <div className="absolute inset-0 bg-contour-dark opacity-60" aria-hidden="true" />
      <div className="absolute -top-32 -right-24 w-96 h-96 rounded-full bg-yellow-500/10 blur-3xl" aria-hidden="true" />
      <div className="absolute -bottom-40 -left-20 w-[28rem] h-[28rem] rounded-full bg-info/15 blur-3xl" aria-hidden="true" />

      {/* peta mini */}
      <div className="absolute inset-0 hidden lg:block" aria-hidden="true">
        <svg viewBox="0 0 440 400" preserveAspectRatio="xMidYMid slice" className="absolute inset-x-0 bottom-0 w-full h-[78%]">
          {ROADS.map((d) => <path key={d} data-road d={d} stroke="#16294F" strokeWidth="16" fill="none" strokeLinecap="round" />)}
          {ROADS.map((d) => <path key={`${d}-c`} data-road d={d} stroke="#24406B" strokeWidth="1.5" strokeDasharray="6 8" fill="none" />)}
          <path d={ROUTE} stroke="#0A1428" strokeWidth="9" fill="none" strokeLinecap="round" />
          <path data-route d={ROUTE} stroke="#FFC914" strokeWidth="5" fill="none" strokeLinecap="round" />
          <g data-home>
            <circle cx="70" cy="330" r="16" fill="#4A90D9" opacity=".25" />
            <circle cx="70" cy="330" r="8" fill="#4A90D9" stroke="#F4FAFD" strokeWidth="3" />
          </g>
          <g data-pin transform="translate(360 104)">
            <path d="M0 0c-13 0-22 9-22 21 0 15 22 33 22 33s22-18 22-33C22 9 13 0 0 0z" transform="translate(0 -54)" fill="#FFC914" stroke="#0A1428" strokeWidth="3" />
            <circle cx="0" cy="-33" r="7" fill="#0A1428" />
          </g>
        </svg>
      </div>

      <div className="relative flex items-center justify-between gap-3 px-6 sm:px-10 pt-6 lg:pt-9">
        <Link to="/" className="flex items-center gap-2 font-heading font-extrabold text-lg">
          <BrandLogo dark className="w-32 sm:w-36" />
        </Link>
        <BackButton fallback="/" variant="dark" className="!bg-white/10 !border-white/15 hover:!bg-white/20" />
      </div>

      <div className="relative px-6 sm:px-10 pt-7 pb-8 lg:pt-14 max-w-xl">
        <h2 data-title className="font-heading font-extrabold text-[1.7rem] leading-[1.12] sm:text-4xl xl:text-[3.1rem] tracking-tight">
          {title} <span className="text-yellow-500 italic">{accent}</span>
        </h2>
        <p data-sub className="text-blue-300 text-sm sm:text-base leading-relaxed mt-3 lg:mt-4 max-w-md">{subtitle}</p>
      </div>

      <div className="relative mt-auto hidden lg:grid grid-cols-3 gap-3 px-10 pb-9">
        {FACTS.map((f) => (
          <div key={f.t} data-fact className="rounded-2xl bg-white/5 ring-1 ring-white/10 backdrop-blur-sm px-4 py-3.5">
            <f.icon size={17} className="text-yellow-500" />
            <p className="font-heading font-bold text-sm mt-2">{f.t}</p>
            <p className="text-[11px] text-blue-300">{f.d}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

// kerangka halaman autentikasi: panggung visual + kolom formulir
export default function AuthShell({ title, accent, subtitle, children }) {
  return (
    <div className="min-h-dvh lg:h-dvh grid lg:grid-cols-[1.08fr_1fr] bg-blue-50 font-body text-navy-800">
      <AuthStage title={title} accent={accent} subtitle={subtitle} />
      <main className="relative flex lg:overflow-y-auto">
        <div className="absolute inset-0 bg-dots opacity-50 pointer-events-none" aria-hidden="true" />
        <div className="relative w-full max-w-[26rem] mx-auto px-6 sm:px-8 py-10 lg:py-12 my-auto">{children}</div>
      </main>
    </div>
  );
}
