# PRD: Roket Tahun Baru Jogja 2027

## 1. Ringkasan
Website interaktif satu halaman untuk merayakan pergantian tahun. Pengguna melihat hitung mundur menuju **1 Januari 2027 pukul 00.00 WIB**, lalu sebuah roket kembang api meluncur **otomatis**, meledak, membentuk "2026" yang berubah menjadi "2027", dan ditutup ucapan selamat tahun baru. Pengguna juga bisa menyalakan roket sendiri dengan menggeser korek api ke sumbu.

Acuan visual: `design.md` dan gambar `referensi-adegan.jpg` (12 adegan). Jika keduanya berbeda, ikuti `design.md`.

## 2. Tujuan
1. Alur dan tampilan semirip mungkin dengan referensi.
2. Ledakan utama terjadi **tepat** pukul 00.00.00 WIB.
3. Bernuansa Yogyakarta (DIY).
4. Lancar di laptop dan HP.

## 3. Teknologi
- React + TypeScript (Vite), satu halaman, tanpa router, tanpa backend.
- Pemandangan: SVG. Partikel dan kembang api: satu `<canvas>` 2D di atasnya.
- Suara: Web Audio API, disintesis lewat kode. Tanpa file audio.
- Gambar: digambar dengan SVG/kode. Tanpa aset gambar dari luar, logo, atau merek.
- Font: Google Fonts.
- **Jangan** memakai Gemini API atau fitur AI apa pun. Tidak perlu API key.

## 4. Aturan waktu (paling penting)
```ts
const TARGET = Date.parse('2027-01-01T00:00:00+07:00'); // = 2026-12-31T17:00:00Z
const sisa = TARGET - (Date.now() + offsetServer);
```
- Jangan pakai `new Date(2027, 0, 1)`, karena itu mengikuti zona waktu perangkat.
- Jangan menghitung mundur dengan `sisa--` di `setInterval`. Selalu hitung ulang dari jam setiap frame, supaya tidak melenceng.
- Tampilan jam memakai `timeZone: 'Asia/Jakarta'`, berlabel "WIB · Yogyakarta".
- Sinkronisasi opsional: saat halaman dibuka, kirim `fetch(location.href, {method: 'HEAD', cache: 'no-store'})`, baca header `Date`, hitung `offsetServer`. Header ini hanya teliti sampai 1 detik, jadi pakai hanya jika selisihnya lebih dari 2 detik. Jika gagal, `offsetServer = 0`.
- Semua animasi otomatis adalah fungsi dari `t = sekarang - TARGET`. Jika tab sempat tidak aktif lalu dibuka lagi, animasi melompat ke posisi yang benar.

## 5. Alur layar
| Keadaan | Kapan | Isi |
|---|---|---|
| `GERBANG` | Pertama dibuka | Tombol "Siap merayakan", kolom nama (opsional), kolom harapan 2027 (opsional) |
| `MENUNGGU` | Sebelum T−10 detik | Pemandangan, hitung mundur jam:menit:detik, tombol "Latihan nyalakan" |
| `HITUNG_10` | T−10 s.d. T−6,5 | Angka raksasa, bunyi "tik" tiap detik |
| `LUNCUR` | T−6,5 s.d. T | Korek bergerak sendiri, sumbu terbakar, roket naik. Angka tetap menghitung sampai 1 |
| `RAYAKAN` | T ke atas | Rangkaian di bagian 6 |
| `MANUAL` | Dibuka setelah 1 Jan 2027 00.00 WIB + 30 detik | Judul "Nyalakan roket pertama 2027", pengguna menggeser korek sendiri |

Tombol "Siap merayakan" wajib ada karena browser memblokir suara sebelum ada ketukan. Ketukan itu juga mengaktifkan audio dan meminta Wake Lock agar layar tidak mati. Jika pengguna belum mengetuknya, countdown dan peluncuran **tetap berjalan** (tanpa suara). Gerbang otomatis hilang pada T−15 detik.

Jika halaman dibuka di tengah peluncuran (antara T−6,5 dan T+30), langsung masuk ke posisi waktu yang sesuai.

## 6. Jadwal otomatis
| t (detik) | Kejadian |
|---|---|
| −60 | Hitung mundur membesar, teks "Siap-siap!" |
| −10 | Angka raksasa 10…1 |
| −6,5 | Korek otomatis terangkat dan menyentuh ujung sumbu |
| −6,0 | Percikan merambat di sumbu (4 detik) |
| −2,5 | Roket menyala: cahaya oranye dan asap |
| −2,0 | Roket meluncur, kamera mengikuti ke atas |
| **0** | **Kilatan, gelombang kejut, ledakan besar** |
| +1,0 | Partikel berkumpul membentuk "2026" |
| +2,2 | Kembang api kecil menghantam angka "6" hingga pecah |
| +3,0 | Pecahan menyusun "7", menjadi "2027" |
| +4,5 | "2027" berubah perak lalu buyar |
| +5,5 | Membentuk "Happy New Year!" |
| +9,0 | Berubah menjadi "Sugeng Warsa Enggal!" |
| +12,5 | "Selamat Tahun Baru 2027, {nama}!" dan harapan pengguna |
| +15 | Tombol "Grand Finale" dan "Luncurkan lagi" |

## 7. Fitur

### Wajib (P0): meniru referensi
- Judul dan petunjuk "Geser korek ke sumbu"; keduanya memudar saat korek diangkat.
- Korek bisa diseret dengan mouse dan sentuhan. Jika kepala korek berjarak ≤ 40 px dari sumbu, sumbu menyala. Jika dilepas sebelum kena, korek kembali ke kotaknya.
- Alternatif keyboard: fokus ke korek, tekan Enter atau Spasi.
- Seluruh rangkaian di bagian 6.
- Setelah selesai: ketuk langit untuk meluncurkan kembang api di titik itu.
- "Grand Finale": kembang api beruntun selama 12 detik.
- "Luncurkan lagi": kembali ke adegan roket (mode manual).
- Tombol suara hidup/mati di kanan atas.

### Kreasi Jogja (P1)
- Siluet Tugu Jogja dan Gunung Merapi di latar.
- Gerobak angkringan dengan lampu teplok.
- Kucing oranye tidur di tembok; kaget dan melompat saat roket meluncur.
- Motif batik kawung pada roket.
- Bunyi penutup bernada gamelan (slendro), disintesis.
- Harapan pengguna digulung di badan roket, lalu muncul kembali di akhir.
- Grand Finale ditutup partikel bertuliskan "Jogja Istimewa".

### Tambahan (P2)
- Tombol "Simpan kartu ucapan" (PNG berisi nama dan pemandangan).
- Tombol layar penuh.

## 8. Mode latihan dan tes
- "Latihan nyalakan": menjalankan rangkaian manual dengan label "LATIHAN". Otomatis berhenti dan kembali ke countdown pada T−15 detik.
- "Tes countdown 15 detik" (di menu ⚙) atau parameter `?tes=15`: mengganti `TARGET` sementara menjadi `sekarang + 15 detik`. Tampilkan label "MODE TES" dan tombol "Keluar tes". Jangan disimpan permanen, agar muat ulang selalu kembali ke waktu asli.

## 9. Kebutuhan non-fungsional
- Target 60 fps di laptop, minimal 30 fps di HP kelas menengah.
- Maksimal 6.000 partikel di desktop, 2.500 di HP; `devicePixelRatio` dibatasi 2.
- Responsif mulai lebar 360 px, tanpa scroll.
- `prefers-reduced-motion`: tanpa kilatan penuh layar dan guncangan, partikel dikurangi.
- Kilatan layar tidak lebih dari 3 kali per detik, termasuk saat Grand Finale.
- Nama maksimal 24 karakter, harapan 80 karakter; disimpan di `localStorage` (bungkus dengan `try/catch`), tidak dikirim ke mana pun.

## 10. Kriteria selesai
- [ ] Perangkat diubah ke zona WIT atau London: hitung mundur tetap menuju 00.00 WIB.
- [ ] Mode tes 15 detik: peluncuran mulai sendiri tanpa disentuh, ledakan tepat di angka 0.
- [ ] Tab disembunyikan lalu dibuka lagi saat tes: posisi animasi tetap sesuai waktu.
- [ ] Korek bisa diseret di HP tanpa halaman ikut tergeser.
- [ ] "2026" berubah menjadi "2027" dengan hanya angka terakhir yang pecah.
- [ ] Teks ucapan tidak terpotong di layar 360 px.
- [ ] Tidak ada error di console.

## 11. Urutan pengerjaan
1. Logika waktu, keadaan, dan mode tes.
2. Pemandangan SVG (desktop dan HP).
3. Korek, sumbu, peluncuran roket.
4. Canvas partikel: ledakan dan pembentukan teks.
5. Suara.
6. Kreasi Jogja, lalu P2.
