// Reginas Wäsche: Eine Stange hängt an zwei Seilen von den Deckenbalken, darauf trocknen Laken, Handtuch, Strümpfe und ihr Nachthemd,
// darunter steht der Korb. Sie hängt vor der Vorderwand und ist nur zu sehen, wenn man durch die Zimmertür kommt.
// Gesehen wird sie von −Z. Raumfest: Ursprung auf dem Boden unter der Stange, x wie im Raum.
import type { BufferGeometry } from "three";
import { smooth, smoothOutline } from "../nachttisch/kleinteile.ts";
import { defineAsset } from "../kit/index.ts";
import type { V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { JOISTS } from "../zimmer-huelle/measures.ts";

export const POLE = { from: 0.14, to: 2.62, y: 1.98, r: 0.016 } as const;
/** Seile an den beiden Balken über der Stange */
const ROPES = JOISTS.at.slice(0, 2);

/** Was über der Stange hängt: `front` und `back` so weit (m) nach unten, `folds` Falten, `flare`: unten so viel weiter */
type Piece = { from: number; to: number; front: number; back: number; folds: number; deep: number; flare?: number; seed: number; tone: number; stripe?: boolean; /** Gestrickt und gefärbt statt Leinen */ wool?: boolean; /** Umriss: Anteil der halben Breite je Tiefe unter der Stange (0 bis 1) */ cut?: (v: number) => number };
const PIECES: readonly Piece[] = [
  { from: 0.24, to: 0.95, front: 1.36, back: 1.1, folds: 5, deep: 0.02, flare: 0.05, seed: 1, tone: -0.05 },
  { from: 1.02, to: 1.36, front: 0.66, back: 0.5, folds: 2, deep: 0.012, seed: 4, tone: -0.35, stripe: true },
  { from: 1.45, to: 1.56, front: 0.78, back: 0.1, folds: 1, deep: 0.006, seed: 6, wool: true, tone: 0.2, cut: (v) => 1 - 0.35 * v + 0.25 * Math.max(0, v - 0.86) / 0.14 },
  { from: 1.6, to: 1.71, front: 0.74, back: 0.12, folds: 1, deep: 0.006, seed: 7, wool: true, tone: 0.2, cut: (v) => 1 - 0.35 * v + 0.25 * Math.max(0, v - 0.86) / 0.14 },
  // Nachthemd, über die Stange gelegt: in der Taille schmal, unten weit
  { from: 1.82, to: 2.5, front: 1.24, back: 0.4, folds: 4, deep: 0.024, flare: 0.1, seed: 9, tone: 0.05, cut: (v) => 0.78 - 0.14 * Math.exp(-(((v - 0.22) / 0.12) ** 2)) + 0.3 * v },
];

/** Ein Tuch von der vorderen Kante über die Stange zur hinteren. Die Falten wachsen nach unten, der Saum hängt ungleich. */
function hung(kit: Kit, { from, to, front, back, folds, deep, flare = 0, seed, tone, stripe, cut = () => 1 }: Piece): BufferGeometry {
  const round = Math.PI * (POLE.r + 0.009), whole = front + round + back, middle = (from + to) / 2, half = (to - from) / 2;
  const at = (u: number, v: number): V3 => {
    const s = v * whole, over = (s - front) / round, down = over < 0 ? front - s : over > 1 ? s - front - round : 0, share = down / (over < 0 ? front : back);
    const side = u * 2 - 1, sag = 0.018 * Math.sin(u * 5 + seed) * share, wave = Math.sin(side * Math.PI * folds + seed + Math.sin(u * 7 + seed) * 0.7) * deep * Math.min(1, share * 1.6);
    const x = middle + side * half * cut(share) * (1 + flare * share) + 0.008 * Math.sin(share * 6 + seed) * share, r = POLE.r + 0.009;
    if (over >= 0 && over <= 1) return [x, POLE.y + Math.sin(over * Math.PI) * r, -Math.cos(over * Math.PI) * r];
    return [x, POLE.y - down - sag, (over < 0 ? -1 : 1) * (r + 0.014 * share) + wave];
  };
  const { outer, inner } = kit.cloth({ u: Math.round((to - from) * 90) + 6, v: Math.round(whole * 34), thick: 0.004, skin: () => ({}), at }), sheet = kit.merge(outer, inner);
  kit.paint(sheet, { tone, dirt: 1 });
  // Webstreifen am Handtuch, sonst ein Saum
  kit.paint(sheet, { tone: -0.7, where: ([, y]) => (stripe ? [0.5, 0.55, 0.6] : [0.025]).reduce((k, d) => Math.max(k, 1 - Math.abs(y - (POLE.y - front + (stripe ? front * 1 - d : d))) / 0.009), 0) * 0.7 });
  // Leinen ist feiner gewebt als die Vorgabe des Materials.
  const uv = sheet.getAttribute("uv");
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2.6, uv.getY(i) * 2.6);
  return sheet;
}

/** Hölzerne Klammer, rittlings auf der Stange */
const peg = (kit: Kit, x: number): BufferGeometry => kit.place(kit.bevelBox(0.013, 0.075, 0.05, { bevel: 0.004 }), { at: [x, POLE.y - 0.012, 0], rotate: [0, 0, 6 * Math.sin(x * 40)] });

/** Weidenkorb mit Flechtwerk, darin gefaltetes Leinen */
function basket(kit: Kit, at: V3): { willow: BufferGeometry; linen: BufferGeometry } {
  const rows = 11, stakes = 22, outline = smoothOutline([[0.16, 0], [0.2, 0.12], [0.225, 0.25]], rows);
  const hoop = (r: number, y: number, k: number): BufferGeometry => kit.tube(Array.from({ length: stakes * 2 }, (_, i): V3 => { const a = (i / (stakes * 2)) * Math.PI * 2, d = r + Math.sin(i * (Math.PI / 2) + k * Math.PI) * 0.006; return [Math.cos(a) * d * 1.25, y, Math.sin(a) * d]; }), 0.0115, { closed: true, radial: 6 });
  const rings = outline.map(([r, y], k) => kit.paint(hoop(r, y + 0.012, k), { tone: -0.1 + 0.25 * Math.sin(k * 2.7) }));
  const rim = hoop(0.232, 0.275, 0), handles = [-1, 1].map((s) => kit.tube(smooth([[s * 0.27, 0.26, -0.07], [s * 0.31, 0.34, -0.04], [s * 0.31, 0.34, 0.04], [s * 0.27, 0.26, 0.07]], 12), 0.009, { radial: 7 }));
  const linen = [0, 1, 2].map((i) => kit.paint(kit.place(kit.bevelBox(0.36 - i * 0.04, 0.05, 0.27 - i * 0.02, { bevel: 0.022, segments: 4 }), { at: [0.01 * i, 0.215 + i * 0.05, 0], rotate: [0, i * 9 - 7, i * 2] }), { tone: [-0.3, 0.05, -0.15][i]!, dirt: 1 }));
  const set = (g: BufferGeometry) => kit.place(g, { at, rotate: [0, 24, 0] });
  return { willow: set(kit.merge(...rings, rim, ...handles)), linen: set(kit.merge(...linen)) };
}

export default defineAsset({
  id: "waeschestange",
  budget: { triangles: 68000, size: [2.6, 3, 0.65], tolerance: 0.25 },
  build(kit) {
    kit.ambient({ distance: 0.3, growth: 0.15, ground: true, wall: false });
    const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; }, long = POLE.to - POLE.from;
    const pole = kit.place(kit.lathe([[0, 0], [POLE.r * 0.8, 0], [POLE.r, 0.01], [POLE.r, long - 0.01], [POLE.r * 0.8, long], [0, long]], { segments: 16 }), { at: [POLE.from, POLE.y, 0], rotate: [0, 0, -90] });
    const ropes = ROPES.flatMap((x) => [kit.tube([[x, JOISTS.bottom + 0.02, 0], [x + 0.004, 2.5, 0.003], [x, POLE.y, 0]], 0.006, { radial: 7 }), ...[-0.009, 0, 0.009].map((d) => kit.place(kit.lathe([[POLE.r, 0], [POLE.r + 0.011, 0.004], [POLE.r, 0.009]], { segments: 16 }), { at: [x + d, POLE.y, 0], rotate: [0, 0, -90] }))]);
    const { willow, linen } = basket(kit, [1.62, 0, -0.32]), pegs = [0.3, 0.88, 1.07, 1.31, 1.505, 1.655, 1.98, 2.34].map((x) => peg(kit, x));
    return kit.group(kit.part("waesche",
      kit.mesh(kit.merge(pole, ...pegs), "holz"),
      kit.mesh(kit.merge(...ropes), "samt"),
      kit.mesh(own(willow), "holz"),
      kit.mesh(own(kit.merge(...PIECES.filter((p) => !p.wool).map((p) => hung(kit, p)), linen)), "stein"),
      kit.mesh(own(kit.merge(...PIECES.filter((p) => p.wool).map((p) => hung(kit, p)))), "samt"),
    ));
  },
});
