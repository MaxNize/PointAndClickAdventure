// Krankenbett: weiß gestrichenes Eisen mit Gittern an Kopf und Fuß, Emailleschild mit der Nummer, Leinen und eine graue Wolldecke.
// Ein Bausatz für alle sechs. Ursprung: Bettmitte am Boden, der Kopf zeigt zur Wand (−Z).
import type { BufferGeometry } from "three";
import { type AssetDef, defineAsset } from "../kit/index.ts";
import { capitals } from "../kit/signs.ts";
import type { V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { BED } from "../krankenfluegel-huelle/measures.ts";
import { cover, HALF, linen, pillow, TOP } from "./bedding.ts";

export type Made = { nr: 1 | 2 | 3 | 4 | 5 | 6; /** benutzt: Decke halb zurückgeschlagen, Kissen eingedrückt */ used: boolean };
const HEAD_Z = -BED.l / 2 + 0.02, FOOT_Z = BED.l / 2 - 0.02, X = BED.w / 2 - 0.02;

/** Gitter: zwei Pfosten mit Knauf, flacher Bogen, Querrohr und senkrechte Stäbe */
function grid(kit: Kit, z: number, high: number, bars: number): BufferGeometry[] {
  const out: BufferGeometry[] = [], rise = 0.09, post = high - rise, bow = (x: number) => post - 0.05 + (rise + 0.05) * Math.sqrt(Math.max(0, 1 - (x / X) ** 2 * 0.92)) - 0.014, low = 0.3;
  for (const s of [-1, 1]) {
    out.push(kit.tube([[s * X, 0.03, z], [s * X, post, z]], 0.017, { radial: 8 }), kit.place(kit.lathe([[0, 0], [0.016, 0], [0.024, 0.02], [0.02, 0.042], [0, 0.052]], { segments: 10 }), { at: [s * X, post - 0.004, z] }));
    out.push(kit.place(kit.lathe([[0, 0], [0.024, 0], [0.02, 0.035], [0, 0.035]], { segments: 10 }), { at: [s * X, 0, z] }));
  }
  out.push(kit.tube(Array.from({ length: 15 }, (_, i): V3 => { const x = -X + (2 * X * i) / 14; return [x, bow(x), z]; }), 0.013, { radial: 7 }), kit.tube([[-X, low, z], [X, low, z]], 0.013, { radial: 7 }), kit.tube([[-X, post - 0.13, z], [X, post - 0.13, z]], 0.01, { radial: 6 }));
  for (let i = 1; i <= bars; i++) { const x = -X + (2 * X * i) / (bars + 1); out.push(kit.tube([[x, low, z], [x, bow(x), z]], 0.0075, { radial: 6 })); }
  return out;
}
/** Kalkweiße Ölfarbe, an Knauf und Stäben bis aufs Eisen abgegriffen */
export const enamel = (kit: Kit, g: BufferGeometry, seed: number): BufferGeometry => {
  kit.paint(g, { tone: 0.6, dirt: 1 });
  return kit.paint(g, { tone: -0.7, dirt: 0, where: ([x, y, z]) => Math.max(0, Math.min(1, (kit.noise(x * 26 + seed, y * 22, z * 9) - 0.69) * 14)) });
};

export function wardBed({ nr, used }: Made): AssetDef {
  const id = `krankenfluegel-bett-${nr}`;
  return defineAsset({
    id,
    budget: { triangles: 24000, size: [0.98, 1.17, 2.0], tolerance: 0.12 },
    build(kit: Kit) {
      kit.ambient({ distance: 0.35, growth: 0.05, detail: 0.05, ground: true, wall: false });
      const rails = [-1, 1].map((s) => kit.place(kit.bevelBox(0.03, 0.05, BED.l - 0.06, { bevel: 0.005, segments: 1, rim: 0 }), { at: [s * (X + 0.002), 0.33, 0] }));
      const iron = [...grid(kit, HEAD_Z, BED.head, 7), ...grid(kit, FOOT_Z, BED.foot, 7), ...rails].map((g) => enamel(kit, g, nr));
      const mattress = linen(kit, kit.place(kit.refine(kit.bevelBox(BED.w - 0.06, TOP - 0.37, BED.l - 0.1, { bevel: 0.035 }), 0.3), { at: [0, (TOP + 0.35) / 2 - 0.008, 0] }), 0.18);
      const turned = used ? -0.02 : -0.4, sheets = [cover(kit, { from: -0.89, to: turned + 0.12, hang: 0.1, lift: 0.004, seed: nr, creased: used ? 1.6 : 0.8, nv: 16 }), cover(kit, { from: turned, to: 0.88, hang: 0.24, lift: 0.014, seed: nr + 11, creased: used ? 1.5 : 0.55 })].map((g) => linen(kit, g));
      // Umschlag am oberen Rand des Überwurfs
      const fold = linen(kit, cover(kit, { from: turned - 0.015, to: turned + 0.2, hang: 0.2, lift: 0.026, seed: nr + 11, creased: used ? 1.3 : 0.5, nv: 9 }), -0.15);
      const wool = kit.paint(cover(kit, { from: 0.46, to: 0.84, hang: 0.19, lift: 0.032, seed: nr + 11, creased: 0.7, nv: 16 }), { tone: 0.75, wear: 0.15 }), again = kit.paint(cover(kit, { from: 0.49, to: 0.825, hang: 0.12, lift: 0.052, seed: nr + 11, creased: 0.7, nv: 14 }), { tone: 0.6, wear: 0.15 });
      const plate = kit.place(kit.extrude(Array.from({ length: 24 }, (_, i) => [Math.cos((i / 24) * Math.PI * 2) * 0.085, Math.sin((i / 24) * Math.PI * 2) * 0.062]), { depth: 0.008, bevel: 0.003, segments: 1, rim: 0 }), { at: [0, 0.545, FOOT_Z + 0.012] });
      return kit.group(
        kit.pivot(`gestell-${nr}`, [0, 0, 0], kit.mesh(kit.merge(iron), "stein"), kit.mesh(kit.paint(plate, { tone: 1, dirt: 1 }), "stein", { castShadow: false })),
        kit.pivot(`bettzeug-${nr}`, [0, 0, 0], kit.mesh(kit.merge([mattress, ...sheets, fold, pillow(kit, nr, used)]), "stein"), kit.mesh(kit.merge([wool, again]), "stoff")),
        kit.mesh(kit.paint(capitals(kit, { text: String(nr), at: [0, 0.512], size: 0.068 }, FOOT_Z + 0.022), { tone: -0.4 }), "tafel", { castShadow: false }),
        kit.hotspot(`hotspot-bett-${nr}`, kit.place(kit.bevelBox(HALF * 2 + 0.05, 0.8, BED.l + 0.02, { bevel: 0 }), { at: [0, 0.4, 0] })),
      );
    },
  });
}
