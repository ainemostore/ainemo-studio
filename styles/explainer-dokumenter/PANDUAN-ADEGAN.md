# Panduan adegan studio 3D Explainer Documentary

Baca bersama `styles/explainer-dokumenter/STYLE.md`. Semua adegan = templat `dok-*` (tidak ada kode adegan khusus).
Dunia 3D meja investigasi, kamera menerus, suasana gelap/terang, transisi, dan subtitle khas dipasang OTOMATIS oleh engine
— scene.json cukup berisi `cinematic` + `params` (+ `beats` opsional, detik relatif awal adegan).

## Urutan kerja per video
1. Naskah (references/naskah.md) + `## Sumber` lengkap: setiap angka & setiap kartu berita punya sumber
   (judul asli, media, tanggal, tautan).
2. Ingatkan pemilik mengisi `projects/<slug>/aset/` (foto/video + `sumber.txt`). Bila kosong, boleh `ambil-aset` /
   `belanja` (Commons PD/CC0/CC BY, Pexels, foto utama artikel), sisanya ditulis di `aset/BELANJA.md` untuk pemilik.
3. `npm run ainemo -- aset <slug> --transkrip --cari "kata kunci narasi"` (di PC pemilik) → baca `aset/temuan.md` DULU, lalu
   hanya lembar kontak yang memuat shot kandidat (`aset/indeks.md`); footage dari perpustakaan bersama berkode L… (LV1-03).
4. Siapkan: `foto <slug> <kode>` (+ `--kedalaman` untuk foto hidup 3D di hook, `--siluet` untuk terduga/pelaku belum
   terbukti, `--buram-wajah` untuk anak) dan `klip <slug> <id-shot>` → `aset/.pakai/`.
5. Tulis scene.json (7–12 adegan untuk 60–80 dtk), `cek-hukum <slug>` wajib lolos, `validate`, `still`, lalu render.

## Pola adegan (contoh 60 dtk, kategori Berita & Politik)
| # | templat | isi |
|---|---|---|
| 1 | dok-judul | hook: foto paling kuat + angka utama besar |
| 2 | dok-berita | berita/rilis resmi yang jadi dasar cerita |
| 3 | dok-kutipan (hitungan) | angka kunci yang perlu dicerna |
| 4 | dok-angka | perbandingan porsi/angka dalam grafik pena |
| 5 | dok-lini-masa | tren dari waktu ke waktu |
| 6 | dok-peta | di mana masalahnya terkumpul |
| 7 | dok-foto | foto penutup + pertanyaan/kesimpulan |

Variasi: jangan memakai templat yang sama lebih dari 2× berturut-turut; foto/klip nyata minimal di sepertiga adegan.
Kategori Kasus Kriminal & Misteri: lebih banyak `dok-foto` (siluet, lokasi kejadian) + `dok-lini-masa` kronologi.

## Contoh scene.json (lolos validator; proyek uji `projects/uji-explainer`)
```json
{
  "title": "Kemiskinan di Indonesia", "slug": "kemiskinan-di-indonesia", "category": "Berita & Politik", "durationSec": 60,
  "scenes": [
    { "id": "hook", "cue": "Hampir dua puluh", "cinematic": "dok-judul",
      "params": { "foto": "aset/foto-1.jpg", "kedalaman": "aset/foto-1-kedalaman.png", "judul": ["hampir", "23 JUTA", "orang masih miskin"] } },
    { "id": "berita", "cue": "Angka ini datang", "cinematic": "dok-berita",
      "params": { "media": "Badan Pusat Statistik", "tanggal": "5 Agustus 2026", "judul": "Persentase penduduk miskin Maret 2026 [[turun]] menjadi 8,07 persen" } },
    { "id": "garis", "cue": "Garis kemiskinannya sekitar", "cinematic": "dok-kutipan",
      "params": { "kartu": { "jenis": "hitungan", "label": "garis kemiskinan", "judul": "[[Rp669.235]] per orang per bulan", "rincian": "Sumber: BPS, Maret 2026" } } },
    { "id": "makanan", "cue": "Tiga perempat dari", "cinematic": "dok-angka",
      "params": { "judul": "Porsi makanan", "sub": "dalam garis kemiskinan · Maret 2026", "batang": [ { "label": "kota", "nilai": 73.91, "teks": "73,91%", "sorot": true }, { "label": "desa", "nilai": 76.06, "teks": "76,06%", "sorot": true } ] } },
    { "id": "tren", "cue": "Jumlahnya memang turun", "cinematic": "dok-lini-masa",
      "params": { "titik": [ { "tanggal": "SEPT 2024", "nilai": "24,06 jt" }, { "tanggal": "MAR 2025", "nilai": "23,85 jt" }, { "tanggal": "MAR 2026", "nilai": "22,93 jt", "catatan": "turun 430 ribu" } ] } },
    { "id": "jawa", "cue": "Tapi lebih dari", "cinematic": "dok-peta",
      "params": { "negara": "IDN", "sorot": [105, -8.95, 114.7, -5.8], "catatan": "Pulau Jawa:", "angka": "52,42 %" } },
    { "id": "tanya", "cue": "Jadi pertanyaannya bukan", "cinematic": "dok-foto",
      "params": { "foto": "aset/foto-2.jpg", "teks": ["bukan lagi", "BERAPA", "tapi kenapa"] } }
  ]
}
```

## params per templat
- `dok-judul`: `judul` (baris), `foto?`, `kedalaman?` (foto hidup 3D), `video?` (true = klip), `beats.judul` (dtk).
- `dok-foto`: `foto`, `video?`, `kedalaman?`, `teks?` (baris), `posisi?` ("atas" | bawah default), `beats.teks`.
- `dok-berita`: `media`, `tanggal`, `judul` (asli; `[[…]]` = stabilo), `foto?`, `beats.kartu`.
- `dok-angka`: `judul`, `sub?`, `batang` [{ `label`, `nilai`, `teks?`, `sorot?` }] (1–4 batang).
- `dok-lini-masa`: `titik` [{ `tanggal`, `nilai`, `catatan?` }] (2–5 titik).
- `dok-peta`: `negara` (ISO-3), `sorot?` [lon0, lat0, lon1, lat1], `catatan`, `angka?`.
- `dok-kutipan`: `kartu` = `{ "jenis": "kutipan", "kutipan", "nama", "jabatan?", "sumber?" }` atau
  `{ "jenis": "hitungan" | "data" | "perbandingan", "label?", "judul", "rincian?" }`; `foto?`, `teks?`.

## Larangan
- Templat studio lain, kode adegan khusus, tokoh kapsul.
- Foto/klip tanpa sumber yang jelas; wajah terduga yang belum terbukti; wajah anak tanpa buram.
- Kartu berita dengan judul karangan.
