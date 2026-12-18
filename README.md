# PesanLokal

PesanLokal membantu pengunjung menemukan UMKM di peta, membandingkan harga, dan melihat jam buka. Pemilik usaha dapat mengelola profil, foto, menu, dan promo. Admin meninjau pengajuan usaha, ulasan, dan laporan.

[Instalasi](#instalasi) · [Data demo](#data-demo) · [Panduan konfigurasi](SETUP.md) · [Kontrak API](server/API.md)

| Komponen | Teknologi | Lokasi |
| --- | --- | --- |
| Antarmuka | React, Vite, Leaflet | [client](client/) |
| API dan autentikasi | Express, JWT, OTP email | [server](server/) |
| Data | PostgreSQL lokal atau Supabase, Drizzle ORM | [Skema](server/src/db/schema.js) · [Migrasi](server/drizzle/) |

## Instalasi

Siapkan Git, Node.js 22.12 atau lebih baru, npm, PostgreSQL, dan akses SMTP untuk OTP. Jika memakai Supabase, kamu bisa melewati instalasi PostgreSQL lokal.

### 1. Siapkan proyek

```powershell
git clone https://github.com/ptcpkl/PesanLokal.git
cd PesanLokal
npm run install:all
npm run env:init
```

Jika sudah punya salinan repo, mulai dari direktori utama dan jalankan `git pull --ff-only origin main` sebelum memasang dependensi. Semua perintah berikut dijalankan dari direktori yang berisi `client/` dan `server/`.

### 2. Atur koneksi

`env:init` membuat `client/.env` dan `server/.env` serta mempertahankan file yang sudah ada. Periksa [contoh konfigurasi server](server/.env.example) lalu lengkapi `server/.env`.

| Variabel | Kegunaan |
| --- | --- |
| `DATABASE_URL` | Koneksi PostgreSQL aplikasi. |
| `MIGRATION_DATABASE_URL` | Koneksi opsional untuk migrasi dan data demo. Pastikan targetnya sesuai sebelum menulis data. |
| `DATABASE_SSL_CA_FILE` | Lokasi sertifikat CA jika diperlukan untuk koneksi TLS. |
| `JWT_SECRET`, `OTP_SECRET`, `OWNER_DATA_KEY` | Rahasia server untuk sesi, OTP, dan perlindungan data pemilik. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Koneksi dan identitas pengirim email. |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME`, `ADMIN_PHONE` | Konfigurasi admin pertama. Gunakan sandi minimal 12 karakter dengan huruf dan angka, maksimal 72 byte. |

Simpan kredensial hanya di server. Jangan commit file `.env`. Backend mengelola autentikasi sendiri sehingga frontend tidak memerlukan kunci Supabase.

### 3. Jalankan migrasi dan aplikasi

```powershell
npm run db:migrate --prefix server
npm run email:check --prefix server
npm run dev
```

Buka [aplikasi lokal](http://localhost:5173). Alamat dasar API adalah `http://localhost:5000/api`. Pemeriksaan SMTP menguji koneksi dan autentikasi. Untuk memastikan email sampai, daftar dengan alamat yang bisa kamu buka dan masukkan OTP enam digit.

## Akun dan admin

Pendaftaran publik membuat akun konsumen. Akun yang memiliki usaha dapat mengakses fitur pelaku usaha. Login menerima email atau nomor HP.

Migrasi menjalankan penyiapan admin jika `ADMIN_EMAIL` terisi. Untuk membuat admin pertama setelah migrasi, lengkapi konfigurasi admin dan jalankan `npm run db:seed-admin --prefix server`.

**Mengubah `ADMIN_PASSWORD` tidak mengganti sandi admin yang sudah ada.** Gunakan **Profil → Ganti Password** saat sudah masuk. Menjalankan ulang seeder admin dengan konfigurasi baru dapat mengubah email dan mengaktifkan kembali akun admin.

## Data demo

Gunakan database khusus demo yang sudah dimigrasi. [Skrip demo](server/scripts/seed-demo.mjs) membuat 100 akun pelaku usaha terverifikasi dan 100 usaha berstatus `approved`. Setiap usaha memiliki tiga item dengan harga dan deskripsi. Ketiga wilayah mencakup semua 19 subkategori kuliner, jasa, dan toko.

| Wilayah | Usaha | Item |
| --- | ---: | ---: |
| Bogor, Jawa Barat | 34 | 102 |
| Semarang, Jawa Tengah | 33 | 99 |
| Jayapura, Papua | 33 | 99 |
| **Total** | **100** | **300** |

Nama, kontak, alamat, dan koordinat merupakan simulasi. Foto ilustrasi dari Unsplash dipakai bergantian dan memerlukan akses internet.

### Periksa sebelum memasukkan data

Kedua perintah ini tidak menulis ke database.

```powershell
node server/scripts/seed-demo.mjs --check
node server/scripts/seed-demo.mjs --check-images
```

### Masukkan data

**Periksa target terlebih dahulu.** Skrip memakai `MIGRATION_DATABASE_URL` jika terisi, lalu `DATABASE_URL` jika kosong. Skrip menolak `NODE_ENV=production`, tetapi tidak dapat mengenali database produksi dari URL saja.

Di PowerShell, masukkan sandi khusus demo sepanjang minimal 12 karakter dan maksimal 72 byte. Semua akun demo baru memakai sandi ini.

```powershell
$secret = Read-Host "Sandi akun demo" -AsSecureString
try {
    $env:DEMO_PASSWORD = [System.Net.NetworkCredential]::new("", $secret).Password
    node server/scripts/seed-demo.mjs
} finally {
    Remove-Item Env:DEMO_PASSWORD -ErrorAction SilentlyContinue
    $secret.Dispose()
}
```

Pada database kosong, tunggu pesan `Baru 100 Email dilewati 0` setelah transaksi selesai. Angka per kota yang muncul di awal hanya menunjukkan hasil validasi. Coba masuk dengan `umkm001@example.test` sampai `umkm100@example.test`.

Jika email sudah ada, skrip melewati akun tersebut tanpa mengganti sandi atau membuat ulang usahanya. Periksa hasil di SQL Editor Supabase atau klien PostgreSQL dengan kueri berikut.

```sql
SELECT b.address_detail->>'kota' AS kota,
       count(DISTINCT u.id) AS pemilik,
       count(b.id) AS usaha,
       count(*) FILTER (WHERE b.status = 'approved') AS disetujui,
       sum(jsonb_array_length(b.menu)) AS item
FROM public.users u
JOIN public.businesses b ON b.owner_id = u.id
WHERE u.email IN (
  SELECT 'umkm' || lpad(n::text, 3, '0') || '@example.test'
  FROM generate_series(1, 100) AS g(n)
)
GROUP BY 1
ORDER BY 1;
```

Bandingkan hasil dengan tabel di atas. Jumlah pemilik dan usaha yang disetujui seharusnya sama dengan jumlah usaha di tiap kota.

### Jika muncul `EMAXCONNSESSION`

Slot koneksi sesi Supabase penuh. Pastikan salinan repo sudah diperbarui. Untuk host `*.pooler.supabase.com` dengan port 5432 atau tanpa port, skrip demo otomatis memakai mode transaksi di port 6543. Perubahan ini hanya berlaku selama skrip demo berjalan. Jika masih gagal, tutup koneksi pengembangan yang menganggur dan periksa pemakaian koneksi proyek sebelum mencoba lagi.

## Error `@phosphor-icons/react`

Paket ini sudah terdaftar di dependensi frontend. Hentikan Vite, lalu jalankan perintah berikut dari direktori utama.

```powershell
npm ci --prefix client
npm run dev --prefix client
```

`npm ci` di root saja hanya memasang dependensi root. Gunakan `npm run install:all` untuk memasang ketiga folder sekaligus. Tidak perlu membuat ulang project Vite atau memasang paket satu per satu.

## Verifikasi pengembangan

```powershell
npm run build
# Gunakan database khusus tes, bukan database produksi.
$env:TEST_DATABASE_URL = 'postgresql://postgres:password@localhost:5432/pesanlokal_test'
npm test
```

Tes integrasi membuat skema sementara lalu menghapusnya setelah pengujian. Perintah tes memerlukan koneksi PostgreSQL khusus pengujian. Untuk menjalankan FE dan BE di terminal terpisah, lihat [SETUP.md](SETUP.md).
