# Mode hemat token (wajib, permintaan pemilik 2026-12-12)

Tujuan: satu video ≈ sepertiga pemakaian video "Mobil Tenggelam" (yang memakai 18 adegan bespoke + 6 putaran still + 5 render).

2. **Default 80 detik** kecuali pemilik minta lain (lebih sedikit adegan).
3. **Bespoke maksimal 3–4 adegan** (hook + inti). Kalimat lain pakai templat (`stat-hero`, `crowd-ratio`, `compare-bars`,
   `cycle`, `hero-headline`) dan komponen pustaka yang sudah ada (car, human, fridge, tech, anatomy, labels). Tulis adegan
   baru hanya bila benar-benar belum ada padanannya.
4. **Riset ringkas**: 6 pencarian, baca halaman hanya bila angka belum terkonfirmasi di 2 sumber.
5. **Cek visual hemat**: satu putaran `still` → satu lembar kontak kecil (scale 216 px, tile) dilihat sekali; perbaiki semua temuan
   sekaligus, lalu langsung render (render sendiri sudah memeriksa layar penuh). Jangan melihat still satu per satu.
6. **Polling jarang**: tunggu job dengan jeda panjang (±45 dtk per cek), ambil hanya 2–3 baris log terakhir.
7. **Edit kecil, bukan tulis ulang**: ubah file dengan penggantian teks terarah; jangan menampilkan isi file besar ke chat.
8. **Satu render final** setelah still lolos; revisi pemilik dikumpulkan dalam satu pesan lalu dikerjakan sekaligus.
9. Pesan ke pemilik singkat; tidak menempel log/peta panjang.
10. **Batasi checking** (keluhan pemilik 2026-12-13): satu lembar kontak, satu render. Bila masalah tersisa, laporkan + minta
    keputusan, jangan diam-diam mengulang. Cek layar penuh yang meleset di adegan gelap → minta izin `--force` (maks. 1 putaran perbaikan).
11. **QA gerak = angka + klip uji**: gerak manekin diuji dengan satu klip ±4 dtk (frame dari `still`, satu adegan per frame,
    `params.t`), bukan render penuh berulang. Storyboard asli dicadangkan (`scene.v2.json`) lalu dikembalikan.
12. Gerak yang sudah disetujui pemilik dipakai ulang apa adanya di video berikutnya (`crawlGait`, dll.) — jangan ditulis ulang.
