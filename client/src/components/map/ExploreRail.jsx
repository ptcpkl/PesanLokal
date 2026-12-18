import { useEffect, useRef, useState } from 'react';
import { Bookmark, History, Home, Compass, Search, Store, X, MapPinned, UserRound } from 'lucide-react';
import { Link } from 'react-router-dom';
import { readRecent } from './SearchBox.jsx';
import BrandLogo from '../BrandLogo.jsx';

export default function ExploreRail({ user, favorites, onSearch, onPlace, onOrigin }) {
  const [panel, setPanel] = useState('');
  const root = useRef(null);
  useEffect(() => {
    if (!panel) return;
    const outside = e => { if (!root.current?.contains(e.target)) setPanel(''); };
    const key = e => { if (e.key === 'Escape') setPanel(''); };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', key);
    };
  }, [panel]);

  const recent = readRecent();
  const item = 'flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-sm font-medium text-left hover:bg-blue-100';
  const search = term => { setPanel(''); onSearch(term); };
  const toggle = title => setPanel(current => current === title ? '' : title);
  const action = 'group flex w-full flex-col items-center gap-1.5 rounded-2xl py-3 text-[11px] font-semibold transition-colors hover:bg-white/10 focus-visible:outline-yellow-500 aria-expanded:bg-yellow-500 aria-expanded:text-navy-900';
  return (
    <nav ref={root} aria-label="Menu peta" className="hidden md:flex relative z-[1300] w-[88px] shrink-0 bg-navy-800 text-white shadow-lg">
      <div className="flex flex-col items-center w-full overflow-y-auto no-scrollbar px-2 py-3 gap-1">
        <button type="button" aria-label="Menu" title="Menu PesanLokal" aria-expanded={panel === 'Menu'}
          className="flex flex-col items-center gap-1.5 w-full py-2 rounded-2xl hover:bg-white/10 aria-expanded:bg-white/10"
          onClick={() => toggle('Menu')}>
          <BrandLogo compact className="w-9"/>
          <span className="text-[11px] font-heading font-bold text-yellow-500">Menu</span>
        </button>
        <div className="my-2 h-px w-10 shrink-0 bg-white/20" />
        <button type="button" className={action} onClick={() => search('terdekat')}>
          <Compass size={21} className="text-yellow-500"/>Terdekat
        </button>
        <button type="button" className={action} onClick={() => { setPanel(''); onOrigin(); }}>
          <MapPinned size={21}/>Titik awal
        </button>
        {[[Bookmark, 'Disimpan'], [History, 'Riwayat']].map(([Icon, title]) => (
          <button type="button" key={title} aria-expanded={panel === title} onClick={() => toggle(title)} className={action}>
            <Icon size={21}/>{title}
          </button>
        ))}
        <svg aria-hidden="true" viewBox="0 0 72 114" className="mt-auto w-full min-h-0 max-h-28 opacity-80" fill="none">
          <path d="M0 84H25a12 12 0 0 0 12-12V57a12 12 0 0 1 12-12H72M14 114V34a12 12 0 0 1 12-12H72M55 114V75a10 10 0 0 1 10-10H72" stroke="#24406B" strokeWidth="5"/>
          <path d="M14 97V72a13 13 0 0 1 13-13h15a13 13 0 0 0 13-13V23" stroke="#FFC914" strokeWidth="2" strokeDasharray="3 5" strokeLinecap="round"/>
          <circle cx="14" cy="97" r="4" fill="#FFC914"/><circle cx="55" cy="23" r="6" stroke="#FFC914" strokeWidth="2" fill="#0F1E3D"/>
        </svg>
        <Link to="/" className={action}><Home size={20}/>Beranda</Link>
      </div>
      {panel && (
        <section className="absolute left-full top-3 ml-3 rounded-3xl bg-white text-navy-800 shadow-xl w-80 max-h-[calc(100dvh-1.5rem)] p-4 overflow-y-auto">
          <header className="flex items-center justify-between pb-4 border-b border-slate-200 mb-2">
            {panel === 'Menu' ? <BrandLogo className="w-36"/> : <h2 className="font-semibold text-lg font-heading">{panel}</h2>}
            <button aria-label="Tutup menu" className="p-2 rounded-full hover:bg-slate-100" onClick={() => setPanel('')}><X size={18}/></button>
          </header>
          {panel === 'Menu' && <>
            <Link to="/" className={item}><Home size={18}/>Beranda</Link>
            <button className={item} onClick={() => search('terdekat')}><Store size={18}/>Usaha terdekat</button>
            <Link className={item} to={user ? (user.role === 'admin' ? '/admin' : user.account_type === 'konsumen' ? '/akun' : '/dashboard') : '/login'}><UserRound size={18}/>{user ? 'Akun saya' : 'Masuk'}</Link>
          </>}
          {panel === 'Riwayat' && (recent.length ? recent.map(term => <button key={term} className={item} onClick={() => search(term)}><Search size={16}/>{term}</button>) : <p className="p-3 text-sm">Pencarian terakhir akan muncul di sini.</p>)}
          {panel === 'Disimpan' && (!user ? <Link className={item} to="/login">Masuk untuk melihat usaha tersimpan</Link> :
            favorites.length ? favorites.map(place => <button key={place.id} className={item} onClick={() => { setPanel(''); onPlace(place); }}><Bookmark size={16}/>{place.name}</button>) :
              <p className="p-3 text-sm">Pilih Simpan di detail usaha untuk menambahkannya ke sini.</p>)}
        </section>
      )}
    </nav>
  );
}
