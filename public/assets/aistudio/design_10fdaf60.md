# design.md: Roket Tahun Baru Jogja 2027 (latar Tugu Jogja)

Suasana: **Tugu Yogyakarta pada malam hari, difoto dengan long exposure**. Langit hitam pekat, Tugu putih-emas yang disorot lampu, garis cahaya kendaraan merah-kuning-putih, lampu jalan berpendar bintang, bangunan lama di kiri-kanan, pagar oranye, dan bola batu di latar depan. Gaya: ilustrasi semi-realistis yang digambar lewat kode, dengan pendar cahaya.

Acuan latar: foto Tugu Jogja yang dilampirkan. Acuan alur animasi dan roket: `referensi-adegan.jpg`. **Untuk latar, abaikan jembatan dan kota di `referensi-adegan.jpg`.**

Foto hanya contoh suasana: jangan dipasang sebagai gambar latar, dan jangan tiru watermark atau tulisan reklame. Abaikan juga logo TikTok dan merek korek.

## 1. Warna
```css
:root {
  --langit: #030305;
  --langit-kaki: #14101A;
  --tugu-putih: #F4EFE4;
  --tugu-bayang: #BFB4A4;
  --tugu-emas: #D9A62E;
  --bangunan: #B9B2A6;
  --bangunan-gelap: #3A3638;
  --jendela: #FFD27A;
  --jejak-merah: #FF3B24;
  --jejak-kuning: #FFB020;
  --jejak-putih: #FFF4D6;
  --lampu: #FFF1C4;
  --pagar: #F0782A;
  --aspal: #17120F;
  --batu: #7A766A;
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

## 2. Tipografi
| Peran | Font | Ukuran |
|---|---|---|
| Judul dan ucapan | Shrikhand | `clamp(30px, 5.5vw, 84px)` |
| Angka 2026/2027 dan hitung mundur | Fraunces 900 | angka raksasa `min(30vw, 34vh)` |
| Petunjuk, tombol, jam | Nunito 600/800 | 14–18 px, `tabular-nums` |

Muat font dengan `document.fonts.load()` sebelum mengambil titik partikel dari teks.

## 3. Susunan canvas
Semua pemandangan digambar di canvas yang memenuhi layar (`position: fixed; inset: 0; width: 100%; height: 100dvh`).

| Canvas | Isi | Digambar ulang |
|---|---|---|
| `latar` | langit, bintang, bangunan, Tugu, pagar, aspal, bola batu | sekali; hanya saat ukuran berubah |
| `cahaya` | jejak kendaraan, pendar lampu, kelip bintang | tiap frame |
| `pesta` | roket, sumbu, korek, kucing, partikel | tiap frame |

Teks dan tombol tetap HTML di atas canvas.

## 4. Aturan responsif
Jangan memakai satu gambar lalu dipotong. Hitung posisi dari ukuran layar:

```ts
const potret = H > W;
const u  = potret ? Math.min(W / 600, H / 1100) : Math.min(H / 1000, W / 900);
const cx = W / 2;
const G  = H * 0.82;   // kaki Tugu dan bangunan
const Gp = H * 0.95;   // alas botol, kotak korek, bola batu
```

| Elemen | Lanskap (laptop, tablet, HP miring) | Potret (HP, tablet tegak) |
|---|---|---|
| Tugu (tinggi 520u) | x = cx | x = cx |
| Botol + roket | x = cx + 300u | x = cx + 130u |
| Kotak korek | x = cx + 460u | x = cx + 220u |
| Bola batu (diameter 260u) | x = cx − 80u | x = cx − 150u |
| Angkringan | x = cx − 480u | disembunyikan |
| Lampu kiri / kanan | x = 0.09W / 0.82W | x = 0.08W / 0.90W |

- Bangunan diulang dari tepi Tugu sampai tepi layar, jadi layar ultrawide tidak kosong.
- Gunakan `ResizeObserver`; gambar ulang `latar` dan hitung ulang titik teks saat layar diputar. Keadaan countdown dan animasi tidak boleh ter-reset.
- Ukuran buffer = ukuran CSS × `min(devicePixelRatio, 2)`.
- Hormati `env(safe-area-inset-*)` untuk tombol di HP berponi.
- Area sentuh korek minimal 48 × 48 px, `touch-action: none`.
- Uji di 360×640, 390×844, 844×390, 768×1024, 1366×768, 1920×1080, 2560×1080.

## 5. Lapisan latar (belakang ke depan)
1. **Langit:** hitam pekat, sedikit hangat di kaki langit. 60 bintang redup.
2. **Bangunan kiri:** ruko lama 2 lantai bergaya kolonial, atap pelana, dinding putih kusam, jendela kuning, satu dinding tua bernoda dan kubah kecil.
3. **Bangunan kanan:** ruko lebih rendah, pohon rimbun diterangi lampu, papan lampu polos tanpa tulisan.
4. **Tugu** (rincian di bawah).
5. **Pagar:** pagar besi oranye-merah mengelilingi kaki Tugu, dengan dua pembatas jalan merah bertitik lampu.
6. **Jalan:** aspal gelap berpola batu dengan pantulan cahaya hangat.
7. **Jejak cahaya** di antara G dan Gp.
8. **Bola batu** bertekstur bintik, tepi atas kena cahaya.

### Tugu Jogja (dari bawah ke atas, tinggi total 520u)
| Bagian | Tinggi | Lebar | Rincian |
|---|---|---|---|
| Alas bertingkat | 90u | 210u → 170u | 3 undakan putih |
| Badan persegi | 130u | 130u | panel berbingkai emas di tengah |
| Mahkota tengah | 40u | 160u | list emas dengan ornamen runcing |
| Tiang mengerucut | 170u | 90u → 45u | putih, garis vertikal gelap tipis |
| Kepala | 40u | 60u | cincin emas |
| Pucuk | 50u | 8u → 1u | ujung spiral emas |

Sorot dari bawah: gradasi terang di kaki ke agak redup di pucuk, ditambah pendar lembut putih-emas. Saat teks partikel tampil, redupkan Tugu dan lampu ke 55% agar ucapan terbaca.

## 6. Efek cahaya
**Jejak kendaraan:** 14–24 garis horizontal merah, kuning, putih; tebal 1–5u; panjang 0.2W–0.7W; kecepatan berbeda, dua arah; `globalCompositeOperation = 'lighter'` dengan ujung memudar. Di HP cukup 10 garis.

**Lampu jalan:** dua tiang ramping di y = 0.40H (kanan) dan 0.55H (kiri). Inti putih, halo radial, 12–16 sinar tajam berbentuk bintang, berdenyut sangat halus.

**Pantulan kembang api:** tiap ledakan mewarnai Tugu, bangunan, dan aspal sesaat (opasitas maks .25).

`prefers-reduced-motion`: jejak cahaya diam.

## 7. Roket, sumbu, korek
Berada di latar depan kanan, di depan pagar, berdiri di Gp. Tingginya 520u dari alas botol sampai ujung roket.

- **Roket:** kerucut emas bermotif kawung tipis, badan merah-oranye berbintang, label krem "2027", pita miring toska-krem, tongkat masuk ke botol.
- **Botol:** kaca toska tembus pandang dengan garis pantulan.
- **Sumbu:** tali kuning dari pangkal roket, melingkar di aspal, berakhir dekat kotak korek. Satu path; bagian terbakar dihapus.
- **Kotak korek:** desain sendiri, merah-oranye, medali Tugu, tulisan "Korek Jogja", satu batang bisa diseret.
- **Kucing oranye:** tidur di atas bola batu, melompat saat roket meluncur.
- Beri garis tepi cahaya hangat pada roket agar terlihat di latar gelap.

## 8. Hitung mundur dan tombol
- Judul di 10% tinggi layar, tiga kotak kaca buram (Jam, Menit, Detik) di bawahnya, teks "Menuju 2027 · WIB Yogyakarta". Di layar setinggi < 500 px, jadikan satu baris kecil.
- 10 detik terakhir: satu angka raksasa dengan skala 1,6 → 1.
- Tombol akhir di bawah tengah, di atas semua elemen: "Grand Finale" (emas) dan "Luncurkan lagi" (gelap), tinggi minimal 48 px.
- Footer kecil: "Terinspirasi dari karya @irfanlukman.id".

## 9. Gerak peluncuran
- **Sumbu:** percikan kuning-putih, jejak abu.
- **Menyala:** pendar oranye, asap di aspal, roket bergetar ±2 px.
- **Meluncur (2 detik):** roket naik, mengecil ke 0,6, ekor api panjang. Kamera naik: latar depan turun 0.30H, Tugu turun 0.12H (pucuknya tetap terlihat).
- **Kilatan (0,35 detik):** layar emas, inti putih, cincin kejut.
- **Ledakan:** 3 cincin (biru-putih, krem, emas-oranye) dengan gravitasi, hambatan, dan kelip.
- **Luncurkan lagi:** kamera kembali ke posisi awal.

## 10. Teks partikel
- Ambil titik tiap 4–6 px dari teks di canvas tersembunyi; partikel bergerak dengan pegas (`v += (target − p) * 0.06; v *= 0.82`).
- "2026/2027": krem → emas → oranye dari atas ke bawah, pusat y = 0.32H.
- 6 → 7: hanya digit terakhir yang pecah.
- Ucapan: perak-krem, lebar maks 0.9W; di potret pecah 2–3 baris.

## 11. Kembang api dan suara
- Ketuk langit: roket kecil naik lalu meledak (bulat, bercincin, dedalu, berderak; emas, perak, cyan, pink, hijau).
- Grand Finale: 3–5 ledakan per detik selama 12 detik tanpa kilatan penuh, ditutup tulisan "Jogja Istimewa".
- Web Audio: "tik" hitung mundur, gesekan korek, desis sumbu, siulan luncur, dentum ledakan, penutup 5 nada slendro.
