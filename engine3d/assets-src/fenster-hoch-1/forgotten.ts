// Was auf der Bank liegen geblieben ist: Bücher, Kerzenstummel, ein Kolben mit einem Zweig. Klein und dunkel vor dem Licht.
import type { V3 } from "../kit/solid.ts";
import type { Goods } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";

export type Thing = { kind: "buecher" | "kerzen" | "zweig" | "kolben"; at: V3; turn?: number };

const books = (kit: Kit): Goods => {
  const sizes: V3[] = [[0.24, 0.042, 0.17], [0.21, 0.03, 0.15], [0.17, 0.036, 0.13]], leather = [], paper = [];
  let y = 0;
  for (const [i, [w, h, d]] of sizes.entries()) {
    const rotate: V3 = [0, [4, -9, 21][i], 0], at: V3 = [0, y + h / 2, 0];
    leather.push(...[-1, 1].map((s) => kit.paint(kit.place(kit.place(kit.bevelBox(w, 0.005, d, { bevel: 0.0015, segments: 1, rim: 0 }), { at: [0, s * (h / 2 - 0.0025), 0] }), { at, rotate }), { tone: [-0.3, 0.3, -0.7][i], wear: 0.5 })), kit.place(kit.place(kit.bevelBox(0.008, h, d, { bevel: 0.002, segments: 1, rim: 0 }), { at: [-w / 2 + 0.004, 0, 0] }), { at, rotate }));
    paper.push(kit.place(kit.bevelBox(w - 0.014, h - 0.01, d - 0.012, { bevel: 0, rim: 0 }), { at, rotate }));
    y += h;
  }
  return { leder: leather, papier: paper };
};
const candles = (kit: Kit): Goods => ({ papier: [[-0.09, 0.07, 0.02], [0, 0.035, -0.01], [0.075, 0.1, 0.012]].map(([x, h, z]) => kit.paint(kit.place(kit.lathe([[0, 0], [0.034, 0], [0.026, 0.006], [0.017, 0.012], [0.016, h - 0.006], [0.012, h], [0, h - 0.004]], { segments: 14, bevel: 0.001 }), { at: [x, 0, z] }), { tone: 0.5, dirt: 0.2 })) });
const flask: readonly (readonly [number, number])[] = [[0, 0], [0.05, 0], [0.064, 0.02], [0.062, 0.05], [0.03, 0.1], [0.014, 0.125], [0.014, 0.17], [0.02, 0.176]];
const vessel = (kit: Kit): Goods => ({ kupfer: [kit.paint(kit.lathe(flask.map(([r, y]) => [r, y]), { segments: 22 }), { dirt: 0.4, wear: 0.4 })] });
/** Ein Zweig im Kolben, vor Wochen gepflückt, die meisten Blätter hängen */
const twig = (kit: Kit): Goods => {
  const random = kit.rng("zweig"), stems: V3[][] = [[[0, 0.1, 0], [0.01, 0.26, 0.01], [0.07, 0.4, 0.02], [0.13, 0.46, 0]], [[0, 0.1, 0], [-0.015, 0.3, 0], [-0.06, 0.43, -0.01]], [[0, 0.1, 0], [0.0, 0.33, 0.02], [0.015, 0.52, 0.03]]];
  const leaves = stems.flatMap((stem) => Array.from({ length: 7 }, (_, i) => {
    const t = 0.35 + (i / 7) * 0.65, k = Math.min(stem.length - 2, Math.floor(t * (stem.length - 1))), f = t * (stem.length - 1) - k, at = stem[k].map((v, q) => v + (stem[k + 1][q] - v) * f) as unknown as V3;
    return kit.place(kit.extrude([[0, 0], [0.013, 0.018], [0.009, 0.045], [0, 0.06], [-0.009, 0.045], [-0.013, 0.018]], { depth: 0.0015, bevel: 0, rim: 0 }), { at, rotate: [(random() - 0.5) * 60, random() * 360, 60 + random() * 90 * (i % 2 ? 1 : -1)] });
  }));
  return { kupfer: vessel(kit).kupfer!, "holz-dunkel": [...stems.map((s) => kit.tube(s, 0.0032, { radial: 5, bend: 0.03 })), ...leaves].map((g) => kit.paint(g, { tone: -0.2 })) };
};
const MAKE: Record<Thing["kind"], (kit: Kit) => Goods> = { buecher: books, kerzen: candles, kolben: vessel, zweig: twig };
export const forgotten = (kit: Kit, { kind }: Pick<Thing, "kind">): Goods => MAKE[kind](kit);
