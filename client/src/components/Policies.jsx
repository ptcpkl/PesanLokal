import BrandLogo from './BrandLogo.jsx';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

const privacy = [
  ['Akun dan verifikasi', 'Kami menggunakan nama, email dan nomor HP untuk mengelola akun, mengirim OTP melalui Gmail dan membantu pemulihan akses. Jangan pernah membagikan OTP.'],
  ['Usaha dan identitas', 'Alamat, pin, kontak, foto, menu dan harga usaha dapat dilihat publik setelah disetujui. KTP, foto wajah, NIK, tanggal lahir dan alamat pribadi disimpan terenkripsi untuk pemeriksaan admin. Jangan unggah dokumen pribadi sebagai foto produk.'],
  ['Lokasi dan ulasan', 'Pencarian alamat serta koordinat untuk pengisian alamat dikirim ke OpenStreetMap Nominatim. GPS memerlukan izin perangkat. Nama, nilai dan komentar ulasan dapat tampil publik. Email ulasan tidak ditampilkan kepada pengunjung.'],
  ['Penyimpanan di perangkat', 'PesanLokal menggunakan penyimpanan lokal untuk sesi, profil dan draf. Pilihan cookie berlaku selama sesi atau 180 hari jika kamu memilih untuk mengingatnya. Layanan peta pihak ketiga dapat menerima alamat IP saat peta dimuat.'],
  ['Mengelola data', 'Perbarui profil lewat akun, hapus ulasan milikmu atau keluar untuk mengakhiri sesi. Hapus data situs melalui browser untuk membersihkan draf dan pilihan cookie. Untuk permintaan akses atau penghapusan lain, hubungi pengelola PesanLokal.'],
];
const terms = [
  ['Akun', 'Gunakan data milikmu yang benar. Jaga kata sandi dan OTP. Kamu bertanggung jawab atas aktivitas akunmu.'],
  ['Pendaftaran usaha', 'Daftarkan satu usaha yang berhak kamu kelola. Pastikan alamat, kontak, harga dan foto akurat. Admin dapat meminta perbaikan atau menolak pengajuan setelah pemeriksaan.'],
  ['Ulasan', 'Ceritakan pengalaman nyata dengan sopan. Dilarang mengirim spam, ulasan palsu atau data pribadi orang lain. Admin dapat memoderasi konten dan menangguhkan akun yang melanggar.'],
  ['Sebelum bertransaksi', 'PesanLokal membantu menemukan usaha. Konfirmasi harga, persediaan dan jam buka langsung dengan pemilik sebelum memesan.'],
];
export function Policy({ isPrivacy = false }) {
  return <main className="min-h-dvh bg-blue-50 px-5 py-12 text-navy-800">
    <article className="mx-auto max-w-2xl rounded-3xl bg-white p-7 sm:p-12">
      <Link to="/" className="inline-flex items-center gap-2 font-bold">← <BrandLogo className="w-32" /></Link>
      <h1 className="mt-8 text-3xl font-bold">{isPrivacy ? 'Kebijakan Privasi' : 'Syarat & Ketentuan'}</h1>
      <p className="mt-2 text-sm">Versi 18 Desember 2026</p>
      {(isPrivacy ? privacy : terms).map(([title, body]) => <section key={title} className="mt-6">
        <h2 className="font-bold">{title}</h2><p className="mt-1 text-sm leading-6">{body}</p>
      </section>)}
      <Link className="mt-8 block underline" to={isPrivacy ? '/syarat' : '/privasi'}>{isPrivacy ? 'Baca syarat penggunaan' : 'Baca kebijakan privasi'}</Link>
    </article>
  </main>;
}

export function CookieNotice() {
  // Tampilkan setelah splash selesai agar banner tidak menumpuk di atas layar loading.
  const [splashDone, setSplashDone] = useState(() => sessionStorage.getItem('pl_splash_seen') === '1');
  const [visible, show] = useState(false);

  useEffect(() => {
    if (splashDone) return undefined;
    const checkSplash = window.setInterval(() => {
      if (sessionStorage.getItem('pl_splash_seen') === '1') {
        setSplashDone(true);
        window.clearInterval(checkSplash);
      }
    }, 100);
    return () => window.clearInterval(checkSplash);
  }, [splashDone]);

  useEffect(() => {
    if (splashDone) {
      show(!document.cookie.split('; ').some(c => c.startsWith('pl_cookie=')));
    }
  }, [splashDone]);

  function choose(remember) {
    document.cookie = 'pl_cookie=' + (remember ? 'remember; Max-Age=15552000' : 'session') +
      '; Path=/; SameSite=Lax' + (location.protocol === 'https:' ? '; Secure' : '');
    show(false);
  }
  if (!visible) return null;
  return <aside aria-label="Pilihan cookie" className="fixed bottom-4 left-4 right-4 z-[5000] max-w-md rounded-2xl border border-blue-200 bg-white p-5 text-sm text-navy-800 shadow-xl">
    <strong>Cookie dan penyimpanan lokal</strong>
    <p className="my-2">Kami menyimpan sesi dan draf di perangkat. Izinkan cookie untuk mengingat pilihan ini selama 180 hari? <a href="/privasi" target="_blank" rel="noreferrer" className="underline">Baca kebijakan</a></p>
    <div className="flex flex-wrap gap-3 font-bold">
      <button onClick={() => choose(false)} className="rounded-xl border px-4 py-2">Hanya sesi ini</button>
      <button onClick={() => choose(true)} className="rounded-xl bg-yellow-400 px-4 py-2">Terima cookie</button>
    </div>
  </aside>;
}
