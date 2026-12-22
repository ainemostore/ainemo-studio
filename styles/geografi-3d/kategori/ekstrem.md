# Tempat Ekstrem & Flyover

<!-- otomatis: dibuat oleh `ainemo panduan-geo`, jangan diedit -->
Tema: **Dramatis Senja (kontras tinggi, oranye senja)** · mood musik: megah-petualangan

| andalan | templat | dikunci | wajib diisi | gambar | kapan dipakai |
|---|---|---|---|---|---|
| `ek-flyover` Flyover medan ekstrem | `terbang-bumi` | `{"relief":1.4,"tampilRute":false}` | `fokus`, `wilayah` | asli | terbang drone bersih dari angkasa lalu meluncur rendah di atas tempat ekstrem (lembah, gurun, pegunungan, pesisir es) TANPA garis laser rute; opsional isi `rute` sebagai rel arah terbang kamera saja |
| `ek-menukik` Menukik ke tempat ekstrem | `zoom-angkasa` | `{"relief":1,"lamaGlobe":1.6}` | `negara`, `titik` | asli | pembuka: dari globe menukik ke negara tempat ekstrem berada, titik lokasinya menyala |
| `ek-peta` Letak tempat ekstrem | `peta-dunia` | `{}` | — | asli | negara tempat ekstrem itu berada disorot di peta (keping 3D); tanpa sorot = peta umum |
| `ek-jalur` Jalur menuju tempat ekstrem | `rute` | `{"tampilan":"peta","gaya":"pesawat"}` | — | asli | perjalanan/jalur menuju tempat ekstrem (titik ke titik); tanpa titik = peta umum |

Contoh `params` (isi ganti sesuai narasi):
```json
{"cinematic":"terbang-bumi","params":{"andalan":"ek-flyover","fokus":{"lon":-5.6,"lat":36},"wilayah":{"x0":-7.2,"y0":35.3,"x1":-4.3,"y1":37},"rute":[[-6.9,35.95],[-5.6,35.93],[-4.6,36.05]],"titik":[{"nama":"TARIFA","lon":-5.6,"lat":36.01},{"nama":"GIBRALTAR","lon":-5.35,"lat":36.14}],"demZoom":10}}
{"cinematic":"zoom-angkasa","params":{"andalan":"ek-menukik","negara":"Indonesia","titik":{"lat":-4.08,"lon":137.16}}}
{"cinematic":"peta-dunia","params":{"andalan":"ek-peta","sorot":["Nepal"],"fokus":"Nepal"}}
{"cinematic":"rute","params":{"andalan":"ek-jalur","titik":[{"lat":27.7,"lon":85.32,"nama":"Kathmandu"},{"lat":27.99,"lon":86.93,"nama":"Everest"}]}}
```
<!-- /otomatis -->

Fokus: terbang dari angkasa ke satu tempat unik/ekstrem lalu menjelaskannya di peta.
Standar: flyover bersih tanpa garis rute (`tampilRute` false), bioma sesuai lokasi; pengukuran → `dim-*` (maks. 2× per mode).
