![PesanLokal — Temukan usaha di sekitar rumahmu](docs/assets/pesanlokal.svg)

<div align="center">

<img alt="React 19" src="https://img.shields.io/badge/React-19-24406B?style=flat-square&amp;labelColor=0F1E3D">
<img alt="Vite 8" src="https://img.shields.io/badge/Vite-8-24406B?style=flat-square&amp;labelColor=0F1E3D">
<img alt="Node.js 22.12+" src="https://img.shields.io/badge/Node.js-22.12%2B-24406B?style=flat-square&amp;labelColor=0F1E3D">
<img alt="Express 5" src="https://img.shields.io/badge/Express-5-24406B?style=flat-square&amp;labelColor=0F1E3D">
<img alt="PostgreSQL Drizzle" src="https://img.shields.io/badge/PostgreSQL-Drizzle-24406B?style=flat-square&amp;labelColor=0F1E3D">

**[Panduan peta HP dan simulasi laptop](Panduan-Peta.md)　·　[Cerita proyek](Dari-Peta-ke-Pelanggan.md)　·　[Mulai lokal](#mulai-lokal)　·　[100 UMKM demo](#100-umkm-demo)　·　[Konfigurasi](SETUP.md)　·　[API](server/API.md)　·　[Bantuan](#bantuan)**

</div>

## Dari peta ke etalase

**PesanLokal** mempertemukan warga dengan usaha di sekitar mereka. Cari “kedai kopi”, pilih penanda di peta, lalu lihat menu, harga, jam buka, dan kontak kedai sebelum berangkat.

| Pengunjung | Pemilik usaha | Admin |
| :--- | :--- | :--- |
| Cari kuliner, jasa, atau toko. Simpan tempat favorit dan bagikan ulasan. | Daftarkan lokasi usaha. Perbarui foto, daftar harga, jam layanan, dan promo. | Tinjau pengajuan usaha, tangani laporan, dan pantau aktivitas melalui dasbor. |

## Mulai lokal

Siapkan **Node.js 22.12+**, npm, Git, dan database PostgreSQL lokal atau Supabase. Gunakan akun SMTP untuk mengirim OTP.

### 1. Pasang dependensi

```powershell
git clone https://github.com/ptcpkl/PesanLokal.git
cd PesanLokal
npm run install:all
npm run env:init
```

Jalankan semua perintah dari direktori utama. Jika repo sudah tersedia, cukup jalankan dua perintah npm di atas. File `.env` yang sudah ada akan dipertahankan.

### 2. Hubungkan layanan

Lengkapi `server/.env` dengan koneksi database, rahasia aplikasi, dan konfigurasi email. Gunakan [contoh konfigurasi](server/.env.example) sebagai acuan.

<details>
<summary><strong>Variabel database, autentikasi, SMTP, dan admin</strong></summary>

| Variabel | Kegunaan |
| --- | --- |
| `DATABASE_URL` | Koneksi PostgreSQL aplikasi. |
| `MIGRATION_DATABASE_URL` | Koneksi opsional untuk migrasi dan data demo. Pastikan targetnya sesuai sebelum menulis data. |
| `DATABASE_SSL_CA_FILE` | Lokasi sertifikat CA jika diperlukan untuk koneksi TLS. |
| `JWT_SECRET`, `OTP_SECRET`, `OWNER_DATA_KEY` | Rahasia server untuk sesi, OTP, dan perlindungan data pemilik. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Koneksi dan identitas pengirim email. |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME`, `ADMIN_PHONE` | Konfigurasi admin pertama. Gunakan sandi minimal 12 karakter dengan huruf dan angka, maksimal 72 byte. |

Simpan kredensial hanya di server. Jangan commit file `.env`. Backend mengelola autentikasi sendiri sehingga frontend tidak memerlukan kunci Supabase.

</details>

### 3. Jalankan aplikasi

```powershell
npm run db:migrate --prefix server
npm run email:check --prefix server
npm run dev
```

Buka [aplikasi lokal](http://localhost:5173). Alamat dasar API adalah `http://localhost:5000/api`. Pemeriksaan SMTP menguji koneksi dan autentikasi. Untuk memastikan email sampai, daftar dengan alamat yang bisa kamu buka dan masukkan OTP enam digit.

<details>
<summary><strong>Cara kerja akun dan penggantian sandi admin</strong></summary>

Pendaftaran publik membuat akun konsumen. Akun yang memiliki usaha dapat mengakses fitur pelaku usaha. Login menerima email atau nomor HP.

Migrasi menjalankan penyiapan admin jika `ADMIN_EMAIL` terisi. Untuk membuat admin pertama setelah migrasi, lengkapi konfigurasi admin dan jalankan `npm run db:seed-admin --prefix server`.

**Mengubah `ADMIN_PASSWORD` tidak mengganti sandi admin yang sudah ada.** Gunakan **Profil → Ganti Password** saat sudah masuk. Menjalankan ulang seeder admin dengan konfigurasi baru dapat mengubah email dan mengaktifkan kembali akun admin.

</details>

## 100 UMKM demo

[Skrip demo](server/scripts/seed-demo.mjs) menyiapkan **100 akun pemilik** dan **300 item**. Setiap kota mencakup 19 subkategori dengan tiga item per usaha. Status awal setiap usaha adalah `approved`.

| Wilayah | Usaha | Item |
| --- | ---: | ---: |
| Bogor, Jawa Barat | 34 | 102 |
| Semarang, Jawa Tengah | 33 | 99 |
| Jayapura, Papua | 33 | 99 |
| **Total** | **100** | **300** |

Nama, kontak, alamat, dan koordinat merupakan simulasi. Foto ilustrasi dari Unsplash dipakai bergantian dan memerlukan akses internet.

> [!WARNING]
> Gunakan database khusus demo yang sudah dimigrasi. Skrip memprioritaskan `MIGRATION_DATABASE_URL` jika terisi, kemudian `DATABASE_URL`. Pastikan keduanya mengarah ke lingkungan yang tepat. Semua akun baru menggunakan satu sandi demo.

### Periksa sebelum memasukkan data

Kedua perintah ini tidak menulis ke database.

```powershell
node server/scripts/seed-demo.mjs --check
node server/scripts/seed-demo.mjs --check-images
```

<details>
<summary><strong>Masukkan 100 usaha dan coba login (PowerShell)</strong></summary>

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

</details>

<details>
<summary><strong>Cek data yang tersimpan di Supabase atau PostgreSQL</strong></summary>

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

</details>

## Struktur proyek

| Komponen | Teknologi | Lokasi |
| --- | --- | --- |
| Antarmuka | React, Vite, Leaflet | [client](client/) |
| API dan autentikasi | Express, JWT, OTP email | [server](server/) |
| Data | PostgreSQL lokal atau Supabase, Drizzle ORM | [Skema](server/src/db/schema.js) · [Migrasi](server/drizzle/) |

Logika pencarian di [shared/smartSearch.mjs](shared/smartSearch.mjs) digunakan bersama oleh antarmuka dan server.

## Build dan pengujian

```powershell
npm run build
# Gunakan database khusus tes, bukan database produksi.
$env:TEST_DATABASE_URL = 'postgresql://postgres@localhost:5432/pesanlokal_test'
npm test
```

Tes integrasi membuat skema sementara lalu menghapusnya setelah pengujian. Perintah tes memerlukan koneksi PostgreSQL khusus pengujian. Untuk menjalankan FE dan BE di terminal terpisah, lihat [SETUP.md](SETUP.md).

## Bantuan

<details>
<summary><strong>Supabase menampilkan EMAXCONNSESSION</strong></summary>

Slot koneksi sesi Supabase penuh. Pastikan salinan repo sudah diperbarui. Untuk host `*.pooler.supabase.com` dengan port 5432 atau tanpa port, skrip demo otomatis memakai mode transaksi di port 6543. API di Vercel juga memakai port 6543 untuk host tersebut, dengan maksimal dua koneksi per instans. Migrasi tetap memakai koneksi sesi atau koneksi langsung. Jika masih gagal, tutup koneksi pengembangan yang menganggur dan periksa pemakaian koneksi proyek sebelum mencoba lagi.

</details>

<details>
<summary><strong>Vite gagal menemukan @phosphor-icons/react</strong></summary>

Paket ini sudah terdaftar di dependensi frontend. Hentikan Vite, lalu jalankan perintah berikut dari direktori utama.

```powershell
npm ci --prefix client
npm run dev --prefix client
```

`npm ci` di root saja hanya memasang dependensi root. Gunakan `npm run install:all` untuk memasang ketiga folder sekaligus. Tidak perlu membuat ulang project Vite atau memasang paket satu per satu.

</details>
