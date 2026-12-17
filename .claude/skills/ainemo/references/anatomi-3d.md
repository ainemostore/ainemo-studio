# Panduan adegan studio Anatomi 3D (`anatomi-3d`)

Dibaca AI sebelum menyusun adegan video studio Anatomi 3D. Aturan visual lengkap: `styles/anatomi-3d/STYLE.md`.
Semua yang ada di sini sudah DI-ACC pemilik (2026-12-17/18) dan berlaku permanen untuk setiap video studio ini.

## Templat: `xray-organ`
Tubuh manusia UTUH dari data anatomi asli BodyParts3D (kulit tosca hologram, kerangka, pembuluh, saraf, semua organ).
Organ yang disorot berwarna realistis, sisanya abu-abu transparan. Kamera mulai dari tubuh utuh lalu masuk ke organ.

| params | isi |
|---|---|
| `organ` | satu kunci organ (lihat daftar) — atau pakai `fokus` |
| `fokus` | daftar kunci organ, yang pertama = tujuan kamera, mis. `["jantung","arteri","vena"]` |
| `simulasi` | simulasi TAMBAHAN; simulasi organ yang disorot SELALU dipasang otomatis |
| `pembuka` | `"kapsul"` = tokoh utama kapsul berdiri tegap lalu dipindai jadi tubuh bedah (WAJIB di adegan bedah pertama) |
| `otot` | `true` = lapisan otot ikut tampil (bawaan mati) |
| beats | `pindai` (mulai transisi, bawaan 1,2 dtk), `zoom` (kamera masuk ke organ) |

Kunci organ: jantung, paru, otak, hati, lambung, usus, ginjal, kandung-kemih, limpa, pankreas, kerongkongan, mata,
tulang, otot, arteri, vena, saraf.

## Simulasi WAJIB — organ yang dibahas → gerakannya
| Organ disorot | Simulasi (otomatis) | Yang terlihat |
|---|---|---|
| jantung | `detak` | serambi lalu bilik berkontraksi, ±70 detak/menit, menyala tiap detak |
| arteri, vena | `aliran` | darah mengalir: merah menjauhi jantung (arteri), biru kembali ke jantung (vena) |
| saraf | `impuls` | kilatan listrik dari otak lewat sumsum tulang belakang ke tangan & kaki |
| paru | `napas` | paru mengembang-mengempis ±15×/menit, udara mengalir ke bronkus |
| hati | `saring` | gelombang pengolahan darah dari vena porta ke seluruh hati |
| lambung, usus, kerongkongan | `peristaltik` | dinding meremas bergelombang mendorong isi |
| ginjal, kandung-kemih | `urin` | urin kuning turun lewat ureter, kandung kemih mengembang |
| tulang | `rangka` | cahaya pindai naik dari kaki ke kepala |
| otak | `sinyal` | gelombang sinyal + kilatan antar-sel saraf |

Pilih fokus sesuai kalimat narasi: "darah dipompa ke seluruh tubuh" → `["jantung","arteri","vena"]`; "sinyal dari otak
ke tangan" → `["saraf","otak"]`; "makanan dicerna" → `["lambung","usus","kerongkongan"]`.

## Contoh adegan
```json
{ "id": "pembuka", "cinematic": "xray-organ", "params": { "pembuka": "kapsul", "fokus": ["jantung","arteri","vena"] }, "beats": { "pindai": 0.8, "zoom": 3.4 } },
{ "id": "napas", "cinematic": "xray-organ", "params": { "organ": "paru" } },
{ "id": "saraf", "cinematic": "xray-organ", "params": { "fokus": ["saraf","otak"] } }
```

## Pemeriksa (validator menolak)
- adegan bedah pertama tanpa `pembuka: "kapsul"`;
- kunci organ atau nama simulasi yang tidak dikenal;
- templat milik studio lain.

## Data & kredit
Data BodyParts3D (CC BY 4.0) diunduh otomatis sekali ke `engine/public/anatomi`; kreditnya otomatis masuk paket unggah.
Saraf tepi & sumsum tulang belakang dibuat prosedural mengikuti posisi tulang asli (BodyParts3D hanya memuat saraf kepala).
