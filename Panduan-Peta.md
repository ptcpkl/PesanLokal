# Peta PesanLokal

[Buka peta](https://pesan-local.vercel.app/explore) · [Cerita proyek](Dari-Peta-ke-Pelanggan.md) · [Instalasi lokal](SETUP.md)

**Rencanakan rute di laptop, iPhone, atau Android dengan atau tanpa GPS.** Hanya pelacakan langsung yang membutuhkan pembaruan lokasi akurat.

## Pilih titik awal tanpa GPS

1. Tekan tombol pin di atas tombol bidik pada peta. Kalau sudah memilih usaha, tekan **Rute → Pilih titik awal** atau **Pilih lokasi manual**.
2. Ketik alamat beserta kotanya atau masukkan koordinat seperti `-6.600000, 106.800000` lalu tekan ikon pencarian. Pencarian alamat mencakup Indonesia. Kamu juga bisa mengetuk atau menggeser peta hingga pin berada di lokasi yang kamu inginkan.
3. Periksa posisi pin dan tekan **Gunakan titik ini**. Jika rute sudah terbuka, jalur otomatis dihitung ulang. Jika belum, cari usaha dan pilih **Rute**. Titik pilihan tetap dipakai selama halaman peta terbuka, termasuk saat berganti moda.
4. Tekan **Pratinjau rute**, lalu **Berikutnya** atau **Sebelumnya** untuk melihat belokan. Peta tidak melacak gerakan dalam pratinjau.
5. Untuk beralih ke lokasi perangkat, keluar dari pratinjau dan tekan **GPS** di samping titik awal.

Jika laptop hanya memberi lokasi perkiraan, cek angka galat dan koreksi pin sebelum berangkat. Titik awal manual tidak disimpan setelah halaman dimuat ulang. Alamat yang dicari dikirim ke Nominatim. Saat meminta rute, koordinat awal dan tujuan dikirim ke penyedia rute.

## Mulai dari HP

1. Aktifkan lokasi perangkat dan buka [halaman peta](https://pesan-local.vercel.app/explore) melalui Chrome atau Safari. Jika tautan dibuka dari aplikasi chat, pilih **Buka di browser**.
2. Pilih **Izinkan** ketika browser meminta lokasi. Aktifkan **Lokasi presisi** jika tersedia. Peta akan mengarah ke titik biru milikmu. Tautan yang sudah memuat tujuan atau pencarian tetap menampilkan tujuan atau hasilnya.
3. Ketik nama usaha, kota, kategori, atau menu. Tekan tombol cari berwarna kuning. Ketuk pin atau buka **Daftar** untuk memilih usaha. Hapus kata kunci untuk menyembunyikan hasilnya.
4. Pilih **Rute**, pilih moda seperti **Jalan kaki**, lalu tekan **Mulai navigasi**. Tunggu posisi GPS terbaca dan mulai bergerak. Arah perjalanan akan menghadap ke atas layar.
5. Geser peta atau gunakan **Sebelumnya** dan **Berikutnya** untuk melihat jalur. Ketuk **Ikuti lokasi saya** untuk melanjutkan gerak kamera. Tekan **×** untuk keluar.

Rotasi mengikuti arah perjalanan. Memutar HP saat berdiri diam belum tentu mengubah arah peta. Jika perangkat tidak memberi informasi arah, aplikasi membandingkan posisi berurutan setelah perpindahan cukup besar dibanding galat GPS.

> Biarkan halaman terbuka di layar selama navigasi. Peramban bisa menjeda pembaruan saat layar terkunci. Atur tujuan sebelum berangkat. Sebagian pin adalah usaha demo dengan koordinat simulasi.

## Simulasi di laptop tanpa berjalan

Gunakan Chrome atau Edge di komputer. Buka halaman peta lewat HTTPS atau [localhost](http://localhost:5173/explore) bila proyek berjalan di laptop.

1. Tekan **F12** atau **Ctrl + Shift + I**. Di Mac, gunakan **⌘ + ⌥ + I**.
2. Di DevTools, buka menu **⋮ → More tools → Sensors**. Alternatifnya, tekan **Ctrl + Shift + P** di DevTools, ketik **Show Sensors**, lalu tekan Enter.
3. Pada **Location**, pilih **Other…** atau lokasi khusus. Masukkan titik A dari tabel. Gunakan tanda titik sebagai pemisah desimal. Jika ada kolom **Accuracy**, isi 5 meter.
4. Muat ulang halaman, izinkan lokasi, lalu cari **Teknik Meranti Bogor** bila data demo tersedia. Pilih **Rute → Jalan kaki → Mulai navigasi**.
5. Biarkan DevTools terbuka. Ganti ke titik B, tunggu titik biru berpindah, lalu ganti ke titik C. Beri jeda beberapa detik setiap kali. Untuk uji ini, cukup ubah satu kolom per langkah.
6. Kembalikan **Location** ke **No override**, lalu muat ulang halaman agar browser kembali memakai lokasi asli.

| Titik | Latitude | Longitude | Yang diamati |
| --- | ---: | ---: | --- |
| A | -6.600000 | 106.800000 | Peta memusat ke area Bogor |
| B | -6.600000 | 106.800300 | Bergerak ke timur, jalan ke timur menghadap atas |
| C | -6.599700 | 106.800300 | Bergerak ke utara, kamera kembali menghadap utara |

Ketiga titik ini menguji gerakan kamera. Karena titiknya belum tentu berada di garis rute, aplikasi bisa menghitung ulang jalur. Untuk menguji status tiba, gunakan titik di sepanjang garis menuju pin yang dipilih.

## Jika fitur tidak berjalan

| Gejala | Langkah yang bisa dicoba |
| --- | --- |
| Tidak ada titik biru | Periksa izin lokasi sistem dan izin situs di browser. Muat ulang atau tekan tombol bidik pada peta. Tanpa akses lokasi, pilih pin secara manual. |
| Peta lokal bisa dibuka di HP, GPS tidak aktif | Gunakan alamat HTTPS. Alamat HTTP jaringan lokal seperti 192.168.x.x dapat dibatasi browser. |
| Lokasi belum akurat | Cari area terbuka dan tekan **Coba lagi**. Pratinjau tetap tersedia. Pelacakan langsung memerlukan akurasi 65 meter atau lebih baik dan dukungan pembaruan posisi. |
| Kamera berhenti atau tidak berputar | Tekan **Ikuti lokasi saya**, pastikan navigasi aktif, lalu bergerak beberapa meter. Posisi yang sama berulang kali tidak menunjukkan arah. |
| DevTools tidak memperbarui koordinat | Pastikan tab yang diuji sama dengan tab DevTools. Gunakan Chrome atau Edge desktop dan periksa kembali izin lokasi. Mode layar HP saja hanya mengubah ukuran tampilan. |
| Jalur tidak muncul | Periksa koneksi, pilih moda lain atau gunakan **Lanjutkan di Google Maps** bila tersedia. |
