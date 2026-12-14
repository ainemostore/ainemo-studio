/**
 * Konfigurasi CLI (studio + render). Skrip `scripts/ainemo.ts` juga
 * meneruskan flag yang sama secara eksplisit agar render tidak bergantung pada file ini.
 */
import { Config } from "@remotion/cli/config";
import { existsSync, readFileSync } from "node:fs";

Config.setRspack(true);
Config.setVideoImageFormat("jpeg");
Config.setJpegQuality(95);
Config.setOverwriteOutput(true);
Config.setDefaultPremountInSeconds(2);
// Mode GPU hasil `ainemo cek-mesin` (engine/.mesin.json); bawaan ANGLE (D3D11, memakai GPU untuk WebGL).
const mesinGl = (() => {
  try {
    const g = existsSync(".mesin.json") ? (JSON.parse(readFileSync(".mesin.json", "utf8")) as { gl?: string }).gl : undefined;
    return g === "vulkan" || g === "swangle" ? g : "angle";
  } catch {
    return "angle";
  }
})();
Config.setChromiumOpenGlRenderer(mesinGl);
Config.setCodec("h264");
Config.setCrf(18);
Config.setPixelFormat("yuv420p");
Config.setDelayRenderTimeoutInMilliseconds(120000);
