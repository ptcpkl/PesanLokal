import BrandLogo from '../components/BrandLogo.jsx';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import axios from 'axios';
import {
  Search, X, UserRound, Mail, Phone, ShieldCheck, Pencil, Save, Loader2,
  Store, ChevronRight, Heart, History, Bell, Star, ArrowLeft, Trash2, Tag, Info,
} from 'lucide-react';
import ProfileMenu, { Avatar } from '../components/ProfileMenu.jsx';
import { useAuth, authHeader } from '../context/AuthContext.jsx';
import {
  fetchFavorites, saveFavorite, fetchConsumerHistory, fetchConsumerNotifications, fetchConsumerReviews,
} from '../lib/businessApi.js';

const EXTRA_ITEMS = [
  { id: 'favorites', icon: Heart, title: 'Usaha Favorit', desc: 'Kumpulan usaha yang kamu simpan.' },
  { id: 'history', icon: History, title: 'Riwayat Kunjungan', desc: 'Usaha yang pernah kamu lihat.' },
  { id: 'notifications', icon: Bell, title: 'Notifikasi Promo & Info', desc: 'Promo dan kabar dari usaha favoritmu.' },
  { id: 'reviews', icon: Star, title: 'Ulasan Saya', desc: 'Daftar ulasan yang pernah kamu tulis.' },
];

export default function ConsumerDashboard() {
  const { user, refreshProfile } = useAuth();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab');
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [items, setItems] = useState([]);
  const [listState, setListState] = useState('idle');
  const [listError, setListError] = useState('');
  const [busyId, setBusyId] = useState(null);

  useEffect(() => {
    if (!EXTRA_ITEMS.some(item => item.id === tab)) { setItems([]); setListState('idle'); return undefined; }
    const ctrl = new AbortController();
    setListState('loading'); setListError('');
    const load = tab === 'favorites' ? fetchFavorites
      : tab === 'history' ? fetchConsumerHistory
        : tab === 'notifications' ? fetchConsumerNotifications : fetchConsumerReviews;
    load(ctrl.signal).then(data => { setItems(data); setListState('ready'); })
      .catch(err => { if (!ctrl.signal.aborted) { setListError(err.response?.data?.message || 'Data belum bisa dimuat. Coba lagi.'); setListState('error'); } });
    return () => ctrl.abort();
  }, [tab]);

  const saveProfile = async (e) => {
    e.preventDefault();
    setSaving(true); setError(''); setMessage('');
    try {
      await axios.patch('/api/auth/me', { name: name.trim(), phone: phone.trim() }, { headers: authHeader() });
      await refreshProfile(); setEditing(false); setMessage('Profil berhasil diperbarui.');
    } catch (err) { setError(err.response?.data?.message || 'Profil gagal disimpan. Coba lagi.'); }
    finally { setSaving(false); }
  };

  const submitSearch = (e) => {
    e.preventDefault();
    navigate(query.trim() ? `/explore?q=${encodeURIComponent(query.trim())}` : '/explore');
  };

  const openTab = (id) => { setParams({ tab: id }); setEditing(false); };
  const backToProfile = () => { setParams({}); setListError(''); };
  const openBusiness = (id) => navigate(`/explore?usaha=${encodeURIComponent(id)}`);

  const removeFavorite = async (id) => {
    setBusyId(id);
    try { await saveFavorite(id, false); setItems(list => list.filter(item => item.id !== id)); }
    catch { setListError('Favorit gagal dihapus. Coba lagi.'); }
    finally { setBusyId(null); }
  };

  return (
    <div className="min-h-dvh bg-blue-50 font-body text-navy-800">
      <header className="fixed inset-x-0 top-3 z-50 px-3 sm:px-4">
        <nav className="mx-auto flex h-16 sm:h-[4.5rem] max-w-7xl items-center gap-3 rounded-[32px] border border-blue-200 bg-white/95 px-4 shadow-xl shadow-black/10 backdrop-blur sm:gap-8 sm:px-8">
          {searchOpen ? (
            <form onSubmit={submitSearch} className="flex w-full min-w-0 items-center gap-3">
              <Search size={21} className="shrink-0 text-navy-500"/>
              <input autoFocus value={query} onChange={e=>setQuery(e.target.value)} placeholder="Cari usaha, produk, atau layanan..." aria-label="Cari usaha" className="min-w-0 flex-1 bg-transparent text-base text-navy-800 outline-none placeholder:text-navy-400"/>
              {query.trim() && <button type="submit" className="shrink-0 rounded-full bg-yellow-500 px-4 py-2 text-sm font-bold text-navy-900 hover:bg-yellow-400">Cari</button>}
              <button type="button" onClick={()=>{setSearchOpen(false);setQuery('');}} aria-label="Tutup pencarian" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-50 text-navy-700 hover:bg-blue-100"><X size={18}/></button>
            </form>
          ) : (
            <>
              <Link to="/" className="flex shrink-0 items-center gap-2 font-heading text-lg font-extrabold text-navy-800">
                <BrandLogo className="w-32 sm:w-36" />
              </Link>
              <div className="mx-auto hidden items-center gap-6 text-sm font-semibold text-navy-600 lg:flex xl:gap-7">
                <Link to="/explore" className="transition-colors hover:text-yellow-600">Peta Usaha</Link>
                <Link to="/#kategori" className="transition-colors hover:text-yellow-600">Kategori</Link>
                <Link to="/#promo" className="transition-colors hover:text-yellow-600">Lagi Rame</Link>
                <Link to="/#daftar" className="transition-colors hover:text-yellow-600">Untuk Pemilik Usaha</Link>
                <button type="button" onClick={()=>setSearchOpen(true)} aria-label="Cari usaha" title="Cari usaha" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-blue-200 bg-white text-navy-800 shadow-sm transition-colors hover:bg-blue-50"><Search size={17}/></button>
              </div>
              <div className="ml-auto flex shrink-0 items-center gap-2 lg:ml-0">
                <button type="button" onClick={()=>setSearchOpen(true)} aria-label="Cari usaha" className="flex h-9 w-9 items-center justify-center rounded-full border border-blue-200 bg-white text-navy-800 shadow-sm lg:hidden"><Search size={17}/></button>
                <Link to="/akun?tab=notifications" aria-label="Notifikasi promo dan informasi" title="Notifikasi promo dan informasi" className="relative flex h-9 w-9 items-center justify-center rounded-full border border-blue-200 bg-white text-navy-800 shadow-sm hover:bg-blue-50"><Bell size={17}/></Link>
                <Link to="/akun" className="inline-flex items-center gap-1.5 rounded-full bg-yellow-500 px-3 py-2.5 text-sm font-heading font-bold text-navy-800 transition-colors hover:bg-yellow-400 sm:px-5"><UserRound size={15}/><span className="hidden sm:inline">Akun Konsumen</span></Link>
                <ProfileMenu/>
              </div>
            </>
          )}
        </nav>
      </header>

      <main className="mx-auto max-w-5xl px-4 pb-12 pt-28 sm:px-6 sm:pt-32">
        {tab ? (
          <section>
            <button type="button" onClick={backToProfile} className="mb-5 inline-flex items-center gap-2 text-sm font-bold text-navy-600 hover:text-navy-900"><ArrowLeft size={16}/> Kembali ke profil</button>
            <div className="mb-6">
              <p className="text-xs font-bold uppercase tracking-[.18em] text-navy-500">Akun PesanLokal</p>
              <h1 className="mt-1 font-heading text-3xl font-extrabold text-navy-900">{EXTRA_ITEMS.find(item => item.id === tab)?.title || 'Akun Saya'}</h1>
              <p className="mt-1 text-sm text-navy-500">{EXTRA_ITEMS.find(item => item.id === tab)?.desc}</p>
            </div>
            {listError && <p role="alert" className="mb-4 rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">{listError}</p>}
            {listState === 'loading' ? (
              <div className="flex min-h-52 items-center justify-center gap-3 rounded-3xl border border-blue-200 bg-white text-sm font-semibold text-navy-500"><Loader2 className="animate-spin" size={20}/> Memuat data akun...</div>
            ) : listState === 'error' ? (
              <div className="rounded-3xl border border-blue-200 bg-white p-8 text-center"><p className="font-bold">Data belum bisa ditampilkan</p><p className="mt-1 text-sm text-navy-500">{listError}</p><button onClick={()=>setParams({tab})} className="mt-4 rounded-full bg-navy-800 px-5 py-2.5 text-sm font-bold text-white">Coba lagi</button></div>
            ) : items.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-blue-300 bg-white p-10 text-center">
                <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-blue-50 text-navy-500"><EmptyIcon tab={tab}/></span>
                <p className="mt-4 font-heading font-extrabold">Belum ada {tab === 'favorites' ? 'usaha favorit' : tab === 'history' ? 'riwayat kunjungan' : tab === 'notifications' ? 'notifikasi baru' : 'ulasan'}</p>
                <p className="mt-1 text-sm text-navy-500">{tab === 'notifications' ? 'Promo dan informasi dari usaha favoritmu akan muncul di sini.' : 'Jelajahi usaha lokal untuk mulai mengisi bagian ini.'}</p>
                <Link to="/explore" className="mt-5 inline-flex items-center gap-2 rounded-full bg-yellow-500 px-5 py-2.5 text-sm font-bold text-navy-900">Jelajahi usaha <ChevronRight size={15}/></Link>
              </div>
            ) : (
              <div className="overflow-hidden rounded-3xl border border-blue-200 bg-white divide-y divide-blue-100">
                {items.map((item) => (
                  <article key={item.id || item.business_id} className="flex items-center gap-3 p-4 sm:p-5">
                    {tab === 'notifications' ? (
                      <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${item.type === 'promo' ? 'bg-yellow-100 text-yellow-700' : 'bg-blue-100 text-navy-700'}`}>{item.type === 'promo' ? <Tag size={19}/> : <Info size={19}/>}</span>
                    ) : item.photo_url ? <img src={item.photo_url} alt="" className="h-12 w-12 shrink-0 rounded-xl object-cover bg-blue-50"/> : <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-navy-600"><Store size={19}/></span>}
                    <button type="button" onClick={()=>item.business_id || item.id ? openBusiness(item.business_id || item.id) : null} className="min-w-0 flex-1 text-left">
                      <span className="block truncate text-sm font-bold text-navy-800">{tab === 'reviews' ? item.business_name : item.name}</span>
                      {tab === 'notifications' ? <span className="mt-1 block text-xs text-navy-500">{item.type === 'promo' ? item.promo : 'Ada informasi terbaru dari usaha favoritmu.'}</span>
                        : tab === 'reviews' ? <span className="mt-1 block text-xs text-navy-500">{'★'.repeat(item.rating)} · {item.comment || 'Tanpa komentar'}</span>
                          : <span className="mt-1 block text-xs text-navy-500">{tab === 'history' ? `Dikunjungi ${item.visit_count} kali · ${new Date(item.last_visited).toLocaleDateString('id-ID')}` : item.address || 'Lihat detail usaha'}</span>}
                    </button>
                    {tab === 'favorites' ? <button type="button" disabled={busyId === item.id} onClick={()=>removeFavorite(item.id)} aria-label="Hapus favorit" className="rounded-full p-2 text-red-500 hover:bg-red-50 disabled:opacity-50"><Trash2 size={17}/></button>
                      : <ChevronRight size={17} className="shrink-0 text-navy-300"/>}
                  </article>
                ))}
              </div>
            )}
          </section>
        ) : (
          <>
            <div className="mb-6">
              <p className="text-xs font-bold uppercase tracking-[.18em] text-navy-500">Akun PesanLokal</p>
              <h1 className="mt-1 font-heading text-3xl font-extrabold text-navy-900">Profil Saya</h1>
              <p className="mt-1 text-sm text-navy-500">Kelola informasi pribadi dan pengaturan akunmu.</p>
            </div>
            <section className="overflow-hidden rounded-3xl border border-blue-200 bg-white shadow-sm">
              <div className="flex flex-col items-center gap-4 bg-navy-800 px-5 py-8 text-center text-white sm:flex-row sm:px-8 sm:text-left">
                <div className="rounded-full border-4 border-white/20"><Avatar user={user} size={88}/></div>
                <div className="min-w-0 flex-1">
                  <h2 className="font-heading text-xl font-extrabold">{user?.name}</h2>
                  <p className="mt-1 truncate text-sm text-blue-200">{user?.email}</p>
                  <span className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-yellow-400"><ShieldCheck size={13}/> Akun Konsumen</span>
                </div>
                {!editing && <button type="button" onClick={()=>{setName(user?.name || '');setPhone(user?.phone || '');setEditing(true);setError('');setMessage('');}} className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2.5 text-sm font-bold text-navy-800 transition-colors hover:bg-yellow-400"><Pencil size={15}/> Edit Profil</button>}
              </div>
              <div className="p-5 sm:p-8">
                {error && <p role="alert" className="mb-4 rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">{error}</p>}
                {message && <p role="status" className="mb-4 rounded-xl bg-green-50 px-4 py-3 text-sm font-semibold text-green-700">{message}</p>}
                {!editing ? (
                  <>
                    <div className="mb-4 flex items-center justify-between"><h3 className="font-heading text-base font-extrabold">Informasi Pribadi</h3><span className="text-xs text-navy-400">Detail akun</span></div>
                    <div className="divide-y divide-blue-100">
                      <ProfileRow icon={UserRound} label="Nama lengkap" value={user?.name}/>
                      <ProfileRow icon={Mail} label="Alamat email" value={user?.email}/>
                      <ProfileRow icon={Phone} label="Nomor HP" value={user?.phone || 'Belum ditambahkan'}/>
                    </div>
                    <div className="mt-6 border-t border-blue-100 pt-5">
                      <h3 className="mb-3 font-heading text-base font-extrabold">Lainnya</h3>
                      <div className="grid gap-3 sm:grid-cols-2">
                        {EXTRA_ITEMS.map(item => <button key={item.id} type="button" onClick={()=>openTab(item.id)} className="flex items-center gap-3 rounded-2xl border border-blue-100 px-4 py-3.5 text-left transition-colors hover:border-blue-300 hover:bg-blue-50">
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-navy-700"><item.icon size={18}/></span>
                          <span className="min-w-0 flex-1"><span className="block text-sm font-bold">{item.title}</span><span className="mt-0.5 block text-xs text-navy-500">{item.desc}</span></span><ChevronRight size={17} className="text-navy-400"/>
                        </button>)}
                        <Link to="/daftar-usaha" className="flex items-center gap-3 rounded-2xl border border-blue-100 px-4 py-3.5 transition-colors hover:border-blue-300 hover:bg-blue-50">
                          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-yellow-100 text-yellow-700"><Store size={18}/></span>
                          <span className="min-w-0 flex-1"><span className="block text-sm font-bold">Daftarkan Usaha</span><span className="mt-0.5 block text-xs text-navy-500">Daftarkan usaha setelah masuk ke akun PesanLokal.</span></span><ChevronRight size={17} className="text-navy-400"/>
                        </Link>
                        <div className="flex items-center gap-3 rounded-2xl border border-blue-100 px-4 py-3.5">
                          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-navy-700"><ShieldCheck size={18}/></span>
                          <span className="min-w-0 flex-1"><span className="block text-sm font-bold">Keamanan akun</span><span className="mt-0.5 block text-xs text-navy-500">Kelola kata sandi melalui menu profil.</span></span>
                        </div>
                      </div>
                    </div>
                  </>
                ) : (
                  <form onSubmit={saveProfile} className="mx-auto max-w-xl space-y-4">
                    <div><h3 className="font-heading text-base font-extrabold">Edit Informasi Pribadi</h3><p className="mt-1 text-xs text-navy-500">Pastikan informasi yang kamu masukkan benar.</p></div>
                    <label className="block text-sm font-bold text-navy-700">Nama lengkap<input required maxLength={100} value={name} onChange={e=>setName(e.target.value)} className="mt-1.5 w-full rounded-xl border border-blue-200 px-3.5 py-3 text-sm font-normal outline-none transition-colors focus:border-navy-700"/></label>
                    <label className="block text-sm font-bold text-navy-700">Nomor HP<input required value={phone} onChange={e=>setPhone(e.target.value)} className="mt-1.5 w-full rounded-xl border border-blue-200 px-3.5 py-3 text-sm font-normal outline-none transition-colors focus:border-navy-700"/></label>
                    <label className="block text-sm font-bold text-navy-700">Alamat email<input readOnly value={user?.email || ''} className="mt-1.5 w-full rounded-xl border border-blue-100 bg-blue-50 px-3.5 py-3 text-sm font-normal text-navy-500"/></label>
                    <div className="flex gap-2 pt-2">
                      <button type="button" onClick={()=>{setEditing(false);setName(user?.name || '');setPhone(user?.phone || '');setError('');}} className="flex-1 rounded-xl border border-blue-200 py-3 text-sm font-bold text-navy-700 hover:bg-blue-50">Batal</button>
                      <button disabled={saving} className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-navy-800 py-3 text-sm font-bold text-white transition-colors hover:bg-navy-700 disabled:opacity-60">{saving ? <Loader2 size={16} className="animate-spin"/> : <Save size={16}/>} Simpan Perubahan</button>
                    </div>
                  </form>
                )}
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  );
}

function EmptyIcon({ tab }) {
  const Icon = tab === 'favorites' ? Heart : tab === 'history' ? History : tab === 'notifications' ? Bell : Star;
  return <Icon size={23}/>;
}

function ProfileRow({ icon: Icon, label, value }) {
  return <div className="flex items-center gap-3 py-4"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-navy-600"><Icon size={18}/></span><span className="min-w-0 flex-1"><span className="block text-xs text-navy-500">{label}</span><span className="mt-1 block truncate text-sm font-semibold text-navy-800">{value || '—'}</span></span></div>;
}
