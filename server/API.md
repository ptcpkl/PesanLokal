# API PesanLokal

Base URL development: `http://localhost:5000/api`. Frontend Vite memanggil `/api` lewat proxy dari `client/.env`. Semua request dengan body memakai `Content-Type: application/json`. Endpoint terproteksi memakai `Authorization: Bearer <token>` dari verifikasi OTP atau login.

Data disimpan di PostgreSQL/Supabase melalui Express dan Drizzle. Supabase Auth/Data API tidak digunakan; jangan memasukkan password database, `JWT_SECRET`, atau key `service_role` ke frontend. Panduan instalasi dan variabel environment ada di [SETUP.md](../SETUP.md).

## 1. Akun, OTP email, dan profil

| Method dan path | Akses | Fungsi / body |
| --- | --- | --- |
| `POST /auth/register` | Publik, dibatasi | `{name, phone, email, password}`. Selalu membuat akun pelaku usaha (`role: user`, `account_type: pelaku`); field `role`/`account_type` dari klien diabaikan. |
| `POST /auth/verify-otp` | Publik, dibatasi | `{email, otp}`; OTP harus string enam digit, termasuk nol di depan. |
| `POST /auth/resend-otp` | Publik, dibatasi | `{email}`; cooldown dan batas percobaan berlaku. |
| `POST /auth/login` | Publik, dibatasi | `{phone, password}` atau `{email, password}`. |
| `GET /auth/me` | Login | Profil sendiri, jenis akun, jumlah usaha, dan halaman tujuan. |
| `PATCH /auth/me` | Login | Subset `{name, phone, account_type}`. `account_type` hanya dapat bernilai `pelaku` (untuk akun lama). Mengubah nomor HP juga memerlukan `current_password`. |
| `POST /auth/change-email` | Login, dibatasi | `{email, current_password}`. Email lama tetap aktif hingga email baru terverifikasi. |
| `PATCH /auth/password` | Login, dibatasi | `{current_password, password}`. Mengembalikan sesi baru dan mencabut sesi lama. |
| `POST /auth/logout` | Login | Mencabut semua sesi akun; HTTP 204. |

`phone` menerima format Indonesia `08…`, `628…`, atau `+628…`; gunakan bentuk yang sama ketika login lewat nomor HP. Email dinormalisasi menjadi huruf kecil. Password minimal delapan karakter, memuat huruf dan angka, dan maksimal 72 byte. Endpoint profil tidak menerima `id`, `role`, `email`, atau hash password sebagai field yang dapat diperbarui.

### Daftar → email → verifikasi

```json
POST /api/auth/register
{
  "name": "Pemilik Usaha",
  "phone": "081234567890",
  "email": "pemilik@example.com",
  "password": "password-unik-2026"
}
```

Pendaftaran yang emailnya diterima SMTP mengembalikan HTTP 201:

```json
{
  "message": "Kode verifikasi telah dikirim. Periksa inbox dan folder spam.",
  "verification_required": true,
  "email": "pemilik@example.com",
  "expires_in": 600,
  "resend_after": 60
}
```

**Respons ini belum berisi token login.** Baca kode pada inbox penerima, lalu:

```json
POST /api/auth/verify-otp
{
  "email": "pemilik@example.com",
  "otp": "012345"
}
```

HTTP 200 mengembalikan `{token, user}`. Simpan token ini untuk endpoint yang membutuhkan login. Respons `user` memuat `id`, `name`, `phone`, `email`, `email_verified_at`, `email_verified`, `role`, `created_at`, `account_type`, `business_count`, dan `landing`; tidak memuat hash password atau OTP. `GET/PATCH /auth/me` mengembalikan objek profil tersebut langsung, bukan wrapper `{user}`.

OTP disimpan sebagai HMAC di database, memiliki kedaluwarsa, cooldown, batas tebakan, dan hanya dapat dipakai sekali. Pengiriman ulang yang berhasil mengganti kode sebelumnya. Jika SMTP gagal, server mengembalikan HTTP 503 dengan `code: "EMAIL_DELIVERY_FAILED"`, bukan pesan sukses; akun tetap pending dan dapat dipulihkan dengan kirim ulang. Kode sebelumnya tetap berlaku bila percobaan kirim ulang gagal.

Untuk salah ketik email saat pendaftaran, kirim kembali `/auth/register` dengan nomor HP dan **password awal yang benar**, serta email yang diperbaiki. Hanya akun belum terverifikasi yang boleh diperbaiki dengan cara ini. Akun terverifikasi dan kredensial yang tidak cocok tetap ditolak sebagai duplikat. UI pendaftaran menyediakan jalan kembali untuk memperbaiki email.

Kode kesalahan yang perlu ditangani frontend:

| HTTP | `code` | Tindakan |
| --- | --- | --- |
| 400 | `OTP_INVALID` | Kode salah, format salah, atau sudah dipakai. |
| 400 | `OTP_EXPIRED` | Minta kirim ulang OTP. |
| 403 | `EMAIL_NOT_VERIFIED` | Arahkan ke verifikasi menggunakan `email` pada respons, setelah password login benar. |
| 409 | `ACCOUNT_EXISTS` | Nomor/email sudah dipakai atau sedang dipesan oleh proses perubahan email. |
| 429 | `OTP_COOLDOWN` | Tunggu `retry_after` detik; header `Retry-After` juga tersedia. |
| 429 | `OTP_ATTEMPTS_EXCEEDED` | Minta kode baru setelah cooldown. |
| 429 | `AUTH_RATE_LIMIT` | Tunggu sebelum mencoba endpoint autentikasi lagi. |
| 503 | `EMAIL_DELIVERY_FAILED` | Perbaiki SMTP, lalu kirim ulang. Jangan menganggap akun sudah terverifikasi. |

Token berlaku tujuh hari, tetapi middleware tetap membaca role dan status akun terbaru dari database. Perubahan password/email, logout, atau penangguhan akun mencabut token lama melalui `token_version`. Klaim role dari klien tidak menentukan hak admin.

### Akun lama dan admin

Migrasi mempertahankan akun lama yang belum mempunyai email. Akun tersebut tetap dapat login lewat nomor HP/password, lalu mendaftarkan email dengan `/auth/change-email` dan `/auth/verify-otp`. Kewajiban OTP berlaku untuk akun baru. Jangan mengubah `email_verified_at` untuk melewati proses verifikasi pengguna.

Aplikasi memiliki **tepat satu admin**, dibuat oleh `npm run db:seed-admin` (juga otomatis setelah `npm run db:migrate` bila `ADMIN_EMAIL` diisi) dari `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PHONE`, dan `ADMIN_PASSWORD` di `server/.env`. Seeder idempoten: bila admin sudah ada, tidak ada akun baru dan password tidak ditimpa. Indeks unik parsial `users_single_admin` membuat database menolak admin kedua. Admin login lewat `POST /auth/login` seperti pengguna lain; tidak ada password admin bawaan di kode. Akun admin tidak dapat mendaftarkan usaha (`POST /businesses` → 403).

## 2. Usaha, daftar usaha, dan data peta

| Method dan path | Akses | Fungsi |
| --- | --- | --- |
| `GET /businesses?lat=-7.978&lng=112.631` | Publik | Semua usaha tayang diurutkan menurut jarak. |
| `GET /businesses/search?q=warung&lat=-7.978&lng=112.631` | Publik | Pencarian tanpa batas radius pada 500 usaha terdekat, maksimal 100 hasil. `{parsed, results}`. |
| `GET /businesses/:id` | Publik | Detail usaha yang tayang. |
| `GET /businesses/mine` | Login | Semua usaha milik akun, status/reason, metrik, jumlah ulasan/laporan. |
| `POST /businesses` | Login | Menyimpan pendaftaran usaha; HTTP 201, biasanya `pending`. |
| `PUT /businesses/:id` | Pemilik | Perbarui informasi lengkap; perubahan kembali ke antrean `pending`. |
| `PATCH /businesses/:id/ops` | Pemilik | `{promo, promo_until, is_open}` untuk usaha yang disetujui. |
| `DELETE /businesses/:id` | Pemilik | Hapus usaha sendiri beserta data relasinya; HTTP 204. |
| `POST /businesses/:id/metrics` | Publik, dibatasi | `{kind: "view"}` atau `{kind: "contact"}`. |

Body tambah/update mengikuti `client/src/lib/businessForm.js`:

```json
{
  "name": "Warung Lokal",
  "category": "kuliner",
  "subcategory": "Warung",
  "description": "Warung masakan rumahan dengan menu harian lokal.",
  "phone": "081234567890",
  "latitude": -7.978,
  "longitude": 112.631,
  "address_detail": {
    "street": "Jalan Lokal Nomor 10",
    "kelurahan": "Klojen",
    "kecamatan": "Klojen",
    "kota": "Malang"
  },
  "open_hours": {"mon": "08.00–17.00"},
  "payments": ["cash", "qris"],
  "photos": {
    "front": "https://example.com/foto-depan.jpg",
    "interior": "https://example.com/foto-dalam.jpg",
    "products": []
  }
}
```

Field opsional lain: `established_year`, `website`, `instagram`, `price_range`, `services`, `amenities`, `menu`, dan `owner_id_doc`. Kategori saat ini `kuliner`, `jasa`, `toko`, sesuai form frontend. Foto menerima URL HTTPS atau data URL JPEG/PNG/WebP terbatas ukuran. `owner_id_doc` bersifat privat dan tidak dikirim pada endpoint publik. Usaha pending, ditolak, ditangguhkan admin, atau disembunyikan otomatis tidak tampil di peta/pencarian/detail/favorit publik. API peta komando admin tetap dapat melihat status moderasinya.

## 3. Ulasan, favorit, dan laporan pengguna

| Method dan path | Akses | Fungsi / body |
| --- | --- | --- |
| `GET /businesses/:id/reviews` | Publik | Hanya ulasan yang dipublikasikan pada usaha tayang. |
| `POST /businesses/:id/reviews` | Login | `{rating: 1..5, comment}`; satu ulasan per akun/usaha. Kirim ulang memperbarui ulasan. |
| `DELETE /businesses/:id/reviews/mine` | Login | Menghapus ulasan sendiri; HTTP 204. |
| `POST /businesses/:id/reports` | Login | `{reason, detail}`; hanya satu laporan terbuka per akun/usaha. Duplikat HTTP 409. |
| `GET /favorites` | Login | Daftar usaha favorit akun. |
| `PUT /favorites/:id` | Login | Tambah favorit secara idempoten; HTTP 204. |
| `DELETE /favorites/:id` | Login | Hapus favorit; HTTP 204. |

Alasan laporan: `not_found`, `closed`, `wrong_location`, `wrong_info`, `fake`, `other`. Ulasan yang masih pending/ditolak tidak dihitung pada rating dan jumlah ulasan publik. Jika `reviewMod` aktif, mengubah ulasan yang sudah disetujui mengembalikannya ke status pending.

## 4. Backend admin

Seluruh endpoint di bawah `/admin` membutuhkan akun `admin` aktif. Pengguna biasa mendapat HTTP 403.

| Method dan path | Fungsi |
| --- | --- |
| `GET /admin/users?after=0&q=nama-atau-email` | Data peserta/pengguna: nama, nomor, email/verifikasi, role, jenis akun, status. Maksimal 100, lanjutkan dengan `after=<id-terakhir>`. |
| `PATCH /admin/users/:id/status` | `{suspended: true/false}` untuk akun pengguna biasa; penangguhan mencabut sesi. |
| `GET /admin/businesses` | Daftar usaha dan koordinat/status untuk peta komando. |
| `GET /admin/businesses/pending` | Antrean lengkap termasuk dokumen dan informasi pemilik untuk verifikasi. |
| `PATCH /admin/businesses/:id/status` | `{status: "approved"/"rejected", reason, checks, reason_codes}`. Penolakan wajib alasan. |
| `PATCH /admin/businesses/:id/visibility` | `{suspended: true/false}` untuk takedown/pemulihan oleh admin. |
| `GET /admin/stats` | Jumlah usaha menurut status. |
| `GET /admin/overview?days=30` | Statistik akun, usaha, kategori, tren harian, ulasan, laporan, umur antrean, dan titik peta. |
| `GET /admin/reports?status=open` | Filter `open`, `resolved`, `dismissed`, atau `all`; maksimal 250 laporan. |
| `PATCH /admin/reports/:id` | `{status: "resolved"/"dismissed", suspend, note}`; keputusan dicatat. |
| `GET /admin/reviews?status=pending` | Daftar ulasan untuk moderasi. |
| `PATCH /admin/reviews/:id/status` | `{status: "published"/"rejected", note, expected_created_at}`; kirim timestamp versi ulasan yang benar-benar ditinjau. Perubahan bersamaan menghasilkan HTTP 409. |
| `DELETE /admin/reviews/:id` | Menghapus ulasan melanggar; HTTP 204. |
| `GET /admin/settings` | Pengaturan tersimpan/default. |
| `PATCH /admin/settings` | Mengubah sebagian key pengaturan di bawah. Field tak dikenal atau tipe salah ditolak. |
| `GET /admin/activity` | Riwayat keputusan admin dan perubahan pengaturan dari database. |
| `GET /admin/notifications?limit=50` | `{items, unread_count, total}` untuk notifikasi 30 hari terakhir; `limit` 1–100. |
| `PATCH /admin/notifications/:key` | `{read: true/false}`; key `submission:<id>` atau `report:<id>`. Status baca per admin. |

“Data peserta” pada aplikasi ini adalah data akun pengguna. Tidak ada form peserta acara/pelatihan terpisah pada frontend saat ini.

### Pengaturan dan efeknya

| Key | Default | Perilaku backend |
| --- | --- | --- |
| `strict` | `true` | Foto depan/interior dan nomor kontak wajib. Saat nonaktif, boleh kosong; data yang diisi tetap divalidasi. Format nomor diperiksa, bukan kepemilikan nomor melalui SMS. |
| `autoPub` | `false` | Usaha **baru** boleh langsung tayang bila pemilik mempunyai usaha yang sebelumnya disetujui admin. Email terverifikasi saja tidak memenuhi syarat. Perubahan usaha tetap ditinjau ulang. |
| `reviewMod` | `false` | Ulasan baru/yang diubah masuk pending ketika aktif. Menonaktifkan toggle tidak otomatis menerbitkan ulasan yang ditolak. |
| `reportFirst` | `true` | Laporan terbuka diprioritaskan dalam daftar admin/notifikasi. |
| `autoHide` | `false` | Tiga pelapor berbeda dengan laporan terbuka menyembunyikan usaha. Resolusi laporan dan perubahan toggle menghitung ulang; takedown manual admin tetap dipertahankan. |
| `notifNew` | `true` | Tampilkan notifikasi pendaftaran usaha. |
| `notifReport` | `true` | Tampilkan notifikasi laporan. |
| `email` | `true` | Izinkan pengiriman ringkasan admin; penjadwal masih perlu opt-in environment. |
| `sla` | `24` | Target 24 jam sesuai UI; nilai lain ditolak. |

`checks` pada keputusan verifikasi adalah objek boolean dan `reason_codes` adalah array kode alasan; keduanya disimpan di audit log, bersama aktor dan waktu keputusan. Hanya data yang telah disimpan di database yang digunakan untuk statistik backend.

Untuk moderasi ulasan, salin string `created_at` dari respons **admin** langsung ke `expected_created_at` tanpa parsing atau format ulang. Nilai ini mempertahankan enam digit pecahan detik PostgreSQL; mengubahnya melalui JavaScript `Date` akan menghilangkan presisi dan menghasilkan konflik versi.

### Ringkasan email admin

`ADMIN_DIGEST_ENABLED=false` secara default. Aktifkan setelah SMTP siap, gunakan `ADMIN_DIGEST_HOUR=8` dan `ADMIN_DIGEST_TIMEZONE=Asia/Jakarta` untuk jadwal pagi WIB. Proses server harus tetap berjalan; ketika menyala setelah jam kirim, ia dapat mengirim ringkasan hari tersebut. `npm run email:digest --prefix server` menjalankan pengiriman manual oleh operator, tetap menghormati `settings.email` dan catatan pengiriman harian.

Penerima hanya admin aktif yang alamat emailnya sudah terverifikasi. Ringkasan berisi jumlah antrean, antrean lewat SLA, laporan terbuka, dan ulasan pending. Database lock dan jurnal membatasi duplikasi antarproses dan pengulangan normal. **SMTP bukan transaksi database**: jika SMTP menerima email tetapi proses mati sebelum jurnal tersimpan, percobaan ulang dapat mengirim duplikat. SMTP menerima pesan juga bukan bukti bahwa email telah masuk inbox; uji pengiriman pada provider yang dipilih.

## 5. Cakupan frontend dan pengujian

Halaman daftar sekarang mempunyai email, input OTP, kirim ulang, dan pemulihan akun belum diverifikasi. Login menerima email atau nomor HP. Formulir usaha, peta, daftar pengguna, ulasan/laporan, dan banyak fitur admin sebelumnya sudah memanggil API.

**Layar pengaturan admin/riwayat verifikasi masih menyimpan preferensi tampilan di perangkat**, dan belum ada layar edit profil. Toggle lokal tersebut belum mengubah pengaturan backend sampai frontend memanggil `PATCH /admin/settings`. Aplikasi tidak memiliki akun demo maupun data usaha contoh; frontend selalu memakai API ini.

Tes backend membutuhkan `TEST_DATABASE_URL` PostgreSQL khusus pengujian. Setiap suite membuat dan menghapus skema acak. Cakupan: upgrade baseline tanpa kehilangan akun, migrasi idempoten/RLS, seeder satu admin (idempoten, hash, penolakan admin kedua), daftar→SMTP lokal→OTP→login, kegagalan SMTP, kode salah/kedaluwarsa/pakai ulang, akses antarperan, CRUD usaha, rating/favorit/laporan, pengaturan/moderasi, pembatasan profil, notifikasi, serta ringkasan admin melalui SMTP lokal. Tidak ada email ke inbox eksternal dalam tes otomatis.

```powershell
$env:TEST_DATABASE_URL = 'postgresql://postgres:PASSWORD@localhost:5432/pesanlokal_test'
npm test --prefix server
npm run build --prefix client
```

Workflow GitHub Actions menjalankan tes PostgreSQL dan build frontend pada pull request serta push ke `main`. Pengiriman email produksi dan koneksi ke project Supabase milik pengguna perlu dikonfigurasi dengan kredensial sebenarnya sesuai panduan setup.
