# Studio Anatomi 3D (`anatomi-3d`) — aturan visual

Studio ke-4 (keputusan pemilik 2026-12-17; rencana lengkap: `docs/rencana-studio-tubuh.md`). Tubuh manusia dalam 3D gaya
X-ray / hologram medis. Dibuat sepenuhnya dengan Remotion + three.js (prosedural + model CC0/CC BY). **Tanpa Blender.**
Status (2026-12-18): templat `xray-organ` + 9 simulasi + transisi pindai kapsul DI-ACC dan siap dipakai untuk video.
Jangan membuat adegan khusus di luar templat yang tercantum di bawah.

## Identitas studio
- Ikon 🫀 · nama di studio: **Anatomi 3D** · nama paket/lisensi: `anatomi`.
- Latar: `PanggungLab` (`engine/src/cinematic/latar-studio.tsx`) — laboratorium hologram medis: biru-hitam, dinding sel
  heksagon tosca, meja pindai bercincin hologram, garis pindai naik-turun (bersih tanpa efek salju/titik bokeh melayang).
- Palet: dasar tosca medis `#2fe0c0`; masalah/peradangan merah `#ff3b4f` / amber `#ffb547`; pulih kembali tosca.
- **Tanpa gore**: organ tampil sebagai hologram / organ bergaya medis bersih.

## Kategori milik studio ini (pembeli hanya melihat kategori ini)
| Kategori | Isi | Contoh judul | Mood musik |
|---|---|---|---|
| Organ & Cara Kerja Tubuh | cara kerja organ & sistem tubuh | Kenapa Jantung Tidak Pernah Capek? | tenang-positif |
| Penyakit & Pertahanan Tubuh | virus, bakteri, imun, penyakit | Apa yang Terjadi Saat Virus Masuk Tubuh? | twist-misterius |
| Kebiasaan & Efek ke Tubuh | rokok, begadang, gula, duduk lama, olahraga | Apa yang Terjadi Kalau Kamu Begadang 3 Hari? | percaya-diri |
| Tubuh di Batas Ekstrem | ketinggian, dingin, tanpa air, luar angkasa | Berapa Lama Manusia Bisa Bertahan Tanpa Air? | megah-petualangan |

Pembeda dengan studio lain:
- Perjalanan makanan **di dalam tubuh** (lambung, usus, gula darah) → studio ini; **makanannya sendiri**, gizi, proses pabrik → Sinematik · Makanan & Gizi.
- Otak dari sisi **organ/saraf** → studio ini; dari sisi **perilaku/kebiasaan pikiran** → Sinematik · Psikologi & Kebiasaan.
- Pertolongan pertama & cara selamat → Sinematik · How to & Survival.
- Proyek lama berkategori "Tubuh & Medis (X-Ray)" tetap di Sinematik (kategori lama) dan boleh memakai `xray-organ`.

## Tubuh & organ: data anatomi ASLI (DI-ACC pemilik 2026-12-17)
- Tubuh WAJIB utuh: kepala, tangan, kaki tampil. Dipakai `TubuhNyata` (`engine/src/cinematic/anatomi-nyata.tsx`) dari data
  **BodyParts3D** (2.234 bagian asli: kulit, kerangka, otot, arteri, vena, saraf, organ; CC BY 4.0, kredit otomatis di paket
  unggah). Data diunduh sekali ke `engine/public/anatomi` (`scripts/lib/anatomi-data.ts`).
- Semua organ & jaringan tetap tampil. Organ yang DISOROT berwarna realistis (`fokus`); semua yang tidak disorot abu-abu
  transparan (hantu X-ray), kulit tosca hologram.
- Kunci organ: jantung, paru, otak, hati, lambung, usus, ginjal, kandung-kemih, limpa, pankreas, kerongkongan, mata,
  tulang, otot, arteri, vena, saraf (boleh lebih dari satu, mis. `["arteri","vena"]`).
- Paru-paru: BodyParts3D hanya punya pohon bronkus; selubung paru dibentuk dari cangkang pohon bronkus.

## Simulasi WAJIB (DI-ACC pemilik 2026-12-18, permanen) — panduan adegan: `.claude/skills/ainemo/references/anatomi-3d.md`
Simulasi organ yang disorot dipasang OTOMATIS oleh templat (`engine/src/scene/simulasi-anatomi.ts`); tidak bisa dimatikan.
Organ/jaringan yang dibahas narasi WAJIB disimulasikan, bukan hanya disorot. Tersedia di `xray-organ` (`params.simulasi`):
- `detak` — jantung berdetak berurutan seperti aslinya: serambi berkontraksi lalu bilik ±0,14 dtk kemudian, ±70 detak/menit,
  jantung menyala tiap kontraksi.
- `aliran` — darah mengalir: gelombang merah menjauhi jantung di arteri, gelombang biru menuju jantung di vena, berirama
  sesuai detak (pakai bersama `fokus: ["jantung","arteri","vena"]`).
- `impuls` — impuls saraf: kilatan kuning-putih merambat dari otak lewat sumsum tulang
  belakang ke tangan & kaki (pakai `fokus: ["saraf","otak"]`). Catatan: BodyParts3D hanya memuat saraf kepala; sumsum
  tulang belakang & saraf tepi (lengan, kaki, sela iga) dibuat prosedural mengikuti posisi tulang asli.
- `napas` — paru mengembang-mengempis ±15 kali/menit (tarik 1,6 dtk, buang 2,4 dtk),
  udara mengalir dari tenggorokan ke bronkus setiap tarikan (pakai `organ: "paru"`).
- `saring` — hati mengolah darah: gelombang hangat menyebar dari vena porta ke seluruh hati (`organ: "hati"`).
- `peristaltik` — kerongkongan, lambung & usus meremas bergelombang: dinding menggembung merambat mendorong isi
  (`fokus: ["usus","lambung","kerongkongan"]`).
- `urin` — ginjal menyaring: gelombang kuning turun lewat ureter, kandung kemih mengembang pelan
  (`fokus: ["ginjal","kandung-kemih"]`).
- `rangka` — pindai kerangka: cahaya naik dari telapak kaki ke kepala (`organ: "tulang"`).
- `sinyal` — otak aktif: gelombang dari pusat otak + kilatan acak antar-sel saraf (`organ: "otak"`).
Semua simulasi di-ACC pemilik lewat satu video uji (docs/tinjau-anatomi-semua-simulasi.mp4; proyek uji projects/uji-anatomi).
Adegan bedah pertama setiap video WAJIB `pembuka: "kapsul"` (ditolak validator bila tidak).

## Tokoh (keputusan pemilik 2026-12-17)
**Transisi pindai (DI-ACC pemilik 2026-12-17):** `params.pembuka: "kapsul"` → tokoh kapsul berdiri tegap di meja lab
setinggi tubuh anatomi, lalu cincin pindai turun dari kepala ke kaki (±1,8 dtk, `beats.pindai`) dan tubuh bedah muncul dari
atas ke bawah. Tidak ada perubahan bentuk; garis pindai menutupi perbedaan bentuk kartun vs anatomi.
TokohUtama kapsul (`TokohUtama`, tampilan dikunci) dipakai sebagai **pembuka/konteks** (mis. sedang begadang, merokok,
kehausan), lalu cerita pindah ke **tubuh kaca hologram** (`GlassBody`) dan kamera masuk ke organ. Karakter tambahan memakai
`Kapsul` seperti studio Sinematik. Adegan pembuka bertokoh boleh memakai templat `manekin-aksi` milik Sinematik HANYA
setelah pemilik menyetujuinya di tahap 3 (sampai saat itu validator menolaknya).

## Dunia nyata & bentuk asli (pemilik 2026-12-19, CLAUDE.md no. 12 b–c, f)
- Adegan dunia nyata (pembuka, penutup, dan kalimat yang terjadi di luar tubuh: makan, merokok, minum obat, menyimpan nasi di
  kulkas) memakai templat pinjaman `manekin-aksi` mode rakit (`params.langkah`, panduan di `styles/sinematik-manekin/STYLE.md`).
  Hanya templat ini yang boleh dipinjam (`STUDIOS["anatomi-3d"].templatPinjam`). Kunci pulang berlaku: tangan kembali istirahat.
- Adegan bedah pertama tetap `xray-organ` + `pembuka: "kapsul"` (transisi pindai), dipakai saat narasi MASUK ke tubuh.
- `jalur-tubuh` + `"bentuk": "nasi"` = gumpalan butir nasi putih asli (bukan bola cahaya). Makanan/benda lain yang diikuti di dalam
  tubuh wajib bentuk aslinya; bila belum ada bentuknya, buat dulu (Pabrik Adegan) — partikel cahaya hanya untuk zat tak kasatmata
  (oksigen, glukosa, sel darah).

## Templat milik studio ini
| Templat | Isi | Status |
|---|---|---|
| `xray-organ` | tubuh utuh (BodyParts3D) → kamera masuk ke organ yang disorot. params: `organ` (kunci organ di atas; kunci lama heart/lungs/brain diterima) atau `fokus` (daftar kunci), `otot` (true = lapisan otot tampil), `palette` (bawaan teal). beats: `zoom` | ada |
| `jalur-tubuh` | sebutir "penumpang" bercahaya melaju di rute anatomi ASLI dan kamera mengikutinya dari dekat (pembuka: menukik dari tubuh utuh). params: `jalur` (WAJIB: `makanan` mulut→kerongkongan→lambung→usus halus→usus besar→anus · `oksigen` hidung→tenggorokan→paru→jantung→aorta→kaki, berubah merah setelah paru · `darah` jantung→aorta→kaki · `obat` mulut→lambung→usus halus→hati→jantung→otak), `dari` / `sampai` (nama perhentian jalur itu, mis. `"sampai": "lambung"`), `fokus` (opsional), `warna` (hex penumpang, mis. `"#ffd36b"` untuk glukosa), `jarak` (kamera, bawaan 0,42 m). beats: `mulai` (bawaan 1,0). Organ yang dilewati disorot & disimulasikan otomatis sesuai tahap rute | ada (2026-12-19) |
| `sehat-vs-rusak` | dua organ ASLI berdampingan di laboratorium: sehat (cincin tosca) vs rusak (cincin merah); kerusakan MENJALAR pelan, keduanya tetap disimulasikan (yang rusak lebih lemah). Organ lebar (paru, hati) otomatis atas-bawah agar besar di layar 9:16. params: `organ` (WAJIB: paru, hati, jantung, lambung, usus, ginjal, otak, pankreas, limpa, kandung-kemih), `rusak` (`tar` · `lemak` · `keras` · `radang` · `susut` · `bengkak`; kosong = bawaan organ: paru→tar, hati→lemak, jantung→bengkak, lambung/usus/pankreas/kandung-kemih→radang, ginjal→keras, otak→susut, limpa→bengkak), `tata` (auto · samping · atas-bawah). beats: `rusak` (mulai menjalar, bawaan 1,2) | ada (2026-12-19) |
| `tubuh-kaca`, `potong-organ`, `mikro`, `aliran-darah` | lihat rencana | tahap 3 berikutnya (belum ada) |

Aturan pakai templat baru: adegan bedah PERTAMA tetap `xray-organ` dengan `pembuka: "kapsul"` (validator menolak bila
`jalur-tubuh` / `sehat-vs-rusak` dipakai lebih dulu). Pakai `jalur-tubuh` untuk narasi "perjalanan" (makanan dicerna, napas,
darah dipompa, obat bekerja) — pecah rute panjang jadi beberapa adegan dengan `dari`/`sampai` agar tiap adegan mengikuti
kalimat narasinya. Pakai `sehat-vs-rusak` untuk kalimat perbandingan/akibat (rokok → paru, gula/alkohol → hati, dll.).
Tetap tanpa teks di layar: sehat/rusak dibaca dari warna cincin & tampilan organ, perjalanan dari gerak penumpang.

Organ yang sudah ada di engine (`anatomy.tsx`): tubuh kaca (dada & kepala), otak, paru + bronkus, jantung + aorta,
sel darah merah, molekul O2/CO, rokok.

## Format cerita di studio ini (CLAUDE.md "Format cerita")
- `penjelasan`: tubuh utuh → organ → cara kerja → kesimpulan.
- `mitos-fakta`: mitos kesehatan ("minum air es bikin gemuk") → buktikan di dalam tubuh → putusan; babak mitos merah/amber, fakta tosca.
- `what-if`: pengandaian pada tubuh ("kalau tidak tidur 3 hari") → akibat berantai organ demi organ.
- `how-to`: kebiasaan sehat langkah demi langkah dengan efeknya di organ.
- `kisah`: sejarah penemuan medis (mis. penemuan penisilin) → kronologi.

## Aturan konten medis (WAJIB)
- Fakta dari sumber kesehatan tepercaya (WHO, Kemenkes, NIH/MedlinePlus, jurnal); angka dicek di ≥ 2 sumber; dicatat di ## Sumber.
- Tanpa saran dosis obat, diagnosis, atau janji kesembuhan; boleh "konsultasikan ke dokter" di narasi bila relevan.
- Posisi & ukuran organ wajib benar secara anatomi (jantung sedikit ke kiri, hati di kanan atas, dsb.).

## DNA sinematik modern (sama di kelima studio; pengecualian Explainer di CLAUDE.md; revisi 2026-12-20: tanpa efek salju/titik melayang)
Latar gelap bergradien bersih (tanpa titik bokeh/butiran debu melayang), kamera selalu bergerak + getar genggam, depth of field, bloom, vignette, bingkai HUD
tipis tanpa tulisan, di layar HANYA logo + subtitle.
