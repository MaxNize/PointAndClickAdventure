// Krankenmappen: Pappdeckel mit Rücken, ein Stapel Blätter, ein Leinenband und ein Schild, auf dem nur eine Nummer steht. Mitte unter der
// Mappe, der Leser steht bei +Z.
import type { BufferGeometry } from "three";
import { capitals, glue } from "../kit/signs.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Goods } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";
import { own } from "./things.ts";

export const FILE = { w: 0.205, d: 0.29 } as const;
const FLAT: V3 = [-90, 0, 0];
export type FileSpec = { seed: string; /** Dicke */ t?: number; tone?: number; nr?: string; /** liegt mit der Rückseite nach oben und klebt */ sticky?: boolean };

function pages(kit: Kit, { w, d }: typeof FILE, t: number, random: () => number): BufferGeometry[] {
  const layers = Math.max(3, Math.round(t / 0.0055));
  return Array.from({ length: layers }, (_, i) => own(kit.paint(kit.place(kit.bevelBox(w - 0.014 + random() * 0.01, (t - 0.006) / layers - 0.0004, d - 0.018 + random() * 0.014, { bevel: 0 }), { at: [0.003 + (random() - 0.5) * 0.005, 0.003 + ((i + 0.5) * (t - 0.006)) / layers, (random() - 0.5) * 0.006], rotate: [0, (random() - 0.5) * 2.4, 0] }), { tone: 0.45 + random() * 0.25, dirt: 0.15 })));
}
export function file(kit: Kit, { seed, t = 0.03, tone = 0, nr, sticky = false }: FileSpec): Goods {
  const random = kit.rng(`mappe/${seed}`), { w, d } = FILE, gone = (g: BufferGeometry, k: number) => own(kit.paintWear(kit.paint(kit.refine(g, 0.1), { tone: tone + k }), { amount: 0.75, dirt: 0.35, radius: 0.007 }));
  const cover = (y: number, tilt: number) => kit.place(kit.extrude(kit.roundCorners([[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]], 0.008, { segments: 3 }), { depth: 0.0024, bevel: 0.0007, segments: 1, rim: 0 }), { at: [0, y, 0], rotate: [-90, 0, tilt] });
  const back: V2[] = Array.from({ length: 7 }, (_, i) => { const a = Math.PI / 2 + (Math.PI * i) / 6; return [Math.cos(a) * 0.006, t / 2 + (Math.sin(a) * t) / 2]; });
  const spine = kit.place(kit.extrude(back, { depth: d - 0.004, bevel: 0, rim: 0, center: true }), { at: [-w / 2 + 0.002, 0, 0] }), lid = t + 0.0012, bend = kit.deform(kit.refine(cover(t - 0.0024, 0.6), 0.075), (p) => { p.y += 0.0045 * Math.max(0, p.x / w + p.z / d - 0.55) ** 2 * 6; });
  const out: Goods = { pappe: [gone(cover(0, 0), -0.1), gone(bend, 0.05), gone(spine, -0.3)], papier: pages(kit, FILE, t, random) };
  // Band quer herum, vorn verknotet
  const band = own(kit.paint(kit.tube([[-w / 2 - 0.0075, t / 2, 0.055], [-w / 2 - 0.0035, lid + 0.0006, 0.055], [0, lid + 0.0022, 0.056], [w / 2 + 0.001, lid + 0.0014, 0.057], [w / 2 + 0.0022, 0.002, 0.057]], 0.001, { bend: 0.004, profile: [[-0.0006, -0.005], [0.0006, -0.005], [0.0006, 0.005], [-0.0006, 0.005]], normal: [0, 0, 1] }), { tone: 0.5, dirt: 1 }));
  out.stein = [band];
  if (nr) {
    out.papier!.push(own(kit.paint(kit.place(kit.bevelBox(0.082, 0.0012, 0.066, { bevel: 0.0003, segments: 1, rim: 0 }), { at: [0, lid + 0.001, -0.055], rotate: [0, 1.4, 0] }), { tone: 0.9, dirt: 0.1 })));
    out.tafel = [own(kit.paint(kit.place(capitals(kit, { text: nr, at: [0, -0.021], size: 0.042 }, 0.0006), { at: [0, lid + 0.0012, -0.055], rotate: [-90, 1.4, 0] }), { tone: -0.5 }))];
  }
  if (sticky) {
    // Zäher Rest am Rand: ein Wulst ringsum mit Nasen über die Kante, dazu glänzende Flecken auf dem Deckel
    const edges = [glue(kit, `${seed}/v`, [-0.085, 0], [0.085, 0], 0, 5), glue(kit, `${seed}/s`, [-0.12, 0], [0.12, 0], 0, 6)] as const;
    const runs = [...edges[0].map((g) => kit.place(g, { at: [0, lid + 0.0004, d / 2 - 0.001] })), ...edges[1].map((g) => kit.place(g, { at: [w / 2 - 0.0005, lid + 0.0004, 0], rotate: [0, 90, 0] }))];
    const spots = Array.from({ length: 7 }, (_, i) => { const r = 0.007 + random() * 0.013, u = (random() - 0.5) * (w - 0.05), v = (random() - 0.5) * (d - 0.05); return kit.place(kit.extrude(Array.from({ length: 14 }, (_, k): V2 => { const a = (k / 14) * Math.PI * 2, q = r * (0.75 + 0.5 * kit.noise(Math.cos(a) + i, Math.sin(a), i)); return [Math.cos(a) * q, Math.sin(a) * q * 0.8]; }), { depth: 0.0011, bevel: 0.0005, segments: 1, rim: 0 }), { at: [u, lid + 0.0006, v], rotate: FLAT }); });
    out.wachs = [...runs, ...spots].map((g) => own(kit.paint(g, { tone: -0.75, dirt: 0.6 })));
  }
  return out;
}
