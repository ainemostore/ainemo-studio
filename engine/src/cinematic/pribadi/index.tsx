/**
 * Adegan video milikmu (per judul). Adegan baru: buat pribadi/<slug>.tsx lalu daftarkan kuncinya di PRIVATE_SCENES.
 */
import type React from "react";
import type { CineProps } from "../templates.tsx";

export const PRIVATE_SCENES: Record<string, React.FC<CineProps>> = {};
