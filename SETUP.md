# Setup UMKM / PesanLokal

Panduan ini untuk menjalankan **repo yang sudah ada**, termasuk backend, frontend, database Supabase, dan OTP email. Perintah utama menggunakan PowerShell Windows.

## Memperbarui instalasi lama

1. Pertahankan isi `server/.env`, terutama `JWT_SECRET` dan `OWNER_DATA_KEY`. Untuk instalasi baru, `npm run env:init` membuat keduanya. Jika kunci identitas lama hilang, pulihkan dari cadangan. Hanya jika belum pernah ada data terenkripsi, jalankan `node -p "require('crypto').randomBytes(32).toString('hex')"` dan simpan hasilnya sebagai `OWNER_DATA_KEY`.
2. Pastikan URL migrasi dan aplikasi menunjuk database yang sama. Jalankan `npm run db:migrate --prefix server` sebelum memulai versi baru. Migrasi 0007 menambahkan waktu dan versi persetujuan akun. Akun lama tetap kosong sampai ada persetujuan.
3. Aktifkan [Verifikasi 2 Langkah](https://myaccount.google.com/signinoptions/two-step-verification) pada akun Gmail pengirim. Buat [Sandi Aplikasi](https://myaccount.google.com/apppasswords) bernama PesanLokal. Jika menu tidak tersedia, cek pembatasan akun Google.
4. Di `server/.env`, ganti seluruh konfigurasi SMTP lama sesuai contoh Gmail di bawah. Gunakan alamat Gmail yang sama untuk `SMTP_USER` dan pengirim di `SMTP_FROM`. Ganti contoh `abcdefghijklmnop` dengan 16 karakter Sandi Aplikasi tanpa spasi. Rahasiakan sandi ini dan jangan gunakan password utama Gmail.
5. Jalankan `npm run email:check --prefix server`, restart dengan `npm run dev`, lalu uji daftar, OTP dan lupa password di inbox yang bisa kamu buka. Admin yang sudah ada memakai password terakhir yang tersimpan. Mengubah ADMIN_PASSWORD di env tidak mereset akun.
6. Sebelum rilis, lengkapi kebijakan privasi dengan kontak pengelola dan masa retensi aktual. Tinjau kapasitas penyedia geocoding jika trafik meningkat.

## 1. Yang perlu disiapkan

| Kebutuhan | Untuk apa | Wajib? |
|---|---|---|
| Node.js 22.12 atau lebih baru | Menjalankan API Express dan Vite; Node.js 24 juga dapat dipakai | Ya |
| npm | Memasang dependensi dari lockfile; ikut instalasi Node.js | Ya |
| Git | Clone dan mengambil update repo | Ya untuk clone |
| Project Supabase / PostgreSQL | Menyimpan akun, OTP, usaha, ulasan, laporan, pengaturan, dan data admin | Ya |
| SMTP host, port, user, password, pengirim | Mengirim OTP ke email pengguna | Ya untuk pengiriman email nyata |
| PostgreSQL lokal / `psql` | Alternatif jika tidak memakai Supabase, atau database tes lokal | Opsional |
| Supabase CLI, Docker | Tidak dibutuhkan untuk menjalankan aplikasi dengan Supabase hosted | Opsional |

Cek versi:

```powershell
node -v
npm -v
git --version
```

Installer resmi: [Node.js](https://nodejs.org/en/download) dan [Git untuk Windows](https://git-scm.com/downloads/win). Buka kembali terminal setelah instalasi agar perubahan PATH terbaca.

## 2. Ambil repo dan pasang semua dependensi

```powershell
git clone https://github.com/ptcpkl/UMKM.git
cd UMKM
npm run install:all
```

Jika sudah memiliki clone, masuk ke folder repo lalu ambil perubahan yang diperlukan dan jalankan ulang `npm run install:all` setelah lockfile berubah. Perintah tersebut setara dengan:

```powershell
npm ci
npm ci --prefix server
npm ci --prefix client
```

Tidak perlu `npm create vite`, `npm init`, atau membuat ulang folder backend/frontend. `npm ci` akan menyelaraskan `node_modules` dengan lockfile pada masing-masing folder.

| Folder | Library utama yang terpasang otomatis |
|---|---|
| Root | `concurrently` untuk menjalankan kedua aplikasi |
| `server` | Express, PostgreSQL `pg`, Drizzle, bcrypt, JWT, Nodemailer, dotenv, CORS, Helmet, rate limiter; nodemon dan Drizzle Kit untuk pengembangan |
| `client` | React, Vite, Axios, React Router, Leaflet, Tailwind, Motion, Lucide, `@phosphor-icons/react` |

## 3. Buat file `.env` frontend dan backend

Dari root:

```powershell
npm run env:init
```

File yang dibuat:

- **`server/.env`**, berdasarkan `server/.env.example`, dengan `JWT_SECRET` acak.
- **`client/.env`**, berdasarkan `client/.env.example`.

File yang sudah ada **tidak ditimpa**. Jika kamu memakai `.env` dari versi lama, tambahkan variabel baru dari `.env.example` secara manual sambil mempertahankan nilai database dan JWT yang sudah ada. Jangan mengganti secret pada setiap restart.

Buka file untuk mengisi konfigurasi:

```powershell
notepad server/.env
notepad client/.env
```

## 4. Isi koneksi Supabase di `server/.env`

Buka project Supabase milik aplikasi, lalu **Connect → Session pooler**. Salin URI PostgreSQL lengkap dan isi password database pada tempat yang diminta dashboard.

```dotenv
NODE_ENV=development
PORT=5000
CLIENT_ORIGIN=http://localhost:5173
DATABASE_URL=postgresql://postgres.PROJECT_REF:PASSWORD_DB@HOST_POOLER:5432/postgres
MIGRATION_DATABASE_URL=
DATABASE_SSL_CA_FILE=
JWT_SECRET=nilai-acak-yang-dibuat-env-init
OWNER_DATA_KEY=hasil-node-crypto-randomBytes-32-base64
```

Buat `OWNER_DATA_KEY` dengan perintah `node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"`. Kunci ini dipakai untuk enkripsi data identitas pemilik usaha. Simpan backup dan jangan pernah menggantinya setelah ada pengajuan tersimpan. Nilai `PROJECT_REF`, `HOST_POOLER`, dan username harus mengikuti URI dashboard, bukan disalin mentah dari contoh. Password dalam URI perlu di-URL-encode bila mengandung karakter seperti `@`, `#`, `/`, atau `:`. Gunakan password **database**, bukan password login akun Supabase.

Backend ini menyambung PostgreSQL secara langsung melalui `pg`/Drizzle. **Tidak perlu `SUPABASE_URL`, anon key, atau service role key untuk menjalankan alur ini.** Jangan menaruh database URI atau password di `client/.env`.

`MIGRATION_DATABASE_URL` boleh kosong jika `DATABASE_URL` memakai Session pooler port 5432. Jika memakai koneksi lain untuk runtime, isi variabel migrasi dengan direct connection atau Session pooler 5432. Migrasi menolak endpoint transaction pooler Supabase port 6543. Untuk koneksi yang membutuhkan sertifikat CA tambahan, unduh CA project dari Supabase dan isi `DATABASE_SSL_CA_FILE` dengan path file yang sesuai; koneksi remote tetap memverifikasi TLS.

Di Vercel, API otomatis mengalihkan host `*.pooler.supabase.com` tanpa port atau dengan port 5432 ke mode transaksi di port 6543. Pengaturan lokal dan migrasi tetap mengikuti URL aslinya. Jika memakai `DATABASE_SSL_CA_FILE=certs/supabase-root-ca.crt`, API membaca salinan CA yang disertakan dalam modul JavaScript. Saat rotasi CA, perbarui juga `server/src/db/supabase-ca.js` dan jalankan tes server.

Referensi: [Supabase — koneksi PostgreSQL](https://supabase.com/docs/guides/database/connecting-to-postgres).

## 5. Isi SMTP agar OTP benar-benar dikirim

Di file **`server/.env` yang sama**, isi konfigurasi dari penyedia email/SMTP:

```dotenv
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=akunpengirim@gmail.com
SMTP_PASS=abcdefghijklmnop
SMTP_FROM="PesanLokal <akunpengirim@gmail.com>"
OTP_TTL_SECONDS=600
OTP_RESEND_SECONDS=60
OTP_MAX_ATTEMPTS=5
OTP_SECRET=
```

`SMTP_FROM` harus alamat/domain pengirim yang diizinkan penyedia. Jika penyedia mewajibkan app password, gunakan app password tersebut. Untuk port **465**, biasanya gunakan `SMTP_SECURE=true`; port **587** memakai STARTTLS dengan `SMTP_SECURE=false`. Ikuti konfigurasi penyedia SMTP.

`OTP_SECRET` boleh kosong dan akan menggunakan `JWT_SECRET`. Jika diisi, gunakan nilai acak minimal 32 karakter. Bawaan OTP: **6 digit**, berlaku **10 menit**, jeda kirim ulang **60 detik**, maksimal **5 percobaan kode**. Kode disimpan sebagai hash dan tidak dikembalikan oleh API.

Jalankan pemeriksaan koneksi:

```powershell
npm run email:check --prefix server
```

Pemeriksaan ini menguji koneksi/TLS/autentikasi SMTP, **belum mengirim pesan**. Pengiriman ke kotak masuk dan verifikasi kode harus dicoba melalui aplikasi pada langkah 8. Jika SMTP belum diisi, backend menolak pengiriman dengan `EMAIL_DELIVERY_FAILED`; akun tidak otomatis dianggap terverifikasi.

Untuk pengembangan dengan kotak email lokal seperti Mailpit, backend development dapat memakai `SMTP_HOST=127.0.0.1`, port `1025`, `SMTP_SECURE=false`, user/password kosong, dan pengirim contoh. Email masuk ke mailbox lokal tersebut, bukan inbox internet. Jangan gunakan konfigurasi lokal ini untuk pengiriman produksi.

## 6. Konfigurasi frontend

Isi bawaan **`client/.env`** sudah sesuai backend port 5000:

```dotenv
API_PROXY_TARGET=http://localhost:5000
CLIENT_PORT=5173
```

Jika port backend diubah, sesuaikan `API_PROXY_TARGET`. Jika port frontend diubah, sesuaikan juga `CLIENT_ORIGIN` di backend. Restart proses setelah mengubah environment.

Konfigurasi proxy ini berlaku saat development. Browser tetap meminta `/api/...`; kredensial database dan SMTP hanya berada di server. Variabel `VITE_*` dapat terlihat di bundle browser, sehingga jangan gunakan awalan tersebut untuk secret.

## 7. Jalankan migrasi database dan aplikasi

```powershell
npm run db:push --prefix server
npm run db:encrypt-owner-docs --prefix server
npm run dev
```

`db:push` menjalankan migrasi SQL versioned dari `server/drizzle/`; tidak meminta kamu membuat tabel satu per satu. Migrasi baru melengkapi schema yang sudah ada. Jalankan pada database aplikasi yang sesuai sebelum menyalakan versi backend ini.

Atau gunakan dua terminal dari root repo:

```powershell
# Terminal backend
npm run dev --prefix server
```

```powershell
# Terminal frontend
npm run dev --prefix client
```

Alamat:

- Frontend: **http://localhost:5173**
- API health: **http://localhost:5000/api/health**

Cek koneksi database:

```powershell
Invoke-RestMethod http://localhost:5000/api/health
```

Response sehat memuat `status: ok` dan `dbTime`. Jika migrasi atau database gagal, selesaikan error tersebut sebelum mencoba daftar.

## 8. Uji daftar, OTP, dan login

1. Buka halaman **Daftar** dan gunakan email aktif milikmu, nomor HP baru, serta password minimal 8 karakter berisi huruf dan angka.
2. Pendaftaran publik selalu membuat akun **pelaku usaha**; kirim pendaftaran.
3. Halaman beralih ke **Verifikasi Email**. Periksa inbox dan spam; masukkan kode 6 digit terbaru.
4. Setelah kode benar, server membuat sesi dan mengarahkan ke halaman sesuai akun.
5. Untuk menguji penolakan, gunakan kode salah atau kode lama sesudah resend; akun tidak boleh mendapatkan sesi dari kode tersebut.
6. Tombol kirim ulang aktif setelah jeda server. Reload halaman dapat melanjutkan verifikasi; email dan waktu disimpan sementara tanpa password/OTP.
7. Jika pengiriman gagal, perbaiki SMTP dan restart backend, lalu gunakan **Kirim ulang kode OTP**. Akun pending tetap bisa diverifikasi.
8. Jika email salah ketik, pilih **Perbaiki email**, lalu kirim ulang pendaftaran dengan nomor HP dan password yang sama. Akun pending dapat diperbaiki setelah password dibuktikan; akun yang sudah terverifikasi tidak diubah melalui alur ini. Jeda kirim ulang tetap berlaku; tombol menampilkan waktu tunggu jika server meminta cooldown. Sesudah reload, isi kembali data pendaftaran karena password tidak disimpan di browser storage.
9. Login akun belum terverifikasi akan kembali ke halaman OTP. Login akun terverifikasi dapat memakai nomor HP atau email.

Aplikasi tidak memiliki akun demo; gunakan akun baru dengan email yang dapat menerima pesan. Akun lama yang dibuat sebelum migrasi email tetap memiliki jalur kompatibilitas; lihat [backend README](server/README.md).

## 9. Membuat admin (satu akun)

PesanLokal hanya memiliki **satu** akun admin. Isi data berikut di `server/.env` (atau secret deployment), jangan di frontend:

```dotenv
ADMIN_NAME="Administrator PesanLokal"
ADMIN_EMAIL=admin@domain-kamu.com
ADMIN_PHONE=081200000000
ADMIN_PASSWORD=password-admin-minimal-12-karakter-berisi-angka
```

Lalu jalankan:

```powershell
npm run db:seed-admin --prefix server
```

`npm run db:push --prefix server` juga menjalankan seeder ini otomatis setelah migrasi bila `ADMIN_EMAIL` diisi. Seeder:

- membuat admin dengan password ter-hash bcrypt dan email ditandai terverifikasi (berasal dari operator tepercaya);
- **tidak membuat admin kedua** dan **tidak menimpa password** bila admin sudah ada, sehingga aman dijalankan berulang pada deploy/restart;
- menolak bila `ADMIN_EMAIL`/`ADMIN_PHONE` sudah dipakai akun lain.

Database juga memiliki indeks unik `users_single_admin`, sehingga admin kedua ditolak meski dicoba lewat SQL. Jika database lama berisi lebih dari satu admin, migrasi `0002_single_admin` berhenti dengan pesan jelas; ubah admin tambahan menjadi `role = 'user'` lalu ulangi migrasi. Setelah admin dibuat, `ADMIN_PASSWORD` boleh dihapus dari `.env`. Pendaftaran publik tidak menerima role admin.

## 10. Error yang sering muncul

| Error/gejala | Tindakan |
|---|---|
| `Failed to resolve import "@phosphor-icons/react"` | Hentikan Vite, jalankan `npm ci --prefix client` dari root, lalu jalankan lagi. Paket sudah tercatat di lockfile frontend. |
| `motion/react` atau paket lain tidak ditemukan | Pasang dependensi pada folder yang benar dengan `npm run install:all`. |
| `EBADENGINE` / Vite menolak Node | Periksa `node -v`, gunakan Node.js 22.12+ dan buka ulang terminal. |
| `DATABASE_URL` kosong | Isi `server/.env`, bukan `.env` root/frontend. |
| `42P01` / tabel belum tersedia | Jalankan `npm run db:push --prefix server` pada database yang sama dengan API. |
| Gagal login PostgreSQL | Periksa URI dashboard, password database, URL-encoding password, dan status project. |
| Sertifikat TLS tidak dipercaya | Isi `DATABASE_SSL_CA_FILE` dengan CA project bila diperlukan. |
| `EMAIL_DELIVERY_FAILED` / OTP tidak masuk | Periksa SMTP dan alamat pengirim, jalankan `email:check`, cek spam dan dashboard pengiriman penyedia. |
| `OTP_COOLDOWN` | Tunggu sesuai `retry_after`, kemudian kirim ulang. |
| `OTP_INVALID` / `OTP_EXPIRED` | Pakai kode terbaru yang belum kedaluwarsa atau kirim ulang. |
| `OTP_ATTEMPTS_EXCEEDED` | Hentikan percobaan kode lama, tunggu jeda yang diminta lalu kirim kode baru. |
| Port Vite sudah dipakai | Hentikan proses lain atau ubah `CLIENT_PORT` dan `CLIENT_ORIGIN` secara konsisten. |
| Peta/data kosong | Pastikan backend dan database aktif, serta ada usaha berstatus approved di radius pencarian. Aplikasi tidak menampilkan data contoh. |
| `Belum ada akun admin` saat server start | Isi `ADMIN_*` di `server/.env`, lalu jalankan `npm run db:seed-admin --prefix server`. |
| `Ditemukan lebih dari satu akun admin` saat migrasi | Pilih satu admin yang dipertahankan, ubah sisanya menjadi `role = 'user'`, lalu jalankan migrasi lagi. |

Jika PowerShell menolak `npm.ps1` karena execution policy, perintah yang sama dapat dijalankan menggunakan `npm.cmd`, misalnya `npm.cmd run install:all`.

## 11. Build, tes, dan produksi

```powershell
npm run build
npm run lint --prefix client
$env:TEST_DATABASE_URL = 'postgresql://postgres:password@localhost:5432/pesanlokal_test'
npm test
```

Database tes harus terpisah dari data produksi. Tes integrasi membuat schema sementara dan menghapusnya setelah selesai. Untuk Linux/macOS, set variabel sebelum perintah, misalnya `TEST_DATABASE_URL='postgresql://...' npm test`.

Untuk produksi, atur environment backend termasuk `NODE_ENV=production`, `DATABASE_URL`, JWT, SMTP, dan `CLIENT_ORIGIN` yang sesuai; jalankan migrasi lalu `npm start --prefix server`. Sajikan `client/dist` melalui host frontend. Konfigurasikan **reverse proxy `/api` ke Express** dan fallback halaman SPA ke `index.html`. Vite dev proxy tidak ikut diterbitkan ke produksi.

Pekerjaan frontend saat ini mencakup sambungan email/OTP daftar dan login. Fitur backend baru seperti perubahan profil dan pengaturan admin tersedia melalui API; layar admin lama yang masih memakai localStorage memerlukan pekerjaan integrasi berikutnya. Daftar endpoint dan status fitur ada di [server/API.md](server/API.md).
