import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUp, MessageCircle } from 'lucide-react';
import { gsap, ScrollTrigger, useGSAP, splitLines, prefersReducedMotion } from '../../lib/gsap.js';
import { useAuth } from '../../context/AuthContext.jsx';

// footer ala sxlvx.de: tersingkap lewat clip-path elips saat scroll, wordmark raksasa yang huruf-hurufnya bereaksi pada kursor
const WORD = 'PesanLokal.';
const clockFmt = new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' });

function useJakartaClock() {
  const [now, setNow] = useState(() => clockFmt.format(new Date()));
  useEffect(() => {
    const t = setInterval(() => setNow(clockFmt.format(new Date())), 15000);
    return () => clearInterval(t);
  }, []);
  return now;
}

export default function SiteFooter() {
  const root = useRef(null);
  const inner = useRef(null);
  const word = useRef(null);
  const clock = useJakartaClock();
  const { user } = useAuth();
  const cta = !user ? { to: '/register', label: 'Buat akun gratis' } : user.role === 'admin' ? { to: '/admin', label: 'Buka dashboard' } : { to: '/daftar-usaha', label: 'Daftarkan usaha' };

  useGSAP(() => {
    const letters = gsap.utils.toArray('[data-letter]', word.current);
    splitLines(root.current.querySelector('[data-foot-title]'), { scroll: true, duration: 1.2 });
    if (prefersReducedMotion()) return undefined;

    // tirai: elips tumbuh dari tepi bawah layar (bukan dasar footer yang masih di luar layar), isi naik & menguat
    const foot = root.current;
    const grow = gsap.parseEase('power2.in');
    const reveal = (self) => {
      if (self.progress >= 1) { foot.style.clipPath = 'none'; return; }
      const y = window.innerHeight - foot.getBoundingClientRect().top;
      const e = grow(self.progress);
      foot.style.clipPath = `ellipse(${6 + 144 * e}% ${4 + 146 * e}% at 50% ${y}px)`;
    };
    ScrollTrigger.create({ trigger: foot, start: 'top bottom', end: 'bottom bottom', onUpdate: reveal, onRefresh: reveal });
    gsap.fromTo(inner.current, { y: '6vh', autoAlpha: 0.2 }, {
      y: 0, autoAlpha: 1, ease: 'none',
      scrollTrigger: { trigger: foot, start: 'top bottom', end: 'bottom bottom', scrub: true },
    });
    gsap.from(letters, {
      yPercent: 110, rotation: (i) => (i % 2 ? 8 : -8), duration: 1.1, ease: 'expo.out', stagger: 0.045,
      scrollTrigger: { trigger: word.current, start: 'top 95%', once: true },
    });

    // huruf di dekat kursor terangkat & miring searah gerak, lalu memantul kembali
    const el = word.current;
    let lastX = 0;
    const settle = (l) => gsap.to(l, { yPercent: 0, rotation: 0, duration: 1.4, ease: 'elastic.out(1, 0.3)', overwrite: 'auto' });
    const onMove = (e) => {
      const vx = gsap.utils.clamp(-40, 40, e.clientX - lastX);
      lastX = e.clientX;
      letters.forEach((l) => {
        const r = l.getBoundingClientRect();
        const d = Math.abs(e.clientX - (r.left + r.width / 2)) / (r.width * 1.2);
        const k = Math.max(0, 1 - d);
        if (k <= 0) return;
        gsap.to(l, { yPercent: -16 * k, rotation: vx * 0.35 * k, duration: 0.25, ease: 'power2.out', overwrite: 'auto', onComplete: () => settle(l) });
      });
    };
    const onClick = () => gsap.fromTo(letters, { yPercent: 0 }, { yPercent: -28, duration: 0.25, ease: 'power2.out', stagger: { each: 0.04, from: 'center' }, yoyo: true, repeat: 1 });
    const onEnter = (e) => { lastX = e.clientX; };
    el.addEventListener('pointerenter', onEnter);
    el.addEventListener('pointermove', onMove);
    el.addEventListener('click', onClick);
    return () => {
      el.removeEventListener('pointerenter', onEnter);
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('click', onClick);
    };
  }, { scope: root });

  const toTop = () => (prefersReducedMotion() ? window.scrollTo(0, 0) : gsap.to(window, { scrollTo: 0, duration: 1.4, ease: 'power3.inOut' }));

  return (
    <footer ref={root} className="relative overflow-hidden bg-navy-900 text-blue-100">
      <div className="pointer-events-none absolute inset-0 bg-contour-dark opacity-40" aria-hidden="true" />
      <div className="pointer-events-none absolute -top-40 left-1/2 -translate-x-1/2 w-[60rem] h-[30rem] bg-[radial-gradient(closest-side,rgba(255,201,20,.10),transparent)]" aria-hidden="true" />

      <div ref={inner} className="relative max-w-6xl mx-auto px-5 pt-10">
        <p className="flex items-center justify-between font-mono text-[11px] text-blue-300/80 border-b border-white/10 pb-4">
          <span>(Kontak)</span>
          <span>PesanLokal © 2026</span>
        </p>

        <div className="mt-10 sm:mt-14 flex flex-col lg:flex-row lg:items-end lg:justify-between gap-8">
          <h2 data-foot-title className="font-heading font-extrabold text-4xl sm:text-6xl leading-[0.95] tracking-tight text-blue-50">
            Punya usaha<br />di sekitarmu?
          </h2>
          <div className="flex flex-wrap items-center gap-4">
            <Link to={cta.to} data-magnetic className="group inline-flex items-center gap-3 bg-yellow-500 hover:bg-yellow-400 text-navy-900 font-heading font-bold pl-2 pr-6 py-2 rounded-full transition-colors">
              <span className="w-9 h-9 rounded-full bg-navy-900 text-yellow-400 flex items-center justify-center transition-transform group-hover:-rotate-12"><MessageCircle size={16} /></span>
              {cta.label}
            </Link>
            <a href="mailto:halo@pesanlokal.id" data-scramble className="link-sweep font-semibold text-blue-50">halo@pesanlokal.id</a>
          </div>
        </div>

        <div className="mt-12 grid grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr] gap-x-6 gap-y-8 border-t border-white/10 pt-6 text-sm">
          <div>
            <p className="font-mono text-[11px] text-blue-300/70 mb-2.5">(Halaman)</p>
            <nav aria-label="Footer" className="flex flex-col gap-1.5 font-semibold text-blue-50">
              <Link to="/" data-scramble className="w-fit hover:text-yellow-400 transition-colors">Beranda</Link>
              <Link to="/explore" data-scramble className="w-fit hover:text-yellow-400 transition-colors">Peta Usaha</Link>
              <Link to="/daftar-usaha" data-scramble className="w-fit hover:text-yellow-400 transition-colors">Daftarkan Usaha</Link>
              <Link to="/dashboard" data-scramble className="w-fit hover:text-yellow-400 transition-colors">Dashboard Usaha</Link>
            </nav>
          </div>
          <div>
            <p className="font-mono text-[11px] text-blue-300/70 mb-2.5">(Ikuti)</p>
            <div className="flex flex-col gap-1.5 font-semibold text-blue-50">
              {['Instagram', 'TikTok', 'WhatsApp'].map((s) => (
                <a key={s} href="#" data-scramble className="w-fit hover:text-yellow-400 transition-colors">{s}</a>
              ))}
            </div>
          </div>
        </div>

        <p
          ref={word}
          role="img"
          aria-label="PesanLokal"
          title="Klik aku"
          data-cursor="Klik"
          className="mt-10 sm:mt-14 flex justify-center font-heading font-extrabold leading-[0.82] tracking-tighter text-[13.5vw] lg:text-[10rem] text-blue-50 select-none cursor-pointer whitespace-nowrap"
        >
          {[...WORD].map((ch, i) => (
            <span key={i} data-letter aria-hidden="true" className={`inline-block will-change-transform origin-bottom ${ch === '.' ? 'text-yellow-500' : ''}`}>{ch}</span>
          ))}
        </p>

        <div className="mt-8 border-t border-white/10 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-blue-300">
          <span>© 2026 PesanLokal — Techcomfest 2027</span>
          <div className="flex flex-wrap items-center gap-5">
            <a href="/privasi" data-scramble className="hover:text-yellow-400 transition-colors">Kebijakan Privasi</a>
            <a href="/syarat" data-scramble className="hover:text-yellow-400 transition-colors">Syarat & Ketentuan</a>
            <button type="button" onClick={toTop} className="inline-flex items-center gap-1 font-semibold text-blue-50 hover:text-yellow-400 transition-colors">
              Kembali ke atas <ArrowUp size={13} />
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
