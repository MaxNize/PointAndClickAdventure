// Ein Wandpfeiler: Sockel, Schaft in Lagen, das Zeichen seines Metalls, darüber auf einer Konsole der Ahn unter einem Baldachin.
import type { BufferGeometry } from "three";
import { sign } from "../fenster-rund/signs.ts";
import type { V2, V3 } from "../kit/solid.ts";
import { type Goods, put, stack } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";
import { type Metal, PILLAR, ROOM } from "../korridor-huelle/measures.ts";
import { block } from "../korridor-huelle/stone.ts";
import { ancestor, METAL, TALL } from "./elder.ts";

const { width: W, proud: D, capital: TOP } = PILLAR;
/** Standfläche des Ahnen, Mitte des Zeichens */
export const STAND = 2.42, SIGN = 1.5;

/** Scheibe mit dem Zeichen im Reif, beides aus dem Metall, das es nennt */
export function badge(kit: Kit, metal: Metal, at: V3, size = 0.17): Goods {
  const dish = kit.lathe([[0, 0], [size * 0.78, 0], [size * 0.78, 0.018], [size * 0.7, 0.03], [size * 0.63, 0.016], [0, 0.016]], { segments: 32, bevel: 0.003 });
  const hoop = kit.tube(kit.circle(size * 0.71, 32).map(([x, y]): V3 => [x, y, 0.028]), 0.0052, { radial: 6, closed: true }), glyph = kit.place(sign(kit, metal, size), { at: [0, 0, 0.018] });
  const name = metal === "gold" ? "messing" : METAL[metal];
  return put(kit, { stein: [kit.paint(kit.place(dish, { rotate: [90, 0, 0] }), { tone: -0.75, wear: 0.2 })], [name]: [kit.paint(kit.merge(hoop, glyph), { wear: 0.55, dirt: 0.1 })] }, { at });
}

/** Konsole als Kelch, kantig, Oberkante bei y = 0 */
export function corbel(kit: Kit, w: number, out: number, tone: number): BufferGeometry[] {
  const side: V2[] = [[0, 0], [out, 0], [out, -0.045], [out - 0.035, -0.07], [out * 0.62, -0.13], [out * 0.3, -0.21], [0, -0.25]];
  return [kit.paint(kit.place(kit.extrude(side, { depth: w, bevel: 0.01, segments: 1, rim: 0, center: true }), { rotate: [0, -90, 0] }), { tone, wear: 0.2 })];
}

/** Baldachin: drei Giebel, darüber ein Turm mit Kreuzblume. Unterkante bei y = 0. */
export function canopy(kit: Kit, w: number, out: number): BufferGeometry[] {
  const gable = (width: number): V2[] => [[-width / 2, 0], [-width * 0.36, 0], [-width * 0.24, 0.055], [0, 0.085], [width * 0.24, 0.055], [width * 0.36, 0], [width / 2, 0], [width / 2, 0.075], [0, 0.17], [-width / 2, 0.075]];
  const face = (width: number, at: V3, turn: number) => kit.place(kit.extrude(gable(width), { depth: 0.022, bevel: 0.004, segments: 1, rim: 0 }), { at, rotate: [0, turn, 0] });
  const spire = kit.place(kit.lathe([[w * 0.42, 0.06], [w * 0.36, 0.1], [0.03, 0.25], [0.034, 0.27], [0.012, 0.28], [0.022, 0.3], [0, 0.32]], { segments: 8, bevel: 0 }), { at: [0, 0, out * 0.5], rotate: [0, 22.5, 0] });
  return [face(w, [0, 0, out], 0), face(out, [-w / 2, 0, out / 2], -90), face(out, [w / 2, 0, out / 2], 90), spire, block(kit, [w * 0.94, 0.03, out], [0, 0.075, out / 2], -0.8)].map((g) => kit.paint(g, { tone: -0.05, wear: 0.15 }));
}

/** Rippe der Decke, wächst über dem Kapitell aus der Wand */
const rib = (kit: Kit, x: number): BufferGeometry => kit.paint(kit.tube(Array.from({ length: 9 }, (_, i): V3 => { const a = (i / 8) * (Math.PI / 2); return [x, TOP + 0.14 + Math.sin(a) * (ROOM.height - TOP - 0.2), 0.14 + (1 - Math.cos(a)) * 2.1]; }), 0.055, { radial: 7 }), { tone: -0.3 });

export function wallPillar(kit: Kit, x: number, metal: Metal): Goods {
  const random = kit.rng(`pfeiler-${metal}`), stone: BufferGeometry[] = [];
  stone.push(block(kit, [W + 0.14, 0.24, D + 0.1], [0, 0.12, (D + 0.1) / 2 - 0.02], -0.55, 0.014), block(kit, [W + 0.08, 0.07, D + 0.05], [0, 0.275, (D + 0.05) / 2 - 0.02], -0.35, 0.024));
  for (let y = 0.31, i = 0; y < STAND - 0.26; i++) {
    const h = Math.min(0.3 + random() * 0.12, STAND - 0.25 - y);
    stone.push(block(kit, [W + (random() - 0.5) * 0.008, h - 0.005, D + 0.02], [0, y + h / 2, D / 2 - 0.01 + random() * 0.004], -0.4 + random() * 0.55, 0.016));
    y += h;
  }
  // Hinter dem Ahn tritt der Pfeiler zurück: Die Figur steht in seinem Schatten und zeichnet sich gegen die hellen Fenster ab
  stone.push(block(kit, [W - 0.05, TOP - STAND + 0.26, 0.1], [0, (TOP + STAND - 0.26) / 2, 0.03], -0.55));
  stone.push(...corbel(kit, W + 0.03, D + 0.05, -0.1).map((g) => kit.place(g, { at: [0, STAND, 0] })), ...canopy(kit, W, D).map((g) => kit.place(g, { at: [0, STAND + TALL + 0.07, 0] })));
  stone.push(block(kit, [W + 0.1, 0.08, 0.2], [0, TOP + 0.06, 0.08], 0, 0.02), rib(kit, 0));
  const shade = stone.map((g) => kit.paint(g, { dirt: 0.3, tone: -0.45, where: ([, y]) => Math.max(0, 1 - y / 0.45) }));
  // Wo Schultern vorbeistreifen, ist die Kante blank
  for (const g of shade) kit.paint(g, { wear: 0.8, where: ([px, y, z]) => (z > D * 0.7 && Math.abs(px) > W * 0.36 ? Math.max(0, 1 - Math.abs(y - 1.25) / 0.45) : 0) });
  return put(kit, stack({ stein: shade }, badge(kit, metal, [0, SIGN, D + 0.002]), put(kit, ancestor(kit, metal), { at: [0, STAND, D * 0.52] })), { at: [x, 0, 0] });
}
