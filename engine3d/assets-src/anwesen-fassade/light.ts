// Gerechnetes Licht für die Fassade: Winterabend, der Himmel gibt wenig und blau, aus jedem der zwanzig Fenster fällt derselbe warme Schein.
// Alles ist `bild`, das Licht des Salons erreicht es also nicht, und keine Farbwelt rechnet es um.
import { BufferAttribute, type BufferGeometry } from "three";
import type { V3 } from "../kit/solid.ts";
import { clamp, FRONT, PANE, WINDOWS } from "./plan.ts";

/** Leuchtdichten, linear: Himmel von oben, vom Horizont her, Rückschein des Schnees von unten */
const SKY: V3 = [0.082, 0.112, 0.18], SIDE: V3 = [0.026, 0.036, 0.062], BOUNCE: V3 = [0.02, 0.026, 0.042];
/** Schein eines Fensters: orange, damit er auf blauem Schnee nicht grünlich wird */
const GLOW: V3 = [3.1, 1.6, 0.36], AREA = 4 * PANE.half * PANE.tall;
export type Albedo = V3 | ((p: V3, n: V3) => V3);
export type Lit = { /** Anteil des Himmels, für Schatten am Boden */ sky?: (p: V3) => number; /** Anteil des Fensterscheins */ warm?: (p: V3) => number };

/** Schein aller Fenster an einer Stelle, 0 bis 1. Verdeckung zählt nicht mit: Vor der Front steht fast nichts. */
function glowAt([x, y, z]: V3, n: V3): number {
  const dz = z - FRONT.face + 0.12;
  if (dz <= 0) return 0;
  let sum = 0;
  for (const [wx, wy] of WINDOWS) {
    const dx = wx - x, dy = wy - y, rr = dx * dx + dy * dy + dz * dz, r = Math.sqrt(rr), facing = (dx * n[0] + dy * n[1] - dz * n[2]) / r;
    if (facing > 0) sum += (AREA * (dz / r) * facing) / (Math.PI * rr + AREA);
  }
  return sum;
}
const byte = (v: number): number => Math.round(255 * clamp(v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055));

/** Schreibt je Ecke die fertige Farbe */
export function lightUp(g: BufferGeometry, albedo: Albedo, { sky = () => 1, warm = () => 1 }: Lit = {}): BufferGeometry {
  const p = g.attributes.position!, n = g.attributes.normal!, colors = new Uint8Array(p.count * 4);
  for (let i = 0; i < p.count; i++) {
    const at: V3 = [p.getX(i), p.getY(i), p.getZ(i)], way: V3 = [n.getX(i), n.getY(i), n.getZ(i)], glow = warm(at) * glowAt(at, way), open = sky(at), up = Math.max(0, way[1]), down = Math.max(0, -way[1]);
    const tone = typeof albedo === "function" ? albedo(at, way) : albedo;
    for (let k = 0; k < 3; k++) colors[i * 4 + k] = byte(tone[k]! * (open * (SKY[k]! * up + SIDE[k]! * (1 - up) + BOUNCE[k]! * down) + GLOW[k]! * glow));
  }
  g.setAttribute("color", new BufferAttribute(colors, 4, true));
  g.userData.painted = true;
  return g;
}
/** Rückstrahlung, linear */
export const STONE: V3 = [0.14, 0.14, 0.155], IRON: V3 = [0.035, 0.035, 0.045], SILVER: V3 = [1.5, 1.6, 1.8], NEEDLE: V3 = [0.05, 0.06, 0.065], SNOW: V3 = [0.84, 0.9, 0.98];
