/**
 * Program D · Pemeriksa teks di layar (berjalan di setiap frame still/render, tidak menggambar apa pun).
 * ATURAN PEMILIK 2026-12-14: di layar hanya logo (gambar) + subtitle. Teks lain apa pun → `[QA] f<frame> teks di layar: "…"`.
 * Tetap memeriksa juga:
 * Membandingkan kotak teks semua label (`data-qa-label`) dan subtitle (`data-qa-sub`) yang terlihat; bila dua kelompok
 * teks berbeda saling menimpa, dicatat ke konsol sebagai `[QA] f<frame> teks bertabrakan: "…" × "…"`.
 */
import { useLayoutEffect } from "react";
import { useCurrentFrame } from "remotion";

type Box = { x0: number; y0: number; x1: number; y1: number };

const visible = (el: Element) => {
  let e: Element | null = el;
  while (e) {
    const cs = getComputedStyle(e);
    if (cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) < 0.15) return false;
    e = e.parentElement;
  }
  return true;
};

/** kotak per baris teks di dalam elemen (hanya teks yang benar-benar terlihat) */
const textBoxes = (root: Element): { boxes: Box[]; text: string } => {
  const boxes: Box[] = [];
  let text = "";
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const s = (n.textContent ?? "").trim();
    if (!s || !n.parentElement || !visible(n.parentElement)) continue;
    range.selectNodeContents(n);
    for (const r of Array.from(range.getClientRects())) if (r.width > 2 && r.height > 2) boxes.push({ x0: r.left, y0: r.top, x1: r.right, y1: r.bottom });
    if (text.length < 40) text += (text ? " " : "") + s;
  }
  return { boxes, text: text.slice(0, 40) };
};

const overlap = (a: Box, b: Box) => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));

export const QaLabels: React.FC = () => {
  const frame = useCurrentFrame();
  useLayoutEffect(() => {
    // 1) teks apa pun di luar subtitle = pelanggaran
    const liar: string[] = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    for (let n = walker.nextNode(); n && liar.length < 4; n = walker.nextNode()) {
      const txt = (n.textContent ?? "").trim();
      const el = n.parentElement;
      // HUD data studio Geografi (keputusan pemilik 2026-12-16) dan teks studio 3D Explainer Documentary (keputusan pemilik
      // 2026-12-18 no. 2, hanya templat dok-*) boleh tampil; tetap ikut cek tabrakan di bawah
      if (!txt || !el || el.closest("[data-qa-sub]") || el.closest("[data-qa-hud]") || el.closest("[data-qa-teks-studio]") || el.closest("style,script,noscript,title")) continue;
      if (!visible(el)) continue;
      range.selectNodeContents(n);
      const r = range.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) continue;
      liar.push(txt.slice(0, 30));
    }
    if (liar.length) console.warn(`[QA] f${frame} teks di layar (hanya logo + subtitle yang boleh): "${liar.join('", "')}"`);
    // 2) teks bertabrakan (subtitle × label lama, bila sakelar teks pernah dinyalakan)
    const groups = [...Array.from(document.querySelectorAll("[data-qa-label]")), ...Array.from(document.querySelectorAll("[data-qa-sub]"))]
      .filter((el, i, all) => !all.some((o, j) => j !== i && o.contains(el) && o !== el))
      .map((el) => ({ el, ...textBoxes(el) }))
      .filter((g) => g.boxes.length > 0);
    const seen = new Set<string>();
    for (let i = 0; i < groups.length; i++)
      for (let j = i + 1; j < groups.length; j++) {
        let area = 0;
        for (const a of groups[i].boxes) for (const b of groups[j].boxes) area += overlap(a, b);
        if (area > 40) {
          const key = `${groups[i].text}|${groups[j].text}`;
          if (seen.has(key)) continue;
          seen.add(key);
          console.warn(`[QA] f${frame} teks bertabrakan: "${groups[i].text}" × "${groups[j].text}"`);
        }
      }
    // 3) batas aman tepi HUD Geografi (keputusan pemilik 2026-12-21): teks HUD dilarang terlalu besar / mepet tepi kanan layar
    const vw = window.innerWidth || 1080;
    for (const hudEl of Array.from(document.querySelectorAll("[data-qa-hud]"))) {
      if (!visible(hudEl)) continue;
      const g = textBoxes(hudEl);
      if (!g.boxes.length) continue;
      const maxX = Math.max(...g.boxes.map((b) => b.x1));
      const minX = Math.min(...g.boxes.map((b) => b.x0));
      if (maxX > vw * 0.945 || minX < vw * 0.025) {
        console.warn(`[QA] f${frame} HUD melampaui batas aman tepi layar (${Math.round((maxX / vw) * 100)}% lebar): "${g.text}"`);
      }
    }
  }, [frame]);
  return null;
};
