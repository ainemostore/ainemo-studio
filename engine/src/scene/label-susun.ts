/**
 * LABEL ANTI-TUMPUK (Gelombang 0B, bug 10, 2026-12-22): memilih sisi label (atas/bawah/kanan/kiri/…) untuk pin yang berdekatan.
 * Sisi dipilih SEKALI per adegan dari beberapa titik waktu, jadi label tidak pernah berpindah sisi atau berkedip di tengah adegan.
 * Murni (tanpa React/three/DOM) agar bisa diuji di Node.
 */
export type TitikLayar = { x: number; y: number } | null;
/** jangkar = `sprite.center`: 0..1 di dalam label; di luar 0..1 = label berjarak dari pinnya */
export type Jangkar = [number, number];
export type ItemLabel = {
  /** posisi pin (piksel 1080×1920) pada tiap titik waktu; null = tidak terlihat */
  titik: TitikLayar[];
  w: number;
  h: number;
  /** label yang tidak boleh dipindah (nama negara di tengah negaranya) */
  tetap?: Jangkar;
  /** hanya boleh bertingkat ke atas/bawah (label puncak batang data: tidak boleh pindah ke samping negaranya) */
  tegak?: boolean | "tengah";
};

const kotak = (p: { x: number; y: number }, w: number, h: number, j: Jangkar) => {
  const x0 = p.x - j[0] * w;
  // jangkar y dihitung dari BAWAH label (sama dengan sprite three.js); y layar ke bawah
  const y1 = p.y + j[1] * h;
  return { x0, x1: x0 + w, y0: y1 - h, y1 };
};
type Kotak = ReturnType<typeof kotak>;
const irisan = (a: Kotak, b: Kotak) => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));

const PILIHAN = (w: number): Jangkar[] => {
  const g = 18 / Math.max(40, w);
  return [
    [0.5, -0.4],
    [-g, 0.5],
    [1 + g, 0.5],
    [0.5, 1.4],
    [-g, -0.25],
    [1 + g, -0.25],
    [-g, 1.25],
    [1 + g, 1.25],
    [0.5, -1.55],
    [0.5, 2.55],
    [-g, -1.4],
    [1 + g, -1.4],
    [-g, 2.4],
    [1 + g, 2.4],
  ];
};

/** label negara: utamakan TEPAT di tengah negaranya (aturan pemilik 2026-12-17), naik/turun hanya bila bertumpuk */
const TENGAH: Jangkar[] = [[0.5, 0.5], [0.5, -0.55], [0.5, 1.55], [0.5, -1.6], [0.5, 2.6], [0.5, -2.65]];
const TEGAK: Jangkar[] = [[0.5, 0], [0.5, -1.1], [0.5, 1.1], [0.5, -2.2], [0.5, 2.2], [0.5, -3.3]];

/** hasil: jangkar tiap label + luas tumpukan yang tersisa (0 = bersih) */
export const susunLabel = (items: ItemLabel[]): { jangkar: Jangkar[]; sisa: number } => {
  const n = items[0]?.titik.length ?? 0;
  const jangkar: Jangkar[] = items.map((x) => x.tetap ?? [0.5, -0.4]);
  const pasang = (urut: number[], semua: boolean) => {
    for (const i of urut) {
      const it = items[i];
      if (it.tetap) continue;
      let best = Infinity;
      (it.tegak === "tengah" ? TENGAH : it.tegak ? TEGAK : PILIHAN(it.w)).forEach((j, ke) => {
        let biaya = ke * 12;
        for (let t = 0; t < n; t++) {
          const p = it.titik[t];
          if (!p) continue;
          const k = kotak(p, it.w, it.h, j);
          biaya += Math.max(0, 24 - k.x0) * 60 + Math.max(0, k.x1 - 1056) * 60 + Math.max(0, 40 - k.y0) * 60;
          items.forEach((o, q) => {
            if (q === i || !o.titik[t]) return;
            const po = o.titik[t]!;
            // jangan menutup pin tetangga
            if (!o.tetap) biaya += irisan(k, { x0: po.x - 12, x1: po.x + 12, y0: po.y - 12, y1: po.y + 12 }) * 2;
            if (semua || o.tetap || urut.indexOf(q) < urut.indexOf(i)) biaya += irisan(k, kotak(po, o.w, o.h, jangkar[q]));
          });
        }
        if (biaya < best) {
          best = biaya;
          jangkar[i] = j;
        }
      });
    }
  };
  const urut = items.map((_, i) => i);
  pasang(urut, false);
  pasang(urut, true);
  pasang(urut, true);
  let sisa = 0;
  for (let t = 0; t < n; t++)
    for (let a = 0; a < items.length; a++)
      for (let b = a + 1; b < items.length; b++) {
        const pa = items[a].titik[t];
        const pb = items[b].titik[t];
        if (pa && pb) sisa = Math.max(sisa, irisan(kotak(pa, items[a].w, items[a].h, jangkar[a]), kotak(pb, items[b].w, items[b].h, jangkar[b])));
      }
  return { jangkar, sisa };
};
