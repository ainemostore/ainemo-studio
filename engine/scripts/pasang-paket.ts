/**
 * Paket gaya (keputusan pemilik 2026-12-17) — tanpa node_modules:
 *   node scripts/pasang-paket.ts status [--json]     paket gaya yang terpasang
 *   node scripts/pasang-paket.ts <berkas.zip>        pasang ZIP paket gaya (ainemo-gaya-<nama>-<versi>.zip)
 * Biasanya dipakai lewat studio: ⚙ Pengaturan → Paket gaya → Pasang paket. Aturan lengkap: scripts/lib/paket-gaya.ts.
 */
import { resolve } from "node:path";
import { studioBerlisensi } from "./lib/license.ts";
import { paketGaya } from "./lib/paket-gaya.ts";
import { ROOT } from "./lib/paths.ts";
import { pembaruan, sidik } from "./lib/pembaruan.ts";
import { STUDIOS } from "../src/scene/studios.ts";

const [, , arg, ...rest] = process.argv;
const pg = paketGaya(ROOT);
try {
  if (!arg || arg === "status") {
    const s = pg.status();
    if (rest.includes("--json")) console.log(JSON.stringify({ aktif: pg.aktif(), paket: s }));
    else for (const p of s) console.log(`${p.terpasang ? "✔" : "·"} ${p.nama}${p.versi ? ` (versi ${p.versi})` : ""}${p.terpasang ? "" : " — belum dipasang"}`);
  } else {
    const m = pg.pasang(resolve(arg), sidik, (s) => console.log(s));
    const sl = pembaruan(ROOT).selaraskanPaket(m.id);
    if (sl.beda && sl.dipulihkan === sl.beda) console.log(`✔ ${sl.beda} file paket disamakan dengan versi aplikasi terpasang`);
    else if (sl.beda) console.log(`⚠ ${sl.beda - sl.dipulihkan} file paket berbeda dari versi aplikasi — unduh ZIP paket versi yang sama dengan aplikasimu`);
    if (!studioBerlisensi().includes(m.id)) console.log(`⚠ studio ${STUDIOS[m.id].nama} belum termasuk lisensimu — paket tersimpan, studio tetap terkunci sampai lisensinya ditambah.`);
  }
} catch (e) {
  console.error(`✖ ${(e as Error).message}`);
  process.exit(1);
}
