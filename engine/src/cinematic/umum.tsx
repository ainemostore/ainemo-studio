/** utilitas adegan bersama (dipindah dari scenes/merokok.tsx, 2026-12-15) */
import React from "react";

export const beat = (b: Record<string, number>, k: string, def: number) => b[k] ?? def;

export const Lights: React.FC<{ rim?: string; amb?: number }> = ({ rim = "#5fb8ff", amb = 0.35 }) => (
  <>
    <ambientLight intensity={amb} />
    <directionalLight position={[3, 4, 5]} intensity={2.2} color="#fff4e8" />
    <directionalLight position={[-4, 2, -5]} intensity={1.6} color={rim} />
  </>
);
