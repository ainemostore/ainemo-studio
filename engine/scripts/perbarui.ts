/**
 * Pembaruan aplikasi edisi jual (tanpa node_modules — tetap jalan walau aplikasi sudah diubah pembeli):
 *   node scripts/perbarui.ts status [--json]
 *   node scripts/perbarui.ts cek [--json]            ambil info versi terbaru dari gudang rilis (tanpa memasang)
 *   node scripts/perbarui.ts pasang                  pasang versi terbaru (file yang kamu ubah tidak disentuh)
 *   node scripts/perbarui.ts kembalikan <path…> | --semua    pulihkan file aplikasi ke versi asli
 *   node scripts/perbarui.ts tawaran on|off          hidupkan / matikan tawaran pembaruan di studio
 * Aturan lengkap: scripts/lib/pembaruan.ts.
 */
import { spawnSync } from "node:child_process";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { pembaruan, TERTUNDA } from "./lib/pembaruan.ts";

const ENGINE = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const ROOT = resolve(ENGINE, "..");
const [, , cmd, ...rest] = process.argv;
const json = rest.includes("--json");
const args = rest.filter((a) => !a.startsWith("--"));
const p = pembaruan(ROOT);
const out = (o: unknown) => console.log(JSON.stringify(o));
const die = (m: string): never => {
  console.error(`✖ ${m}`);
  process.exit(1);
};

try {
  switch (cmd) {
    case "status": {
      const s = p.status();
      if (json) out(s);
      else {
        console.log(`Versi terpasang: ${s.versi ?? "?"} · sumber: ${s.sumber ?? "(tidak ada)"} · tawaran: ${s.off ? "mati" : "hidup"}`);
        console.log(`File aplikasi yang kamu ubah: ${s.ubahan.length}`);
        for (const u of s.ubahan) console.log(`  ${u.jenis === "dihapus" ? "−" : "✎"} ${u.path}`);
        if (s.tertunda.length) console.log(`Versi baru yang belum dipasang (karena file sudah kamu ubah): ${TERTUNDA}/${s.tertunda.join(", ")}`);
      }
      break;
    }
    case "cek": {
      const c = p.cek();
      if (json) out(c);
      else console.log(c.galat ? `✖ ${c.galat}` : c.ada ? `Versi baru tersedia: ${c.versi}\n${c.catatan.map((x) => `  • ${x}`).join("\n")}` : `✔ sudah versi terbaru (${c.versi})`);
      break;
    }
    case "pasang": {
      const r = p.pasang(console.log);
      if (r.npm) {
        console.log("• daftar pustaka berubah → memasang ulang dependensi engine (npm ci), bisa beberapa menit…");
        const n = spawnSync(process.platform === "win32" ? "npm.cmd" : "npm", ["ci", "--no-audit", "--no-fund"], { cwd: ENGINE, stdio: "inherit", shell: process.platform === "win32" });
        if (n.status !== 0) die("npm ci gagal — jalankan Install.cmd sekali lagi");
      }
      if (r.diganti || r.dihapus) console.log("■ selesai. Matikan lalu buka lagi studio agar versi baru dipakai.");
      break;
    }
    case "kembalikan": {
      const r = p.kembalikan(rest.includes("--semua") ? "semua" : args);
      if (json) out(r);
      else console.log(r.dipulihkan.length ? `✔ ${r.dipulihkan.length} file dipulihkan ke versi asli · salinanmu: ${r.cadangan}` : "tidak ada file yang dipulihkan");
      break;
    }
    case "tawaran": {
      p.setOff(args[0] === "off");
      console.log(`✔ tawaran pembaruan ${args[0] === "off" ? "dimatikan" : "dihidupkan"}`);
      break;
    }
    default:
      die("perintah: status | cek | pasang | kembalikan | tawaran");
  }
} catch (e) {
  if (json) out({ galat: (e as Error).message });
  else die((e as Error).message);
}
