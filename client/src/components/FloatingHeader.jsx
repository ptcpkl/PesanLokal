import BrandLogo from './BrandLogo.jsx';
import { Link } from 'react-router-dom';
import BackButton from './BackButton.jsx';
import ProfileMenu from './ProfileMenu.jsx';

// header mengambang untuk halaman peta full-screen: satu bilah ringkas (kembali · merek / halaman) + menu profil
export default function FloatingHeader({ label, backTo = '/', onBack, className = '' }) {
  return (
    <div className={`absolute top-4 left-4 right-4 z-[1100] flex items-center gap-2 pointer-events-none ${className}`}>
      <nav aria-label="Navigasi peta" className="pointer-events-auto flex items-center h-11 pr-4 bg-white/95 backdrop-blur rounded-xl ring-1 ring-navy-900/10 shadow-sm">
        <BackButton fallback={backTo} onClick={onBack} label="" variant="ghost" className="!min-h-0 h-11 !px-3 !rounded-r-none" />
        <span className="w-px h-5 bg-blue-200" aria-hidden="true" />
        <Link to="/" className="pl-3 flex items-center" aria-label="PesanLokal"><BrandLogo className="w-28" /></Link>
        {label && (
          <>
            <span className="hidden sm:inline mx-2 text-blue-300" aria-hidden="true">/</span>
            <span className="hidden sm:inline text-sm text-navy-500">{label}</span>
          </>
        )}
      </nav>
      <ProfileMenu className="ml-auto" />
    </div>
  );
}
