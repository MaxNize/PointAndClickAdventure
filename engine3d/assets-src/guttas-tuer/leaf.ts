// Guttas Türblatt: als einziges im Gang frisch poliert, mit Beschlägen aus Kupfer. Der Klopfer ist ein Tropfen, der in Ringe fällt.
// Vorn (+Z) liegt der Gang, die Angel sitzt bei +x. Alles steht an der geschlossenen Tür.
import type { BufferGeometry } from "three";
import { LEAF as DOOR, near, own } from "../kit/doorway.ts";
import { bothFaces } from "../kit/doorframe.ts";
import { capitals, handwritten, plate } from "../kit/signs.ts";
import { finish, type V2, type V3 } from "../kit/solid.ts";
import type { Goods } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";
import { panel } from "../kit/joinery.ts";
import { GUTTA } from "../lehrgang-huelle/measures.ts";

/** Unter dem Blatt bleibt ein Spalt: Durch ihn fällt das Licht */
export const LEAF = { x: GUTTA.half - 0.023, low: 0.042, top: GUTTA.height - 0.024, front: DOOR.front, back: DOOR.back, pin: DOOR.pin } as const;
const { x: X, low: LOW, top: TOP, front: FRONT, back: BACK } = LEAF, STILE = 0.105, GRIP: V2 = [-0.392, 1.02], KNOCK: V2 = [0, 1.27], DEEP = 0.015;

/** Poliert: kaum Schrammen, dafür tiefe Maserung und helle Kanten */
function polished(kit: Kit, g: BufferGeometry, tone: number): BufferGeometry {
  kit.paintWear(kit.paint(g, { tone }), { amount: 0.22, dirt: 0.35, radius: 0.012 });
  return own(kit.paint(g, { tone: tone - 0.5, where: ([x, y]) => Math.max(0, kit.noise(x * 11, y * 1.6, 9) - 0.5) * 1.6 + near(y, LOW, 0.12) * 0.4 }));
}
/** Ein Tropfen: unten rund, oben spitz. Mitte des Kreises im Ursprung. */
export const drop = (r: number, tip: number, steps = 18): V2[] => {
  const open = Math.asin(r / tip), arc = Array.from({ length: steps + 1 }, (_, i): V2 => { const a = Math.PI - open + ((Math.PI + 2 * open) * i) / steps; return [r * Math.cos(a), r * Math.sin(a)]; });
  return [...arc, [0, tip]];
};

/** Rücken und Seiten einer Füllung, im Holz verborgen. Ohne sie ist sie hinten offen, und die Verdeckung malt die Hölzer daneben schwarz. */
function tray(w: number, h: number): BufferGeometry {
  const points = [-DEEP - 0.002, 0].flatMap((z) => ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).flatMap(([x, y]) => [(x * w) / 2, (y * h) / 2, z])), index = [0, 2, 1, 0, 3, 2];
  for (let i = 0; i < 4; i++) { const next = (i + 1) % 4; index.push(i, next, next + 4, i, next + 4, i + 4); }
  return finish({ points, index }, { crease: 20 });
}
/** Rahmen, oben ein Feld für Schild und Klopfer, unten zwei hohe Füllungen, auf beiden Seiten */
function wood(kit: Kit): BufferGeometry[] {
  const out: BufferGeometry[] = [], mid = (FRONT + BACK) / 2, bar = (w: number, h: number, x: number, y: number, tone: number, d = FRONT - BACK) => out.push(polished(kit, kit.place(kit.refine(kit.board(w, h, d, { bevel: 0.005, tone: 0 }), 0.2), { at: [x, y, mid] }), tone));
  for (const s of [-1, 1]) bar(STILE, TOP - LOW, s * (X - STILE / 2), (TOP + LOW) / 2, 0.75 + s * 0.05);
  const inner = 2 * (X - STILE) - 0.001, rails = [[LOW, 0.2], [0.93, 0.11], [TOP - 0.115, 0.115]] as const;
  for (const [y, h] of rails) bar(inner, h, 0, y + h / 2, 0.7);
  bar(0.085, 0.93 - LOW - 0.2, 0, (0.93 + LOW + 0.2) / 2, 0.72);
  // Kern hinter den Füllungen: Ohne ihn scheint das Licht durch die Fugen
  bar(2 * X - 0.02, TOP - LOW - 0.02, 0, (TOP + LOW) / 2, 0.1, 0.02);
  const field = (w: number, x: number, y0: number, y1: number, seed: string) => { for (const face of [1, -1]) { const p = panel(kit, w, y1 - y0, { deep: DEEP, grain: "y", step: 0.2, seed: `${seed}${face}` }); for (const g of [p.frame, p.field, tray(w, y1 - y0)]) out.push(polished(kit, kit.place(g, { at: [x, (y0 + y1) / 2, face > 0 ? FRONT - 0.002 : BACK + 0.002], rotate: [0, face > 0 ? 0 : 180, 0] }), 0.95)); } };
  for (const s of [-1, 1]) field((inner - 0.085) / 2, s * (0.0425 + (inner - 0.085) / 4), LOW + 0.2, 0.93, `unten${s}`);
  field(inner, 0, 1.04, TOP - 0.115, "oben");
  return out;
}

/** Klopfer: Ringe wie auf Wasser, darüber hängt der Tropfen an einem Bügel */
function knocker(kit: Kit): BufferGeometry[] {
  const [x, y] = KNOCK, z = FRONT + 0.003, waves: V2[] = [[0, 0.007], [0.012, 0.0075], [0.02, 0.004], [0.028, 0.0035], [0.036, 0.0085], [0.044, 0.004], [0.054, 0.0035], [0.063, 0.0085], [0.071, 0.004], [0.081, 0.0035], [0.09, 0.008], [0.097, 0.003], [0.097, 0], [0, 0]];
  const dish = kit.place(kit.lathe([...waves].reverse(), { segments: 44, bevel: 0 }), { at: [x, y, z], rotate: [90, 0, 0] });
  const bead = kit.lathe([[0, -0.03], [0.014, -0.0265], [0.025, -0.016], [0.029, 0], [0.026, 0.014], [0.018, 0.031], [0.0095, 0.053], [0.0045, 0.078], [0.0035, 0.1], [0, 0.1]], { segments: 22, bevel: 0 });
  const yoke = kit.tube([[-0.014, y + 0.13, z], [-0.014, y + 0.13, z + 0.03], [0.014, y + 0.13, z + 0.03], [0.014, y + 0.13, z]], 0.0045, { radial: 7, bend: 0.006, bendSegments: 2 });
  const back = kit.place(kit.extrude(kit.circle(0.024, 18), { depth: 0.005, bevel: 0.0015, segments: 1, rim: 0 }), { at: [0, y + 0.13, FRONT - 0.001] });
  return [dish, kit.place(bead, { at: [x, y + 0.03, z + 0.036], rotate: [5, 0, 0] }), yoke, back].map((g) => kit.paint(g, { wear: 0.5 }));
}

/** Bänder, die in Tropfen auslaufen, Trittblech und Klinke */
function copper(kit: Kit): BufferGeometry[] {
  const out: BufferGeometry[] = [], flat = (outline: V2[], at: V3, turn = 0) => kit.place(kit.refine(kit.extrude(outline, { depth: 0.005, bevel: 0.0016, segments: 1, rim: 0 }), 0.09), { at, rotate: [0, 0, turn] });
  for (const y of [0.3, 1.87]) {
    const strap: V2[] = [[X, -0.024], [X, 0.024], [0.2, 0.012], [0.2, -0.012]];
    out.push(flat(strap, [0, y, FRONT]), flat(drop(0.032, 0.085), [0.135, y, FRONT], -90), flat(drop(0.017, 0.045), [0.045, y, FRONT], -90));
    out.push(kit.rivets([[0.41, y, FRONT + 0.005], [0.32, y, FRONT + 0.005], [0.24, y, FRONT + 0.005]], { radius: 0.0075, segments: 9 }));
    out.push(kit.place(kit.lathe([[0, 0], [0.0125, 0], [0.0135, 0.004], [0.0135, 0.116], [0.0125, 0.12], [0.006, 0.12], [0, 0.133]], { segments: 12, bevel: 0 }), { at: [GUTTA.half, y - 0.06, LEAF.pin] }));
  }
  out.push(...bothFaces(kit, (dir) => {
    const x = dir(GRIP[0]), y = GRIP[1], inward = (d: number) => dir(GRIP[0] + d);
    return [
      kit.place(kit.refine(kit.extrude(kit.rect(2 * X - 0.05, 0.13, 0.012), { depth: 0.003, bevel: 0.001, segments: 1, rim: 0 }), 0.12), { at: [0, LOW + 0.095, 0] }),
      kit.place(kit.extrude(drop(0.036, 0.15), { depth: 0.005, bevel: 0.0016, segments: 1, rim: 0 }), { at: [x, y, 0] }),
      kit.tube([[x, y + 0.012, 0.004], [x, y + 0.012, 0.05], [inward(0.06), y + 0.014, 0.057], [inward(0.115), y + 0.002, 0.052]], 0.0095, { radial: 10, bend: 0.02, bendSegments: 3 }),
      kit.place(kit.lathe([[0, -0.016], [0.012, -0.011], [0.0165, 0], [0.012, 0.013], [0.004, 0.034], [0, 0.038]], { segments: 14, bevel: 0 }), { at: [inward(0.128), y - 0.003, 0.051], rotate: [0, 0, dir(1) > 0 ? 75 : -75] }),
    ];
  }));
  return out.map((g) => kit.paint(g, { wear: 0.35 }));
}

/** Das Schild, wie Vita es vorliest */
export const SIGN = { name: "COGNITIO GUTTA", lines: ["Sprechstunde: Klopfen.", "Dann noch einmal", "überlegen."] } as const;
function sign(kit: Kit): { card: BufferGeometry; name: BufferGeometry; ink: BufferGeometry; trim: BufferGeometry[] } {
  const w = 0.46, h = 0.27, y = 1.68, z = FRONT + 0.001, put = (g: BufferGeometry, dz = 0) => kit.place(g, { at: [0, y, z + dz] }), { board, screws } = plate(kit, w, h, 0.006, 0.012);
  const edge = kit.tube(kit.rect(w - 0.012, h - 0.012, 0.012, 3).map(([u, v]): V3 => [u, v, 0.006]), 0.0036, { closed: true, radial: 6 });
  return {
    card: own(kit.paint(put(board), { tone: 1, dirt: 0.05 })), name: put(capitals(kit, { text: SIGN.name, at: [0, 0.066], size: 0.033 }, 0.006)),
    ink: put(kit.merge(SIGN.lines.map((text, i) => handwritten(kit, { text, at: [0, 0.018 - i * 0.05], size: 0.018 }, 0.0065, 0.0019)))), trim: [put(edge), put(screws)],
  };
}

/** `wood` und was darauf sitzt getrennt: So malt der Beschlag das Holz nicht schwarz */
export function leaf(kit: Kit): { wood: Goods; metal: Goods; text: Goods } {
  const { card, name, ink, trim } = sign(kit);
  return { wood: { dielen: wood(kit) }, metal: { kupfer: [...copper(kit), ...knocker(kit)], papier: [card] }, text: { tafel: [name, ink], kupfer: trim } };
}
