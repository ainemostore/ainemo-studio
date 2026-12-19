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
- Dapur Tertutup → Atomic Publish (pemilik 2026-12-19): `render <slug>` menulis dulu ke `projects/<slug>/build/render-kandidat.mp4` lalu menjalankan QA (penjaga frame + pemeriksa kedip). Bila 0 kedip otomatis terbit ke `output/`; bila ditahan QA (`KANDIDAT DITAHAN QA`), periksa kandidat di detik bermasalah, perbaiki lalu render ulang (maks. 2 percobaan), atau bila sudah dicek visual & aman ditonton terbitkan dengan `npm run ainemo -- terbitkan <slug> --catatan "<alasan>"`.
