# Rute & Jalur Dunia

<!-- otomatis: dibuat oleh `ainemo panduan-geo`, jangan diedit -->
Tema: **Bumi Sinematik (biru-toska, sorotan hangat)** · mood musik: megah-petualangan

| andalan | templat | dikunci | wajib diisi | gambar | kapan dipakai |
|---|---|---|---|---|---|
| `rt-terbang-rendah` Terbang rendah menyusuri jalur | `terbang-bumi` | `{}` | `fokus`, `wilayah`, `rute` | asli | satu jalur (terusan, selat, sungai, jalan, rute, batas): globe → tembus awan → terbang rendah di atas medan; garis rute menyala HANYA bila narasi membahas jarak/rute/batas/jalur/terusan/jalan (otomatis mati bila narasi hanya pemandangan) |
| `rt-rute-peta` Rute di peta | `rute` | `{"tampilan":"peta"}` | — | asli | jalur antar kota/negara dalam satu wilayah (pesawat atau putus-putus mengalir); tanpa titik = peta umum |
| `rt-rute-globe` Rute melengkung di globe | `rute` | `{"tampilan":"globe"}` | `titik` | asli | jalur antarbenua yang terlalu lebar untuk peta datar (globe besar mengisi layar) |
| `rt-negara-dilalui` Negara yang dilalui jalur | `peta-dunia` | `{}` | — | asli | negara/wilayah yang dilalui atau dihubungkan jalur disorot (keping 3D); tanpa sorot = peta umum |

Contoh `params` (isi ganti sesuai narasi):
```json
{"cinematic":"terbang-bumi","params":{"andalan":"rt-terbang-rendah","fokus":{"lon":-5.6,"lat":36},"wilayah":{"x0":-7.2,"y0":35.3,"x1":-4.3,"y1":37},"rute":[[-6.9,35.95],[-5.6,35.93],[-4.6,36.05]],"titik":[{"nama":"TARIFA","lon":-5.6,"lat":36.01},{"nama":"GIBRALTAR","lon":-5.35,"lat":36.14}],"demZoom":10}}
{"cinematic":"rute","params":{"andalan":"rt-rute-peta","titik":["Jakarta","Tokyo"],"gaya":"pesawat"}}
{"cinematic":"rute","params":{"andalan":"rt-rute-globe","titik":["Jakarta","Tokyo"],"gaya":"menyala"}}
{"cinematic":"peta-dunia","params":{"andalan":"rt-negara-dilalui","sorot":["Mesir"],"fokus":"Mesir"}}
```
<!-- /otomatis -->

Fokus: terusan, selat, jalur kapal/pesawat, arus laut & angin, kabel bawah laut, aliran sungai.
Standar: variasikan `gaya` rute (`pesawat`, `putus`, `menyala`). Garis panjang di `terbang-bumi` hanya bila narasi membahas jarak/rute/batas/jalur/terusan/jalan/selat/sungai/pelayaran/penerbangan.
