# Dari Peta ke Pelanggan

**Bagaimana PesanLokal membantu warga menemukan UMKM dan mencapai lokasinya**

[Panduan peta](Panduan-Peta.md) · [Beranda proyek](README.md) · [Coba peta](https://pesan-local.vercel.app/explore) · [Instalasi](SETUP.md) · [Referensi API](server/API.md)

![PesanLokal](docs/assets/pesanlokal.svg)

## Masalah yang ingin diselesaikan

Bayangkan seseorang mencari tempat fotokopi di Semarang sebelum berangkat kuliah. Ia perlu tahu tempat mana yang sudah buka, apakah bisa mencetak berwarna, berapa harganya, dan jalan mana yang menuju ke sana. Kalau informasi itu tersebar di unggahan media sosial, percakapan, dan pin peta yang berbeda, ia harus mencocokkannya sendiri.

Di sisi lain, pemilik usaha kecil bisa saja sudah melayani pelanggan setiap hari, tetapi tokonya sulit ditemukan dari jalan utama. Satu pin tanpa foto depan, patokan, atau daftar layanan belum cukup membantu pelanggan baru.

PesanLokal menyatukan pencarian, etalase, dan petunjuk arah. Pelanggan bisa menilai pilihan sebelum berangkat. Pemilik bisa memperbarui informasi usahanya ketika harga, jam buka, atau layanan berubah.

## Kebutuhan dan solusi

| Kebutuhan | Cara PesanLokal menjawabnya | Cara menilai hasil |
| --- | --- | --- |
| Mencari usaha di kota lain | Peta memuat katalog publik. Pencarian membaca nama, alamat, kategori, dan menu. | Dari luar Papua, cari “Jayapura” dan periksa sebaran pin. |
| Membandingkan pilihan | Kartu dan detail usaha memuat harga, jam layanan, foto, fasilitas, dan ulasan. | Bandingkan dua tempat dengan layanan sejenis. |
| Menemukan pintu masuk | Alamat, patokan, foto depan, dan pin tersedia bersama rute. | Cocokkan lokasi terakhir di jalan dengan pin usaha. |
| Mengelola etalase | Pelaku usaha mengisi profil, menu, jadwal, dan promo. | Periksa perubahan yang sudah disetujui dari akun pengunjung. |
| Menjaga kualitas informasi | Admin meninjau pengajuan, laporan, dan ulasan. | Pastikan usaha tertunda atau ditangguhkan tidak muncul pada peta publik. |

## Perjalanan satu usaha

1. **Pemilik** mendaftar, memverifikasi email lewat OTP, lalu mengisi profil usaha dan menentukan titik di peta.
2. **Admin** memeriksa pengajuan. API publik hanya mengirim usaha yang disetujui, tidak ditangguhkan, dan tidak disembunyikan otomatis.
3. **Pelanggan** mencari tempat, membandingkan layanan, lalu membuka detail. Saat peta diperkecil, angka pada kelompok pin menunjukkan jumlah usaha di dalamnya.
4. **Pelanggan** memilih **Petunjuk Arah** atau **Rute**, memberi izin lokasi, memilih moda perjalanan, lalu menekan **Mulai navigasi**.
5. Setelah berkunjung, pelanggan dapat membagikan ulasan atau melaporkan informasi yang perlu diperiksa.

## Bagaimana navigasi bekerja

Peta membedakan tiga titik. **Lokasi pengguna** berasal dari perangkat. **Ujung rute** adalah titik yang bisa dicapai lewat jaringan jalan penyedia rute. **Pin usaha** ditentukan oleh pemilik. Ketiganya dapat berbeda, terutama untuk tempat di dalam gang atau kompleks.

```mermaid
flowchart TD
  A["Pilih usaha dan moda"] --> B{"Posisi tersedia?"}
  B -->|Tidak| C["Tampilkan opsi izin dan coba lagi"]
  C --> B
  B -->|Ya| D["Minta rute jalan ke OSRM"]
  D --> E["Mulai dan pantau GPS"]
  E --> F{"Posisi terhadap rute"}
  F -->|Di jalur| G["Perbarui belokan, jarak dan waktu"]
  G --> E
  F -->|Keluar jalur berulang| D
  F -->|Dekat pin tujuan| H["Tampilkan tiba dan hentikan pelacakan"]
```

### Dari koordinat ke instruksi

- Pengguna bisa memilih titik awal melalui alamat, koordinat, atau pin. Jika belum ada pilihan, browser mencoba mengambil lokasi perangkat. Titik manual dan posisi yang kurang akurat membuka pratinjau tanpa pelacakan. Titik bawaan tidak otomatis dipakai sebagai titik keberangkatan.
- Kamera mengikuti posisi dan berputar mengikuti arah perjalanan saat navigasi aktif. Geser peta untuk melihat sekitar atau gunakan **Sebelumnya** dan **Berikutnya** untuk meninjau langkah. Tekan **Ikuti lokasi saya** untuk kembali ke posisi aktual.
- Aplikasi mencocokkan pembacaan GPS dengan segmen jalan. Jarak ke belokan mengikuti panjang jalan sehingga tikungan ikut dihitung. Bagian rute yang telah dilewati berubah abu-abu.
- Jika dua pembacaan yang cukup akurat berturut-turut berada di luar jalur, aplikasi meminta rute baru dari posisi terkini. Jeda minimal 15 detik antara permintaan ulang membantu mengurangi respons berlebihan terhadap sinyal yang meloncat.
- Bila jalan berakhir sebelum pin, aplikasi menampilkan jarak langsung ke pin dan meminta pengguna memeriksa akses terakhir. Status tiba memerlukan jarak ke pin maksimal 20 meter dan akurasi GPS maksimal 30 meter.

### Batasan saat dipakai

Navigasi berjalan selama halaman aktif dan browser mengizinkan pembaruan lokasi. Gunakan HTTPS atau localhost. Layar terkunci, tab di latar belakang, gedung tinggi, dan koneksi lemah dapat mengganggu pembaruan. Koordinat asal dan tujuan dikirim ke layanan perutean saat meminta rute. Browser menghentikan pemantauan saat pengguna tiba, keluar dari navigasi, atau meninggalkan halaman peta.

Waktu tiba merupakan estimasi berdasarkan durasi rute dan proporsi jarak tersisa. Belum ada data kemacetan langsung. Moda motor memakai profil mobil sehingga pilihan jalannya bisa berbeda. Untuk panduan suara tersedia tautan ke Google Maps. Perhatikan rambu dan kondisi jalan, terutama bila petunjuk berbeda dengan kondisi lapangan.

## Arsitektur dan tanggung jawab

| Bagian | Tanggung jawab | Kode terkait |
| --- | --- | --- |
| React dan Leaflet | Menampilkan peta, pin, kamera, dan panel navigasi | [ExploreMap](client/src/components/ExploreMap.jsx) · [Lapisan peta](client/src/components/map/MapLayers.jsx) |
| Pencarian | Menafsirkan kata kunci dan mengurutkan hasil | [Smart Search](shared/smartSearch.mjs) |
| GPS dan OSRM | Mengambil geometri rute dan menghitung kemajuan perjalanan | [Routing](client/src/lib/routing.js) · [Navigasi](client/src/lib/navigation.js) |
| Express | Menangani autentikasi, akses pemilik, moderasi, dan daftar usaha publik | [API](server/API.md) |
| PostgreSQL dan Drizzle | Menyimpan akun, usaha, ulasan, dan relasi pemilik | [Skema](server/src/db/schema.js) |

## Masalah teknis yang pernah muncul

| Gejala | Penyebab | Perbaikan |
| --- | --- | --- |
| Peta kosong saat dibuka dari kota lain | Kamera berpusat pada lokasi bawaan dan hanya memperhitungkan sebagian hasil. | Sesuaikan tampilan setelah semua titik tersedia. |
| Pencarian kota lain kehilangan hasil | Batas radius pencarian berbeda dari cakupan peta. | Cari di katalog publik yang telah dimuat peta. |
| Pin terlihat berbaris | Data demo memakai selisih koordinat tetap. | Sebarkan titik simulasi di beberapa kelurahan dengan jarak minimum. |
| API sukses tetapi browser menolak data | Origin frontend belum diizinkan oleh API produksi. | Izinkan domain frontend yang berpasangan dengan backend tersebut. |
| Kamera melompat ke belokan yang masih jauh | Kamera memakai posisi manuver berikutnya. | Pisahkan posisi kamera, kemajuan GPS, dan pratinjau langkah. |

## Cara menguji

**Katalog demo** berisi 34 usaha Bogor, 33 Semarang, dan 33 Jayapura, masing-masing dengan tiga item. Gunakan data ini untuk menguji pencarian dan tampilan. Lokasi, kontak, dan usaha tersebut fiktif. Untuk uji perjalanan nyata, gunakan tujuan yang telah diverifikasi.

Dari direktori utama, jalankan pengujian geometri dan build antarmuka.

```sh
node --test client/test/navigation.test.mjs
npm run build
```

Untuk pengujian interaktif, gunakan simulasi geolokasi browser atau perangkat di lokasi yang dikenal.

| Skenario | Hasil yang diharapkan |
| --- | --- |
| Tolak izin lokasi, lalu aktifkan dan coba lagi | Tidak ada rute dari titik bawaan. Rute muncul setelah posisi tersedia. |
| Bergerak melewati belokan | Instruksi berganti dan jarak tersisa berkurang. |
| Geser peta, lalu tekan **Ikuti lokasi saya** | Kamera kembali mengikuti posisi terkini. |
| Keluar jalur beberapa kali | Rute dihitung ulang tanpa mengubah tujuan atau moda. |
| Dekati ujung jalan yang jauh dari pin | Pengguna melihat keterangan akses terakhir. |
| Tiba di pin atau keluar dari navigasi | Pemantauan GPS berhenti. |

## Apa yang perlu diukur selanjutnya

Jumlah usaha demo menunjukkan cakupan pengujian. Dampak bagi pelanggan dan pemilik masih perlu diukur. Tiga pertanyaan awal untuk uji lapangan adalah seberapa sering pencarian menghasilkan tempat yang relevan, berapa banyak pengunjung membuka petunjuk arah setelah membaca detail, dan seberapa sering pelanggan perlu meminta bantuan pemilik untuk menemukan pintu masuk.
