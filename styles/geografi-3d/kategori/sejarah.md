# Sejarah di Peta

<!-- otomatis: dibuat oleh `ainemo panduan-geo`, jangan diedit -->
Tema: **Perkamen Sejarah (sepia, warna pudar)** · mood musik: sinematik

| andalan | templat | dikunci | wajib diisi | gambar | kapan dipakai |
|---|---|---|---|---|---|
| `sj-wilayah` Wilayah masa lalu | `peta-dunia` | `{}` | — | perkiraan | wilayah/negara pada satu masa (satu adegan per masa). Kerajaan: `kerajaan` (nama yang disebut) + `tahun` (SM = negatif) atau `abad` yang diucapkan + `sorot` = negara modern yang pernah dikuasainya (daftar: src/geografi/data/kerajaan.ts) → satu warna, satu label tanpa bendera modern; tanpa sorot = peta umum |
| `sj-globe` Globe masa lalu | `globe` | `{"putar":1}` | — | perkiraan | letak satu wilayah bersejarah di bola bumi (wilayah harus muat di belahan depan); `kerajaan`/`tahun`/`abad` sama dengan sj-wilayah |
| `sj-ekspedisi` Jalur ekspedisi | `rute` | `{"tampilan":"peta","gaya":"putus"}` | `titik` | perkiraan | perjalanan/penjelajahan bersejarah dari titik ke titik |
| `sj-negara` Negara di masa itu | `peta-negara` | `{"relief":0.4,"tetangga":true,"sungai":true,"danau":false,"ibukota":true}` | `negara` | perkiraan | satu negara/wilayah yang sedang diceritakan sejarahnya; `tahun`/`abad` yang diucapkan tampil di samping nama negara, `kerajaan` hanya untuk kerajaan yang wilayahnya ≤ 3 negara modern |

Contoh `params` (isi ganti sesuai narasi):
```json
{"cinematic":"peta-dunia","params":{"andalan":"sj-wilayah","kerajaan":"Majapahit","tahun":1350,"sorot":["Indonesia","Malaysia","Brunei","Singapura"],"fokus":"Indonesia"}}
{"cinematic":"globe","params":{"andalan":"sj-globe","kerajaan":"Kekaisaran Romawi","tahun":117,"sorot":["Italia","Spanyol","Portugal","Prancis","Inggris","Belgia","Swiss","Austria","Yunani","Bulgaria","Romania","Turki","Suriah","Lebanon","Israel","Yordania","Mesir","Libya","Tunisia","Aljazair","Maroko","Kroasia","Albania","Makedonia Utara","Serbia"]}}
{"cinematic":"rute","params":{"andalan":"sj-ekspedisi","titik":["Lisbon","Madrid"]}}
{"cinematic":"peta-negara","params":{"andalan":"sj-negara","negara":"Indonesia","tahun":1945}}
```

Kerajaan yang dikenal pemeriksa (nama · masa · negara modern di wilayahnya):
- Tarumanagara · 358 M–669 M · IDN
- Sriwijaya · 650 M–1377 · IDN MYS SGP THA
- Mataram · 716 M–1755 · IDN
- Pajajaran · 669 M–1579 · IDN
- Singasari · 1222–1292 · IDN
- Majapahit · 1293–1527 · IDN MYS SGP BRN TLS
- Kesultanan Malaka · 1400–1511 · MYS IDN SGP
- Kesultanan Demak · 1475–1568 · IDN
- Kesultanan Aceh · 1496–1903 · IDN MYS
- Kesultanan Banten · 1526–1813 · IDN
- Kesultanan Ternate · 1257–1914 · IDN
- Kesultanan Gowa · 1300–1957 · IDN
- Hindia Belanda · 1800–1949 · IDN
- Kekaisaran Mongol · 1206–1368 · MNG CHN RUS KAZ UZB TKM KGZ TJK AFG IRN IRQ AZE ARM GEO TUR UKR KOR PRK PAK
- Dinasti Han · 202 SM–220 M · CHN PRK VNM
- Dinasti Tang · 618 M–907 M · CHN VNM MNG KGZ
- Dinasti Ming · 1368–1644 · CHN VNM
- Dinasti Qing · 1644–1912 · CHN MNG TWN
- Kekaisaran Jepang · 1868–1947 · JPN KOR TWN
- Kekaisaran Khmer · 802 M–1431 · KHM THA LAO VNM
- Ayutthaya · 1351–1767 · THA
- Kesultanan Mughal · 1526–1857 · IND PAK BGD AFG
- Kekaisaran Maurya · 322 SM–185 SM · IND PAK BGD NPL AFG
- Kekaisaran Persia · 550 SM–330 SM · IRN IRQ TUR SYR EGY AFG PAK LBN ISR JOR ARM TKM UZB
- Kekhalifahan Umayyah · 661 M–750 M · SAU SYR IRQ IRN EGY LBY TUN DZA MAR ESP PRT JOR LBN ISR YEM OMN AFG PAK
- Kekhalifahan Abbasiyah · 750 M–1258 · IRQ IRN SYR SAU EGY JOR LBN ISR YEM OMN AFG TKM UZB
- Kekaisaran Utsmaniyah · 1299–1922 · TUR GRC BGR SRB ALB MKD BIH ROU HUN SYR LBN ISR JOR IRQ EGY LBY TUN DZA SAU YEM
- Kekaisaran Romawi · 27 SM–476 M · ITA ESP PRT FRA GBR BEL NLD LUX CHE AUT SVN HRV BIH MNE SRB ALB MKD GRC BGR ROU HUN TUR SYR LBN ISR JOR EGY LBY TUN DZA MAR CYP MLT
- Bizantium · 330 M–1453 · TUR GRC BGR ALB MKD SRB ITA SYR LBN ISR EGY CYP
- Yunani Kuno · 800 SM–146 SM · GRC TUR CYP ITA
- Kekaisaran Aleksander Agung · 336 SM–323 SM · GRC MKD TUR SYR LBN ISR EGY IRQ IRN AFG PAK
- Kekaisaran Napoleon · 1804–1815 · FRA BEL NLD ITA HRV
- Austria-Hungaria · 1867–1918 · AUT HUN CZE SVK SVN HRV BIH ROU POL UKR
- Jerman Nazi · 1933–1945 · DEU AUT CZE POL
- Uni Soviet · 1922–1991 · RUS UKR BLR KAZ UZB TKM KGZ TJK GEO ARM AZE MDA EST LVA LTU
- Kekaisaran Rusia · 1721–1917 · RUS UKR BLR FIN POL KAZ GEO ARM AZE EST LVA LTU UZB TKM KGZ TJK
- Imperium Britania · 1583–1997 · GBR IRL IND PAK BGD LKA MMR AUS NZL CAN ZAF EGY SDN KEN UGA NGA GHA MYS SGP
- Mesir Kuno · 3100 SM–30 SM · EGY SDN
- Kartago · 814 SM–146 SM · TUN DZA MAR LBY ESP ITA MLT
- Kerajaan Aksum · 100 M–940 M · ETH ERI YEM
- Kekaisaran Mali · 1235–1670 · MLI SEN GMB GIN MRT NER BFA
- Kekaisaran Inka · 1438–1533 · PER BOL ECU CHL ARG COL
- Kekaisaran Aztek · 1428–1521 · MEX
- Peradaban Maya · 2000 SM–1697 · MEX GTM BLZ HND SLV
<!-- /otomatis -->

Fokus: perubahan wilayah/kerajaan/jalur ekspedisi dari waktu ke waktu; satu adegan per masa, urut waktu.

**Aturan kerajaan & tahun (Gelombang 0B, ditolak pemeriksa bila dilanggar):**
- Narasi menyebut kerajaan → `kerajaan` + `sorot` negara modern di wilayahnya. Label kerajaan menggantikan bendera & nama negara modern.
- `tahun` (SM = negatif, mis. -27) atau `abad` (14 = abad ke-14) HANYA yang diucapkan, dan harus di dalam masa kerajaan itu.
- Kerajaan luas (≥ 4 negara modern) dilarang diwakili satu negara: Romawi bukan Italia. Wilayah yang sangat lebar → `sj-globe`.
- Wilayah yang tampil = PERKIRAAN memakai batas negara sekarang. Naskah memakai "kira-kira/diperkirakan", jangan menyebutnya batas persis.
- Kerajaan yang belum ada di daftar boleh dipakai bila disebut narasi (pemeriksa memberi peringatan) — cek sumber masa & wilayahnya.
