// Zeilen der Materialtabellen in docs/vertrag/material.md, gerechnet aus src/materials/names.ts. Die letzte Spalte
// („Wofür“) ist von Hand geschrieben, der Test vergleicht nur die Spalten davor.
import { MATERIALS, type MaterialSpec } from "../../src/materials/names.ts";

const hex = (color: number) => `\`#${color.toString(16).padStart(6, "0")}\``, dec = (v: number) => String(v).replace(".", ",");
const UV = { grain: "Faser entlang U", wall: "V senkrecht" } as const;
const note = (s: MaterialSpec) => [s.uv && UV[s.uv], s.transparent && "durchsichtig"].filter(Boolean).join(", ") || "–";

/** Anfang jeder Zeile: Name, Grundton, Metall, Rauheit, Besonderes */
export const surfaceRows = (): string[] => Object.entries(MATERIALS).filter(([name]) => !name.startsWith("leuchten-"))
  .map(([name, s]) => `| \`${name}\` | ${hex(s.color)} | ${dec(s.metal)} | ${dec(s.rough)} | ${note(s)} |`);
export const glowRows = (): string[] => Object.entries(MATERIALS).filter(([name]) => name.startsWith("leuchten-")).map(([name, { color }]) => `| \`${name}\` | ${hex(color)} |`);
