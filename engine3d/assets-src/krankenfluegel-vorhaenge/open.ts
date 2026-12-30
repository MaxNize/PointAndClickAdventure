// Offene Vorhänge: Leinen an Ringen, zu beiden Seiten jedes Fensters gerafft und in Hüfthöhe gebunden.
import type { BufferGeometry } from "three";
import { cloth } from "../bett-links/bedding.ts";
import type { Kit } from "../kit/types.ts";
import { ROD, WINDOW } from "../krankenfluegel-huelle/measures.ts";

const smooth = (t: number) => { const u = Math.min(1, Math.max(0, t)); return u * u * (3 - 2 * u); };
export const TIE = 1.32, HEM = 0.62;

/** Bahn neben dem Fenster, `s` ist die Seite. Oben 34 cm breit in tiefen Falten, an der Schnur schmal, darunter wieder weit. */
export function bundle(kit: Kit, x: number, s: 1 | -1, seed: number): BufferGeometry {
  const outer = x + s * ROD.half, folds = 5 + (seed % 2), drop = ROD.y - 0.03 - HEM;
  const width = (y: number) => (y > TIE ? 0.13 + 0.23 * smooth((y - TIE) / 1.7) : 0.13 + 0.12 * smooth((TIE - y) / 0.5));
  const deep = (y: number) => (Math.abs(y - TIE) < 0.05 ? 0.024 : 0.024 + 0.03 * smooth(Math.abs(y - TIE) / 0.4));
  const g = cloth(56, 40, (across, v) => {
    const u = 1 - across;
    const y = ROD.y - 0.03 - drop * v, w = width(y), sway = 0.03 * smooth((ROD.y - y) / 2.4) * Math.sin(v * 5 + seed), a = u * folds * Math.PI * 2 + 0.5 * kit.noise(v * 2.2, u * 3, seed);
    const over = 0.05 * smooth(1 - Math.abs(y - TIE - 0.16) / 0.22) * Math.sin(u * Math.PI);
    return [outer - s * (w * (s < 0 ? u : 1 - u) + sway * 0.4 - 0.03), y + 0.02 * Math.sin(a * 0.5) * v, ROD.z + deep(y) * Math.sin(a) + over + 0.012 * (kit.noise(u * 9, v * 11, seed) - 0.5)];
  }, 0);
  kit.paint(g, { tone: 0.5, dirt: 1 });
  return kit.paint(g, { tone: 0.2, dirt: 0.75, where: ([, y]) => Math.max(0, 1 - (y - HEM) / 0.4) });
}
/** Schnur um die Raffung, das Ende hängt */
export const cord = (kit: Kit, x: number, s: 1 | -1): BufferGeometry => {
  const cx = x + s * (ROD.half - 0.035), loop = Array.from({ length: 15 }, (_, i): [number, number, number] => { const a = (i / 14) * Math.PI * 2; return [cx + Math.cos(a) * 0.082, TIE + 0.012 * Math.sin(a), ROD.z + Math.sin(a) * 0.045]; });
  return kit.merge(kit.tube(loop, 0.009, { radial: 6 }), kit.tube([[cx, TIE, ROD.z + 0.05], [cx - s * 0.015, TIE - 0.12, ROD.z + 0.06], [cx, TIE - 0.24, ROD.z + 0.05]], 0.007, { radial: 5 }));
};

/** Eisenstange mit Haltern und Ringen, bleibt in beiden Zuständen */
export function rod(kit: Kit): BufferGeometry[] {
  const out: BufferGeometry[] = [];
  for (const x of WINDOW.x) {
    out.push(kit.tube([[x - ROD.half - 0.08, ROD.y, ROD.z], [x + ROD.half + 0.08, ROD.y, ROD.z]], 0.012, { radial: 8 }));
    for (const s of [-1, 1]) out.push(kit.place(kit.lathe([[0, -0.024], [0.017, -0.017], [0.024, 0], [0.017, 0.017], [0, 0.024]], { segments: 10 }), { at: [x + s * (ROD.half + 0.09), ROD.y, ROD.z] }), kit.tube([[x + s * (ROD.half + 0.04), ROD.y, ROD.z], [x + s * (ROD.half + 0.04), ROD.y - 0.02, 0.0]], 0.009, { radial: 6 }));
  }
  return out.map((g) => kit.paint(g, { tone: -0.2, wear: 0.4 }));
}
