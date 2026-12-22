# Aturan proyek untuk Antigravity (dan agen lain yang membaca AGENTS.md)

Folder ini adalah pabrik video animasi 3D (Remotion + three.js). Semua aturan ditulis untuk Claude Code, tetapi
**berlaku sama persis untukmu**. Sebelum mengerjakan apa pun:

1. Baca seluruh `CLAUDE.md` di folder ini dan ikuti semua aturannya (format perintah, kategori, spesifikasi video,
   gaya SINEMATIK, aturan teknis, audio, pembersihan, lisensi).
1b. Baca `- Style video:` di kepala script.md proyek (kosong = `sinematik-manekin`), lalu baca & ikuti
   `styles/<id>/STYLE.md` (aturan visual per style).
2. Baca skill ainemo: `.claude/skills/ainemo/SKILL.md`, lalu file di `.claude/skills/ainemo/references/` yang
   dirujuknya (`sinematik.md`, `hemat.md`, `naskah.md`, `scene-json.md`, `katalog.md`). Kalimat "pakai skill ainemo"
   berarti membaca dan mengikuti file-file itu.

Padanan nama alat di instruksi (berasal dari Claude Code): `Read` = baca file (juga untuk memeriksa gambar still PNG),
`Write`/`Edit` = tulis/ubah file, `Bash` = alat perintah terminal, `WebSearch`/`WebFetch` = cari di web / buka URL,
`Skill` = baca SKILL.md yang disebut.

Batas tetap (sama dengan Claude Code di studio):
- Jangan menghapus file (rm/del/Remove-Item), jangan memakai `--force`, jangan menjalankan perintah `clean`
  kecuali pemilik menyetujuinya.
- Jangan membaca, menyalin, atau menampilkan `engine/.secrets.json`, `kit/keys/`, atau `kit/lisensi-terbit.csv`.
- Perintah engine dijalankan dengan direktori kerja folder `engine` (isi parameter direktori kerja alat perintah),
  bukan dengan merangkai `cd ... &&`.
- Balas pemilik dalam bahasa Indonesia.

- Penanda progres (pemilik 2026-12-19): setiap selesai membangun/memperbaiki satu adegan, jalankan `npm run ainemo -- tandai <slug> <n>/<jumlah adegan>` (kartu progres studio).
- Alur Seragam Semua 5 Studio — Gerbang Storyboard, Auto-Pilot & Self-Healing (pemilik 2026-12-20): di SEMUA 5 studio, setelah `validate` (Studio Geografi langsung ke `storyboard` tanpa `still` terpisah; studio lain `still` dulu), jalankan `npm run ainemo -- storyboard <slug>` (3 gambar/adegan + cek kedip 3 frame berurutan per adegan) sampai 0 masalah & 0 kedip lalu BERHENTI — jangan menjalankan `render` penuh atau `setujui-storyboard` sendiri. Bila **⚡ Auto-Pilot Langkah 3** aktif (bawaan aktif), studio otomatis menyetujui & melanjutkan render kandidat + Self-Healing QA 3 lapis sampai terbit ke Langkah 4; bila dimatikan, pemilik meninjau di kartu Storyboard studio lalu menekan **✅ Setujui storyboard & render**.
- Dapur Tertutup → Atomic Publish + Self-Healing 3 Lapis (pemilik 2026-12-19; diperkuat 2026-12-20): `render <slug>` menulis dulu ke `projects/<slug>/build/render-kandidat.mp4` (dengan font 100 % lokal offline, auto-turun paralel bila VRAM penuh, dan lockfile global), lalu menjalankan QA (penjaga frame + pemeriksa kedip). **Pemeriksaan HANYA 1 kali (pemilik 2026-12-22):** bila ada kedip (`KANDIDAT DITAHAN QA`), tidak ada render ulang atau AI otomatis; pemilik memilih terbitkan atau minta perbaikan. **Storyboard hemat:** selesaikan semua adegan, script.md, dan bunyi dulu, baru `storyboard`; hanya adegan yang berubah yang digambar ulang; cek kedip 3 titik per adegan; maks. 5 putaran per tugas, lalu berhenti dan tulis sisa masalahnya di ringkasan; begitu "storyboard bersih" jangan dijalankan lagi (mengubah bunyi/catatan tidak perlu storyboard ulang); bila sudah dicek visual & 100 % aman ditonton tanpa mengubah adegan, terbitkan dengan `npm run ainemo -- terbitkan <slug> --catatan "<alasan>"`.
- Geografi (pemilik 2026-12-22): negara = bendera mengisi bentuknya + garis tepi kuning, TANPA nama negara (`NegaraBendera`/`BenderaBola`); objek utama wajib utuh & di tengah (`JagaUtuh`); label dilarang bertumpuk/menempel subtitle.
- Geografi: setiap nama negara yang diucapkan WAJIB tampil dengan bendera menempel di negaranya + animasi garis batas (`params.sorot`, `<BenderaBolaUcap>`/`<BenderaBidangUcap>`).
- Geografi: setiap adegan baru memilih gerakan dari Buku Gerak Kamera (`params.kamera`, `useGerakKamera`; tabel di `styles/geografi-3d/STYLE.md`).
- Rumah studio Geografi: `engine/src/geografi/` (baca `KATALOG.md` untuk daftar pustaka). Bunyi: adegan kustom mengisi `params.suasana` + `params.bunyi`; periksa dengan `npm run ainemo -- dengar <slug>`.
- Edisi pribadi, studio Geografi: DILARANG menempel templat/contoh (CLAUDE.md Cara kerja no. 13). Setiap adegan dirakit baru; tempat nyata memakai `<MedanAsli>` + `params.medan`. Ditolak otomatis oleh `validate`, `storyboard`, dan `naskah`.
- Realistis (pemilik 2026-12-22, permanen): bangunan, tumbuhan, dan bentang alam memakai pustaka engine sendiri `engine/src/geografi/bahan/bahan-nyata.ts` (`bahanNyata`, `bahanMedan`, `bahanAir`) + `objek-nyata.tsx`; dilarang benda/medan berwarna polos. Diterapkan lebih dulu di Studio Geografi. Lempeng & gempa: `dim-lempeng` (data asli).
- Panduan Geografi dipecah (2026-12-22): baca `styles/geografi-3d/STYLE.md` + SATU file `styles/geografi-3d/kategori/<kategori>.md` + `dimensi.md` bila memakai `dim-*`; `RIWAYAT.md` tidak dibaca. Kerajaan: isi `params.kerajaan` + `tahun`/`abad` yang diucapkan narasi.
- Mesin Langit · Geografi kategori ke-7 "Antariksa & Tata Surya" (pemilik 2026-12-22): andalan ant-planet-dekat, ant-deret-ukuran, ant-orbit, ant-zoom-kosmik (juga lintas kategori Geografi), tekstur NASA domain publik di engine/public/antariksa, benda langit di benda/sorot WAJIB disebut narasi, `tempel` = siluet negara asli ukuran sebenarnya di planet. Detail & batasan jujur: styles/geografi-3d/STYLE.md bagian MESIN LANGIT.
