# design.md: Roket Tahun Baru Jogja 2027

Gaya: ilustrasi datar (flat vector) yang hangat, seperti buku cerita. Langit malam di atas kota, satu roket di tembok atap, kembang api dari ribuan titik cahaya. Acuan: `referensi-adegan.jpg`. Warna dan posisi di bawah adalah perkiraan dari rekaman kamera, bukan kode asli.

Abaikan logo TikTok, nama akun, dan merek pada kotak korek yang terlihat di gambar referensi.

## 1. Warna
```css
:root {
  --langit-atas: #0B1234;
  --langit-tengah: #24376E;
  --langit-bawah: #6F6FBA;
  --horizon: #B77BB0;
  --gedung: #2E4C86;
  --jendela: #F2C76B;
  --tembok: #7E97AE;
  --tembok-bayang: #4F6680;
  --jembatan: #EDEBFA;
  --pilon-merah: #E2503F;
  --kabel-pink: #F29AD0;
  --kabel-cyan: #8FE3F0;
  --emas: #F6B21A;
  --oranye: #E87A0C;
  --merah-roket: #D9452B;
  --krem: #F7E7B5;
  --botol: rgba(120, 205, 190, .55);
  --sumbu: #E9C766;
  --teks: #F6E6B8;
  --tombol-gelap: #1F2A44;
}
```
Langit: `linear-gradient(180deg, atas 0%, tengah 45%, bawah 80%, horizon 100%)`.

## 2. Tipografi
| Peran | Font | Ukuran |
|---|---|---|
| Judul dan ucapan | Shrikhand | `clamp(32px, 5.5vw, 84px)` |
| Angka 2026/2027 dan hitung mundur | Fraunces 900 | angka raksasa `min(30vw, 42vh)` |
| Petunjuk, tombol, jam | Nunito 600/800 | 14–18 px, `tabular-nums` |

Muat font dengan `document.fonts.load()` **sebelum** mengambil titik partikel dari teks.

## 3. Komposisi
Dua layout SVG, keduanya `preserveAspectRatio="xMidYMax slice"`.

**Desktop, viewBox 1600×1000**
| Elemen | Posisi |
|---|---|
| Judul | tengah atas, 12% tinggi layar; petunjuk di 22% |
| Roket | pusat x=800, ujung y=440, pangkal badan y=710, lebar 75 |
| Botol | x=800, y=700–960, lebar 85 |
| Kotak korek | x=1090, y=820–960, lebar 95 |
| Ujung sumbu | (985, 925) |
| Pilon jembatan | x=970, puncak y=560 |
| Kabel | menyebar dari x=480 sampai 1470 |
| Dek jembatan | y=860 |
| Tembok atap | y=930–1000, selebar layar |
| Tugu (P1) | x=360, di belakang jembatan, tinggi 260 |
| Merapi (P1) | kiri jauh, puncak (260, 620), opasitas .5 |

**HP potret, viewBox 600×1200:** roket x=300 (ujung y=630), kotak korek x=450, pilon x=390, dek y=1040, tembok y=1120. Judul jadi 2 baris.

## 4. Lapisan (belakang ke depan)
1. Gradasi langit, 120 bintang kecil berkelip pelan.
2. Merapi, lalu siluet gedung dengan sedikit jendela kuning.
3. Jembatan kabel.
4. Tembok atap, botol, roket, sumbu, kotak korek, angkringan, kucing.
5. Canvas partikel.
6. Teks dan tombol (HTML).

## 5. Komponen
**Roket.** Kerucut emas; badan merah-oranye dengan bintang kecil; label krem bertuliskan "2027"; pita garis miring hijau toska dan krem; cincin merah di pangkal; tongkat kayu masuk ke botol. Motif kawung tipis pada kerucut.

**Botol.** Kaca toska tembus pandang dengan leher ramping dan satu garis pantulan putih.

**Sumbu.** Tali kuning dari pangkal roket, turun di samping botol, melingkar satu kali di atas tembok, berakhir dekat kotak korek. Buat sebagai satu `<path>`; bagian yang terbakar dihapus dengan `stroke-dashoffset`, posisi percikan dari `getPointAtLength()`.

**Kotak korek.** Desain sendiri: kotak merah-oranye, medali krem bergambar Tugu, tulisan "Korek Jogja". 3 batang korek menyembul; satu bisa diseret. Saat diseret, muncul api kecil dengan pendar.

**Jembatan.** Pilon putih ramping, bagian atas bergaris merah, lampu merah berkedip di puncak. 9 kabel di tiap sisi. Lampu kabel berganti warna pelan pink → putih → cyan, siklus 6 detik. Deretan titik lampu di dek.

**Hitung mundur.** Di `MENUNGGU`: tiga kotak kaca buram (Jam, Menit, Detik) di bawah judul, dengan teks kecil "Menuju 2027 · WIB Yogyakarta". Di 10 detik terakhir: satu angka raksasa di tengah atas, masuk dengan skala 1,6 → 1 lalu memudar.

**Tombol akhir.** Di bawah tengah: petunjuk "Ketuk langit untuk menyalakan kembang api", lalu "Grand Finale" (latar emas, teks cokelat tua) dan "Luncurkan lagi" (latar gelap, teks krem). Radius 14 px, tinggi minimal 48 px.

## 6. Gerak
**Sumbu menyala:** percikan kuning-putih dengan 8–15 bunga api per frame, meninggalkan jejak abu.

**Roket menyala:** pendar oranye radius 180, semburan api di bawah, asap putih menyebar di tembok, roket bergetar ±2 px.

**Meluncur (2 detik, ease-in):** kamera naik. Tembok turun dan keluar layar (+30% tinggi), jembatan turun sedikit (+13%), bintang paling lambat (+4%). Ekor api panjang keemasan, garis-garis putih jatuh sebagai kesan kecepatan, satu gumpalan awan lewat. Roket mengecil menjadi 0,6.

**Kilatan (0,35 detik):** layar berwarna emas, inti putih, satu cincin gelombang kejut membesar lalu memudar.

**Ledakan (1 detik):** 3 cincin konsentris; dalam biru-putih, tengah krem, luar emas-oranye. Tiap partikel punya gravitasi, hambatan udara, ekor pendek, dan kelip. Blending `lighter`.

## 7. Teks dari partikel
1. Gambar teks di canvas tersembunyi.
2. Ambil titik setiap 4–6 px pada piksel yang terisi.
3. Tiap partikel bergerak ke titiknya dengan pegas (`v += (target − p) * 0.06; v *= 0.82`).
4. Warna "2026/2027": gradasi vertikal krem `#FBF0CC` (atas) → emas `#F6B21A` → oranye `#E87A0C` (bawah).
5. Setelah terbentuk, isi teks solid perlahan muncul di balik partikel agar tajam.

**Pergantian 6 → 7:** hanya partikel digit terakhir yang dilempar keluar oleh kembang api kecil dari kanan, lalu partikel baru menyusun "7". Tiga digit lain diam.

**Ucapan:** warna perak-krem. "Happy New Year!" satu baris di desktop (lebar 90% layar), pusat y=36%. Di HP pecah 2–3 baris.

## 8. Kembang api ketukan dan finale
- Ketuk langit: roket kecil naik dari bawah ke titik ketukan (0,6 detik), meledak dengan cincin kejut, langit berpendar sewarna ledakan (opasitas maks .25).
- Palet acak: emas, putih-perak, cyan, pink, hijau.
- Bentuk: bulat, bercincin, dedalu (jatuh panjang), berderak.
- Grand Finale: 3–5 ledakan per detik, makin rapat di 3 detik terakhir, tanpa kilatan penuh layar.

## 9. Suara (Web Audio)
| Kejadian | Bunyi |
|---|---|
| Hitung 10…1 | "tik" pendek, nada naik di 3 detik terakhir |
| Korek digesek | derau pendek terfilter |
| Sumbu | desis berderak |
| Meluncur | siulan naik |
| Ledakan | dentum rendah + gemeretak |
| Penutup | 5 nada slendro seperti saron |

## 10. Kreasi Jogja
Semua tambahan bergaya flat yang sama dan tidak menutupi roket. Angkringan diletakkan di kiri tembok dengan lampu hangat berkedip; kucing oranye di sebelahnya. Di footer kecil: "Terinspirasi dari karya @irfanlukman.id".
