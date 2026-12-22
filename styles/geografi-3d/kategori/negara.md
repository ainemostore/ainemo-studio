# Negara & Perbatasan Unik

<!-- otomatis: dibuat oleh `ainemo panduan-geo`, jangan diedit -->
Tema: **Relief Emas Hangat (emas tua, bayangan toska)** · mood musik: twist-misterius

| andalan | templat | dikunci | wajib diisi | gambar | kapan dipakai |
|---|---|---|---|---|---|
| `nb-menukik` Menukik ke negara | `zoom-angkasa` | `{"relief":0.9,"lamaGlobe":1.6}` | `negara` | asli | pembuka / memperkenalkan satu negara: globe besar lalu menukik ke negara berelief emas |
| `nb-relief` Relief negara & garis batas | `peta-negara` | `{"relief":0.9,"tetangga":true,"sungai":true,"danau":true,"ibukota":true}` | `negara` | asli | bentuk & garis batas satu negara dengan medan berelief asli |
| `nb-bertetangga` Keping negara bertetangga | `peta-dunia` | `{}` | — | asli | 2–4 negara yang berbatasan / dibandingkan letaknya (keping 3D berwarna, semua disebut di narasi); tanpa sorot = peta umum untuk kalimat tanpa nama negara |
| `nb-garis` Garis batas di peta | `rute` | `{"tampilan":"peta","gaya":"putus"}` | — | asli | garis batas, zona waktu, atau garis tanggal yang ditarik titik ke titik di peta; tanpa titik = peta umum untuk kalimat tanpa nama tempat |

Contoh `params` (isi ganti sesuai narasi):
```json
{"cinematic":"zoom-angkasa","params":{"andalan":"nb-menukik","negara":"Indonesia"}}
{"cinematic":"peta-negara","params":{"andalan":"nb-relief","negara":"Indonesia"}}
{"cinematic":"peta-dunia","params":{"andalan":"nb-bertetangga","sorot":["Mesir","Sudan"],"fokus":"Sudan"}}
{"cinematic":"rute","params":{"andalan":"nb-garis","titik":[{"lat":-2.6,"lon":140.98},{"lat":-9.1,"lon":141.02}]}}
```
<!-- /otomatis -->

Fokus: batas & garis aneh, negara kecil/terkurung, enklave, zona waktu, garis tanggal.
Standar: relief DEM asli, bendera negara, kamera tidak memotong wilayah tetangga. Jarak antar tempat → `dim-jarak-peta`.
