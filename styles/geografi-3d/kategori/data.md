# Peta Data & Statistik

<!-- otomatis: dibuat oleh `ainemo panduan-geo`, jangan diedit -->
Tema: **Data Malam (peta redup, data menyala)** · mood musik: percaya-diri

| andalan | templat | dikunci | wajib diisi | gambar | kapan dipakai |
|---|---|---|---|---|---|
| `dt-batang` Batang 3D tumbuh dari negara | `peta-data` | `{"tampilan":"peta","tinggi":true,"bentuk":"batang"}` | `data` | asli | peringkat/angka beberapa negara (≤ 8): batang 3D tumbuh dari tengah tiap negara |
| `dt-wilayah-warna` Peta warna data | `peta-data` | `{"tampilan":"peta","tinggi":false}` | — | asli | sebaran nilai di banyak negara satu kawasan (warna makin terang = makin besar); tanpa data = peta umum |
| `dt-sorot` Negara peringkat disorot | `peta-dunia` | `{}` | — | asli | 1–4 negara peringkat teratas/terbawah disorot dengan angkanya di HUD; tanpa sorot = peta umum |
| `dt-sebaran` Sebaran di dalam negara | `peta-negara` | `{"relief":0.3,"tetangga":true,"sungai":false,"danau":false}` | `negara`, `sebaran` | asli | kepadatan/penduduk/kota di dalam satu negara (ikon menyebar dari satu arah) |

Contoh `params` (isi ganti sesuai narasi):
```json
{"cinematic":"peta-data","params":{"andalan":"dt-batang","data":{"Indonesia":278,"Filipina":115,"Vietnam":99,"Thailand":72,"Malaysia":34}}}
{"cinematic":"peta-data","params":{"andalan":"dt-wilayah-warna","data":{"Indonesia":278,"Malaysia":34,"Filipina":115,"Vietnam":99,"Thailand":72,"Myanmar":54,"Kamboja":17,"Laos":8}}}
{"cinematic":"peta-dunia","params":{"andalan":"dt-sorot","sorot":["India"],"fokus":"India"}}
{"cinematic":"peta-negara","params":{"andalan":"dt-sebaran","negara":"Indonesia","sebaran":{"ikon":"orang","jumlah":120,"dari":"barat"}}}
```
<!-- /otomatis -->

Fokus: penduduk, kepadatan, peringkat & sebaran.
Standar: semua negara yang tampil disebut narasi; batang maks. 8 negara; angka lewat narasi + subtitle (HUD angka sudah dimatikan).
