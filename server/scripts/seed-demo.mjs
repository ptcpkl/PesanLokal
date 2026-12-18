// From repo root: node server/scripts/seed-demo.mjs [--check | --check-images]
// Use a migrated demo database only. Set DEMO_PASSWORD (12+ characters) in server/.env.
// Sign in as umkm001@example.test through umkm100@example.test.
// Synthetic addresses and contacts. Never contact the numbers or publish as real listings.
import assert from 'node:assert/strict';
import bcrypt from 'bcrypt';
import { drizzle } from 'drizzle-orm/node-postgres';
import { createPool } from '../src/db/connection.js';
import { users, businesses } from '../src/db/schema.js';
import { parseBusiness } from '../src/validators/business.js';
import { CATEGORY_OPTIONS, DAYS } from '../../client/src/lib/businessForm.js';

// Subcategory | brand prefix | illustrative Unsplash photo | item, thousands of rupiah, details
const catalog = `
Warung makan|Dapur|1512058564366-18510be2db19|Nasi goreng 18 telur dan acar timun|Ayam bakar 25 sambal kecap dan lalap|Tempe penyet 12 sambal terasi
Kedai kopi|Kopi|1442512595331-e89e73853f31|Kopi susu 19 gula aren cair|Americano 15 dua shot espresso|Latte 22 susu segar dan espresso
Toko kue|Oven|1578985545062-69928b1d9587|Bolu cokelat 45 loyang kecil dengan ganache|Brownies 55 taburan kenari|Kukis 28 stoples isi sepuluh
Catering|Rantang|1555244162-803834f70033|Nasi kotak 28 ayam ungkep dan urap|Prasmanan 48 per orang termasuk buah|Snack box 16 tiga kue dan air mineral
Angkringan|Angkringan|1529563021893-cc83c992d75d|Nasi kucing 5 teri sambal merah|Sate usus 4 per tusuk bumbu bacem|Wedang jahe 8 jahe bakar dan serai
Bakso & mi|Mi Kuah|1569718212165-3a8278d5f624|Mi ayam 16 pangsit renyah|Bakso urat 20 kuah kaldu sapi|Mi bakso 24 tiga bakso dan sawi
Jajanan|Camilan|1563729784474-d77dbb933a9e|Donat 6 taburan gula halus|Cupcake 10 krim vanila|Puding 9 vla susu
Laundry|Laundry|1545173168-9f1947eebb7f|Cuci lipat 7 per kg selesai dua hari|Cuci setrika 10 per kg termasuk pewangi|Bed cover 35 ukuran queen
Penjahit|Jahit|1558769132-cb1aea458c5e|Permak celana 20 potong dan kelim|Jahit kemeja 120 bahan dari pelanggan|Ganti ritsleting 30 termasuk ritsleting standar
Pangkas rambut|Pangkas|1585747860715-2ba37e788b70|Potong klasik 30 termasuk penataan|Potong anak 20 usia di bawah dua belas|Cukur janggut 15 rapikan garis pipi
Bengkel motor|Bengkel|1558981806-ec527fa84c39|Ganti oli 65 termasuk oli motor matik|Servis ringan 80 cek rem dan busi|Tambal ban 15 per titik tubeless
Servis elektronik|Teknik|1518770660439-4636190af475|Diagnostik 35 pemeriksaan papan sirkuit|Servis kipas 60 jasa perbaikan motor|Servis TV 150 belum termasuk komponen
Fotokopi & cetak|Cetak|1562654501-a0ccc0fc3fb1|Fotokopi 1 tiga lembar A4|Cetak warna 3 per halaman A4|Jilid spiral 15 termasuk sampul bening
Toko sembako|Sembako|1542838132-92c53300491e|Beras 78 kemasan lima kg|Gula pasir 18 per kg|Minyak goreng 21 satu liter
Toko kelontong|Warung|1604719312566-8912e9227c6a|Mi instan 4 rasa ayam bawang|Sabun 7 batang aroma lemon|Air mineral 5 botol sedang
Agen gas & galon|Depot|1548839140-29a749e1cf4d|Isi ulang air 8 per galon|Galon bermerek 23 tukar galon kosong|LPG nonsubsidi 105 isi ulang tabung kecil
Toko pakaian|Busana|1441986300917-64674bd600d8|Kaos polos 65 katun combed|Kemeja 125 lengan panjang bahan linen|Celana 150 potongan lurus bahan twill
Toko bangunan|Material|1504148455328-c376907d081c|Palu 45 gagang kayu|Semen 69 per sak empat puluh kg|Cat tembok 135 putih interior lima kg
Konter pulsa|Seluler|1511707171634-5f897ff02aa9|Pulsa reguler 12 nominal sepuluh ribu|Paket internet 35 kuota utama lima GB|Kabel USB 29 tipe C panjang satu meter
`
  .trim()
  .split('\n')
  .map((line) => line.split('|'));
// Synthetic neighbourhood centres, never the location of a real merchant.
const districts = [
  [
    ['Bogor Tengah', 'Paledang', '16122', 'Ir. H. Juanda', -6.603, 106.793],
    ['Bogor Utara', 'Bantarjati', '16153', 'Pajajaran', -6.577, 106.807],
    ['Bogor Barat', 'Menteng', '16111', 'Dr. Sumeru', -6.582, 106.775],
    ['Bogor Timur', 'Baranangsiang', '16143', 'Bina Marga', -6.609, 106.817],
    ['Bogor Selatan', 'Batutulis', '16133', 'Batu Tulis', -6.625, 106.808],
    ['Tanah Sareal', 'Kedung Badak', '16164', 'K.H. Sholeh Iskandar', -6.564, 106.792],
  ],
  [
    ['Semarang Tengah', 'Pekunden', '50134', 'Pandanaran', -6.988, 110.416],
    ['Tembalang', 'Tembalang', '50275', 'Prof. Soedarto', -7.055, 110.437],
    ['Banyumanik', 'Srondol Wetan', '50263', 'Jati Raya', -7.075, 110.414],
    ['Candisari', 'Jatingaleh', '50254', 'Teuku Umar', -7.028, 110.422],
    ['Semarang Barat', 'Gisikdrono', '50149', 'Abdulrahman Saleh', -6.992, 110.381],
    ['Pedurungan', 'Tlogosari Kulon', '50196', 'Tlogosari Raya', -6.985, 110.461],
  ],
  [
    ['Jayapura Utara', 'Gurabesi', '99111', 'Ahmad Yani', -2.537, 140.703],
    ['Jayapura Selatan', 'Entrop', '99224', 'Kelapa Dua', -2.569, 140.684],
    ['Abepura', 'Kota Baru', '99351', 'Raya Abepura', -2.61, 140.655],
    ['Heram', 'Waena', '99358', 'Raya Sentani', -2.595, 140.627],
    ['Abepura', 'Vim', '99352', 'Perkutut', -2.626, 140.667],
    ['Heram', 'Yabansai', '99358', 'Kamp Wolker', -2.573, 140.639],
  ],
];

// Repeatable scatter, with separation checked against every earlier pin in the city.
function demoLocations(city, count) {
  let seed = 817 + city;
  const random = () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const points = [];
  for (let index = 0; index < count; index++) {
    const [kecamatan, kelurahan, postal_code, road, lat, lon] = districts[city][index % districts[city].length];
    for (let attempt = 0; ; attempt++) {
      assert(attempt < 500, 'Tidak ada ruang untuk titik demo baru');
      const angle = random() * 2 * Math.PI;
      const radius = Math.sqrt(random()) * 0.007;
      const latitude = Number((lat + Math.sin(angle) * radius).toFixed(6));
      const longitude = Number((lon + Math.cos(angle) * radius).toFixed(6));
      if (points.some(p => Math.hypot(latitude - p.latitude, longitude - p.longitude) < 0.0036)) continue;
      points.push({ kecamatan, kelurahan, postal_code, road, latitude, longitude });
      break;
    }
  }
  return points;
}
const regions = [['Bogor', 'Jawa Barat'], ['Semarang', 'Jawa Tengah'], ['Jayapura', 'Papua']];
const locations = regions.map((_, city) => demoLocations(city, Math.ceil((100 - city) / 3)));
const brands = ['Kenari', 'Mentari', 'Cendana', 'Pelangi', 'Meranti', 'Cakrawala'];
const image = (id) => 'https://images.unsplash.com/photo-' + id + '?auto=format&fit=crop&w=850&q=76';
const venues = [
  ['1501339847302-ac426a4a7cbb', '1517248135467-4c7edcad34c4', '1552566626-52f8b828add9'],
  ['1497366754035-f200968a6e72', '1497366811353-6870744d04b2', '1497366858526-0766cadbe8fa'],
  ['1441984904996-e0b6ba687e04', '1472851294608-062f824d29cc', '1441986300917-64674bd600d8'],
];
function makeDemo(i) {
  const [subcategory, prefix, product, ...items] = catalog[i % catalog.length];
  const group = CATEGORY_OPTIONS.findIndex((c) => c.subs.includes(subcategory));
  const category = CATEGORY_OPTIONS[group].key;
  const [kota, provinsi] = regions[i % 3];
  const { kecamatan, kelurahan, postal_code, road, latitude, longitude } = locations[i % 3][Math.floor(i / 3)];
  const number = String(i + 1).padStart(3, '0');
  const phone = '080000000' + number;
  const batch = Math.floor(i / catalog.length);
  const name = prefix + ' ' + brands[batch] + ' ' + kota;
  const menu = items.map((item) => {
    const [, title, amount, desc] = item.match(/^(.+?) (\d+) (.+)$/);
    return {
      name: title,
      price: Number(amount) * 1000 + batch * 500,
      desc: desc[0].toUpperCase() + desc.slice(1),
    };
  });
  const prices = menu.map((m) => m.price);
  const [first, second, third] = menu;
  const location = Math.floor(i / 3);
  const shop = venues[group];
  const { errors, values } = parseBusiness({
    name,
    category,
    subcategory,
    phone,
    menu,
    established_year: 2005 + (i % 20),
    description: `${name} menyediakan ${first.name.toLowerCase()} (${first.desc.toLowerCase()}), ${second.name.toLowerCase()}, dan ${third.name.toLowerCase()}. Temukan kami di Jl. ${road}, ${kelurahan}. Data simulasi.`,
    address_detail: {
      street: 'Jl. ' + road + ' No. ' + (location + 1),
      rt_rw: '00' + ((i % 8) + 1) + '/002',
      kelurahan,
      kecamatan,
      kota,
      provinsi,
      postal_code,
      landmark: 'Blok ' + brands[batch],
    },
    latitude,
    longitude,
    open_hours: Object.fromEntries(
      DAYS.map(({ key }) => [
        key,
        key === 'sun' && i % 2 ? 'Tutup' : ['07:00-21:00', '09:00-17:00', '08:00-20:00'][group],
      ]),
    ),
    services: {
      pickup: true,
      delivery: i % 4 !== 0,
      takeaway: group !== 2,
      dine_in: group === 0 && i % 19 !== 3,
    },
    payments: ['cash', 'qris', 'transfer', 'ewallet', 'debit'].slice(0, 2 + (i % 4)),
    amenities: ['parking', 'wifi', 'toilet', 'prayer', 'ac', 'outdoor', 'wheelchair', 'kids'].filter(
      (_, j) => (i + j) % 3 === 0,
    ),
    price_range: { min: Math.min(...prices), max: Math.max(...prices) },
    photos: {
      front: image(shop[batch % 3]),
      interior: image(shop[(batch + 1) % 3]),
      products: [image(product)],
    },
    website: 'https://umkm' + number + '.example.test',
    instagram: 'demo_umkm_' + number,
  });
  assert.deepEqual(errors, []);
  return {
    owner: {
      name:
        ['Dian', 'Rani', 'Eka', 'Bayu', 'Nina', 'Arif', 'Tari', 'Budi', 'Lia', 'Yoga'][i % 10] +
        ' ' +
        ['Putra', 'Lestari', 'Wijaya', 'Utama', 'Kusuma', 'Sari', 'Pratama', 'Saputra', 'Santoso', 'Permata'][
          Math.floor(i / 10)
        ],
      phone,
      email: 'umkm' + number + '@example.test',
      account_type: 'pelaku',
      email_verified_at: new Date(),
    },
    business: {
      ...values,
      photo_url: image(product),
      status: 'approved',
      reviewed_at: new Date(),
      promo: i % 4 === 0 ? 'Diskon 10% untuk pesanan pertama' : null,
    },
  };
}
const rows = Array.from({ length: 100 }, (_, i) => makeDemo(i));
for (const key of ['name', 'address', 'phone'])
  assert.equal(new Set(rows.map((r) => r.business[key])).size, 100);
for (const [city] of regions) {
  const local = rows.filter((r) => r.business.address_detail.kota === city);
  assert.deepEqual(
    new Set(local.map((r) => r.business.subcategory)),
    new Set(CATEGORY_OPTIONS.flatMap((c) => c.subs)),
  );
  console.log(city, local.length);
}
assert(rows.every((r) => r.business.menu.length === 3 && r.business.menu.every((m) => m.price && m.desc)));
async function verifyImages() {
  const urls = new Set(rows.flatMap(({ business: { photos: p } }) => [p.front, p.interior, ...p.products]));
  for (const url of urls) {
    const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
    assert(
      res.ok &&
        res.headers.get('content-type')?.startsWith('image/') &&
        (await res.arrayBuffer()).byteLength > 500,
      url,
    );
  }
  console.log(urls.size, 'gambar valid');
}
function seedConnection(raw) {
  if (!raw) return raw;
  const url = new URL(raw);
  // Supavisor shared pooler only. Keep direct, local and custom endpoints intact.
  if (url.hostname.endsWith('.pooler.supabase.com') && (!url.port || url.port === '5432')) {
    url.port = '6543';
    console.log('Seeder menggunakan Supabase transaction pooler (6543).');
    return url.href;
  }
  return raw;
}
async function seed() {
  const password = process.env.DEMO_PASSWORD;
  assert(
    process.env.NODE_ENV !== 'production' && password?.length >= 12 && Buffer.byteLength(password) <= 72,
    'Gunakan database demo dan isi DEMO_PASSWORD 12–72 byte',
  );
  const pool = createPool(seedConnection(process.env.MIGRATION_DATABASE_URL || process.env.DATABASE_URL), 1);
  try {
    const accounts = [];
    for (const { owner } of rows) accounts.push({ ...owner, password: await bcrypt.hash(password, 10) });
    await drizzle(pool).transaction(async (tx) => {
      const inserted = await tx
        .insert(users)
        .values(accounts)
        .onConflictDoNothing({ target: users.email })
        .returning({ id: users.id, email: users.email });
      const ids = new Map(inserted.map((u) => [u.email, u.id]));
      const shops = rows
        .filter((r) => ids.has(r.owner.email))
        .map((r) => ({ ...r.business, owner_id: ids.get(r.owner.email) }));
      if (shops.length) await tx.insert(businesses).values(shops);
      return shops.length;
    }).then(count => console.log('Baru', count, 'Email dilewati', 100 - count));
  } finally {
    await pool.end();
  }
}
switch (process.argv.slice(2).join(' ')) {
  case '--check':
    break;
  case '--check-images':
    await verifyImages();
    break;
  case '':
    await seed();
    break;
  default:
    throw Error('Opsi tidak dikenal');
}
