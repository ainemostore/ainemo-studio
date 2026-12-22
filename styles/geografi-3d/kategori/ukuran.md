# Perbandingan Ukuran & Skala

<!-- otomatis: dibuat oleh `ainemo panduan-geo`, jangan diedit -->
Tema: **Atlas Siang Cerah (terang, laut biru jernih)** · mood musik: kagum-ambient

| andalan | templat | dikunci | wajib diisi | gambar | kapan dipakai |
|---|---|---|---|---|---|
| `uk-seret-siluet` Siluet diseret di peta | `ukuran-asli` | `{}` | — | asli | ukuran asli negara: siluetnya diseret ke lintang lain di peta Mercator lalu menciut/membesar (isi negara + ke); tanpa negara = peta Mercator umum untuk kalimat tentang peta/proyeksi |
| `uk-tokoh-skala` Tokoh sebagai skala | `manekin-skala` | `{"aksi":"jalan"}` | `negara` | asli | seberapa kecil/besar sebuah tempat: tokoh utama berjalan di atas wilayahnya (wilayah ≥ ±15 km; lebih kecil, mis. Vatikan, pakai andalan relief/peta) |
| `uk-globe-asli` Ukuran asli di bola bumi | `globe` | `{"putar":1}` | — | asli | proporsi asli di bola bumi besar (tanpa distorsi peta); satu negara/wilayah yang muat di belahan depan — negara sangat lebar (mis. Rusia) hanya bisa utuh di sini; tanpa sorot = bumi untuk kalimat umum |
| `uk-luas-kelompok` Luas per kelompok | `peta-data` | `{"tampilan":"peta","tinggi":false}` | — | asli | luas gabungan beberapa negara (mis. satu benua) dibanding negara lain, warna per kelompok; tanpa data = peta umum untuk kalimat tanpa nama tempat |

Contoh `params` (isi ganti sesuai narasi):
```json
{"cinematic":"ukuran-asli","params":{"andalan":"uk-seret-siluet","negara":"Greenland","ke":"Afrika"}}
{"cinematic":"manekin-skala","params":{"andalan":"uk-tokoh-skala","negara":"Singapura"}}
{"cinematic":"globe","params":{"andalan":"uk-globe-asli","sorot":["Australia"],"fokus":"Australia"}}
{"cinematic":"peta-data","params":{"andalan":"uk-luas-kelompok","data":{"Indonesia":1.9,"Malaysia":0.33,"Filipina":0.3},"kelompok":{"Indonesia":["Indonesia"],"Malaysia dan Filipina":["Malaysia","Filipina"]}}}
```
<!-- /otomatis -->

Fokus: ukuran asli negara (proyeksi peta), tinggi/dalam/panjang ekstrem dibanding benda lain.
Standar: poligon asli di Bumi (`dim-luas`) atau siluet Mercator yang diseret. Negara vs planet → `ant-deret-ukuran`/`ant-planet-dekat` + `tempel`. Pembanding (Burj Khalifa, Monas, …) hanya bila diucapkan.
