import { useEffect, useRef, useState } from 'react';
import { Bookmark, Clock3, Home, Menu, Search, Store, X, MapPin, UserRound } from 'lucide-react';
import { Link } from 'react-router-dom';
import { readRecent } from './SearchBox.jsx';
import BrandLogo from '../BrandLogo.jsx';

export default function ExploreRail({ user, favorites, onSearch, onPlace }) {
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
  const item = 'flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm text-left hover:bg-slate-100';
  const search = term => { setPanel(''); onSearch(term); };
  return (
    <nav ref={root} aria-label="Menu peta" className="hidden md:flex relative z-[1300] w-[74px] shrink-0 flex-col items-center gap-3 bg-[#f4fafb] border-r border-slate-200 text-slate-700 py-3">
      {[[Menu,'Menu'],[Bookmark,'Disimpan'],[Clock3,'Terbaru']].map(([Icon, title]) => (
        <button key={title} aria-label={title} aria-expanded={panel === title}
          onClick={() => setPanel(panel === title ? '' : title)}
          className="group flex flex-col items-center text-xs w-full gap-1">
          <span className="grid place-items-center w-12 h-9 rounded-full group-hover:bg-cyan-100 group-aria-expanded:bg-cyan-100"><Icon size={21} /></span>
          {title !== 'Menu' && title}
        </button>
      ))}
      <div className="w-12 border-t border-slate-200 my-2" />
      <div className="w-full min-h-0 overflow-y-auto no-scrollbar">
        {recent.slice(0,4).map(term => (
          <button key={term} title={term} onClick={() => search(term)} className="w-full block truncate px-2 text-xs mb-4 hover:text-teal-700">
            <span className="mx-auto mb-1 grid place-items-center size-9 rounded-xl bg-[#dff1f2] text-teal-800"><MapPin size={17} /></span>
            {term}
          </button>
        ))}
      </div>
      <Link to="/" className="mt-auto flex flex-col items-center gap-2 py-3 text-xs hover:text-teal-700"><Home size={20}/>Beranda</Link>
      {panel && (
        <section className="absolute left-full top-0 bottom-0 bg-white shadow-xl w-80 p-4 overflow-y-auto">
          <header className="flex items-center justify-between pb-4 border-b border-slate-200 mb-2">
            {panel === 'Menu' ? <BrandLogo className="w-36"/> : <h2 className="font-semibold text-lg">{panel}</h2>}
            <button aria-label="Tutup menu" className="p-2 rounded-full hover:bg-slate-100" onClick={() => setPanel('')}><X size={18}/></button>
          </header>
          {panel === 'Menu' && <>
            <Link to="/" className={item}><Home size={18}/>Beranda</Link>
            <button className={item} onClick={() => search('terdekat')}><Store size={18}/>Usaha terdekat</button>
            <Link className={item} to={user ? (user.role === 'admin' ? '/admin' : user.account_type === 'konsumen' ? '/akun' : '/dashboard') : '/login'}><UserRound size={18}/>{user ? 'Akun saya' : 'Masuk'}</Link>
          </>}
          {panel === 'Terbaru' && (recent.length ? recent.map(term => <button key={term} className={item} onClick={() => search(term)}><Search size={16}/>{term}</button>) : <p className="p-3 text-sm">Pencarian terakhir akan muncul di sini.</p>)}
          {panel === 'Disimpan' && (!user ? <Link className={item} to="/login">Masuk untuk melihat usaha tersimpan</Link> :
            favorites.length ? favorites.map(place => <button key={place.id} className={item} onClick={() => { setPanel(''); onPlace(place); }}><Bookmark size={16}/>{place.name}</button>) :
              <p className="p-3 text-sm">Pilih Simpan di detail usaha untuk menambahkannya ke sini.</p>)}
        </section>
      )}
    </nav>
  );
}
