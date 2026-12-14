# Menambah aset 3D sendiri

Karakter di setiap video adalah **manekin kayu** yang digerakkan otomatis, jadi kamu tidak perlu menambah model orang.
Aset 3D tambahan dipakai untuk **benda**: mesin, kendaraan, gedung, alat, makanan, dan sejenisnya.

Semua model disimpan di satu pustaka bersama:

```
engine\public\assets\models\<nama-model>\
    model.glb            (atau .gltf + .bin + folder textures)
    LICENSE.json         (lisensi & kredit — wajib)
```

Model yang ada di pustaka bisa dipakai di video mana pun.

---

## Aturan lisensi (wajib dibaca)

Video kamu dimonetisasi, jadi hanya model dengan lisensi berikut yang boleh dipakai:

| Lisensi | Boleh dipakai? | Kredit |
|---|---|---|
| **CC0** (domain publik) | Ya | Tidak wajib |
| **CC BY** (Attribution) | Ya | **Wajib** — masuk otomatis ke deskripsi paket unggah |
| CC BY-NC (NonCommercial) | **Tidak** | — |
| CC BY-ND (NoDerivatives) | **Tidak** (model dibongkar/diubah di video) | — |
| Model berbayar / "Standard License" toko | Hanya jika lisensimu mengizinkan dipakai di video komersial | sesuai lisensinya |
| Model hasil ambil dari game, film, atau situs tanpa lisensi jelas | **Tidak** | — |

Hindari juga model berisi **merek dagang, logo, atau karakter terkenal** (mobil bermerek dengan logo jelas, tokoh kartun, maskot perusahaan).

---

## Cara 1 — Biarkan Claude mencari sendiri (paling mudah)

Di form proyek baru, tulis di **Catatan** benda yang ingin tampil nyata, misalnya:

```
Catatan : pakai model 3D nyata untuk kulkas dan kompresornya
```

Claude akan mencari di **Poly Haven** (CC0, selalu tersedia) dan **Sketchfab** (CC0 / CC BY, butuh token),
mengunduh, mencatat lisensinya, lalu memakainya di adegan. Bila tidak ada model yang cocok, Claude membangunnya
sendiri dari bentuk-bentuk 3D.

**Agar Sketchfab ikut dicari:** buat akun gratis di sketchfab.com → *Settings* → *Password & API* → salin
**API token** → di studio buka **⚙ Pengaturan** → tempel di kolom token Sketchfab → *Simpan*.
Token hanya disimpan di komputermu.

## Cara 2 — Unduh model tertentu lewat perintah

Bila kamu sudah menemukan model yang diinginkan, buka terminal di folder `engine` lalu jalankan:

```
npm run ainemo -- asset-search kulkas fridge
```

Perintah ini menampilkan daftar hasil dari Poly Haven dan Sketchfab beserta id-nya. Unduh dengan id tersebut:

```
npm run ainemo -- asset fridge_01                   (Poly Haven)
npm run ainemo -- asset skf:<32 huruf id Sketchfab>  (Sketchfab)
```

Id Sketchfab adalah 32 karakter di ujung alamat halaman model, misalnya
`sketchfab.com/3d-models/modern-fridge-366f7dfa18744ccf8cee119f26446022` → `skf:366f7dfa18744ccf8cee119f26446022`.
Model dengan lisensi selain CC0 / CC BY otomatis ditolak. Lisensi dan kredit langsung tercatat.

## Cara 3 — Memasang file model milikmu sendiri

Untuk model buatanmu (mis. dari Blender) atau yang kamu beli/unduh manual:

1. **Format:** `.glb` (disarankan, satu file) atau `.gltf` + `.bin` + `textures`. Format lain (FBX, OBJ, BLEND)
   ekspor dulu ke glTF dari Blender: *File → Export → glTF 2.0 (.glb)*.
2. **Ukuran:** usahakan **di bawah 30 MB** dan **di bawah ±200 ribu poligon**, tekstur maksimal 2048 px.
   Model yang terlalu berat membuat render lambat atau gagal di GPU 8 GB.
3. Buat folder baru dengan nama huruf kecil tanpa spasi, contoh `engine\public\assets\models\mesin-cuci-saya\`,
   lalu taruh file modelnya di sana.
4. Di folder yang sama, buat file **`LICENSE.json`** (bisa dengan Notepad):

   Model buatan sendiri:
   ```json
   {
     "id": "mesin-cuci-saya",
     "name": "Mesin cuci",
     "source": "buatan sendiri",
     "license": "milik sendiri",
     "authors": ["Nama kamu"],
     "credit": null
   }
   ```

   Model CC BY dari situs lain (kredit wajib):
   ```json
   {
     "id": "mesin-cuci-saya",
     "name": "Washing Machine",
     "source": "https://alamat-halaman-model",
     "license": "CC Attribution",
     "authors": ["Nama pembuat"],
     "credit": "\"Washing Machine\" oleh Nama pembuat (CC BY 4.0) — https://alamat-halaman-model"
   }
   ```
   Isi `credit` otomatis ditambahkan ke deskripsi paket unggah setiap video yang memakai model itu.
5. Beri tahu Claude di **Catatan** proyek:
   ```
   Catatan : pakai model assets/models/mesin-cuci-saya/model.glb untuk mesin cucinya
   ```

### Tips agar model tampil bagus
- Bagian atas model sebaiknya menghadap ke atas (+Y, bawaan ekspor glTF Blender). Bila model tampil miring atau
  terbalik di hasil still, sebutkan di revisi; Claude akan memutarnya.
- Ukuran asli model tidak penting: engine menyesuaikan skalanya otomatis.
- Model dengan bagian-bagian terpisah (baut, tutup, komponen dalam) bisa ditampilkan **terurai (exploded view)**;
  model satu-mesh utuh hanya bisa diputar dan didekati kamera.
- Animasi bawaan di file glTF (mis. baling-baling berputar) bisa dipakai — sebutkan di Catatan.

## Menghapus model

Hapus foldernya dari `engine\public\assets\models\`. Pastikan tidak ada proyek yang sedang dikerjakan yang masih
memakainya, karena render akan gagal bila model tidak ditemukan.
