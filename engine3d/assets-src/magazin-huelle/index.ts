// Hülle des Magazins: grob behauene Quader, Steinplatten, Bretterdecke über den Balken (`magazin-balken`). Nur die Rückwand ist hell
// und glatt verputzt: Auf ihr stehen die Schatten. Raumfest, Ursprung = Ecke hinten links, alle Flächen zeigen nach innen.
// Nicht hier: Gitter (`tuer-magazin`), Regale, Schilder und Lampen.
import type { BufferGeometry } from "three";
import { defineAsset } from "../kit/index.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { plankOf, slab } from "../lehrsaal-huelle/slab.ts";
import { portal } from "../pruefungssaal-huelle/stone.ts";
import { sheet } from "../werkstatt-huelle/masonry.ts";
import { plate } from "../werkstatt-huelle/timber.ts";
import { plaster, rim, type Patch } from "../zimmer-huelle/plaster.ts";
import { DOOR, FRONT, LAP, ROOM, SKIN, START, SUNK } from "./measures.ts";

const { w: W, h: H } = ROOM;
type Side = "back" | "left" | "right" | "front";
/** Von der Ansicht einer Wand (x nach rechts, Blick von innen) in den Raum */
const STAND: Record<Side, { at: V3; rotate: V3 }> = {
  back: { at: [0, 0, 0], rotate: [0, 0, 0] }, right: { at: [W, 0, 0], rotate: [0, -90, 0] },
  left: { at: [0, 0, FRONT], rotate: [0, 90, 0] }, front: { at: [W, 0, FRONT], rotate: [0, 180, 0] },
};
const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };
const box = (a: number, b: number, lo: number, hi: number): V2[] => [[a, lo], [b, lo], [b, hi], [a, hi]];
/** In der Ansicht der linken Wand zählt x von der Vorderwand aus */
const GATE = FRONT - DOOR.z;
const hole = (): V2[] => box(GATE - DOOR.half, GATE + DOOR.half, -SUNK * 0.9, DOOR.height);

const COURSE = 0.42, STONE = 0.74;
type Gap = { from: number; to: number; high: number };
/** Ein Stein von `a` bis `b`, neben der Tür nur das, was außerhalb der Lücke liegt */
const besides = (a: number, b: number, y: number, gap?: Gap): V2[] => (gap && y < gap.high && a < gap.to && b > gap.from ? [[a, Math.min(b, gap.from)], [Math.max(a, gap.to), b]] : [[a, b]]);
/** Eine Wand aus Quadern: Jeder steht ein wenig anders vor, unten nass und dunkel. `gap` bleibt frei. */
function ashlar(kit: Kit, length: number, seed: string, gap?: Gap): BufferGeometry[] {
  const random = kit.rng(`quader-${seed}`), out: BufferGeometry[] = [];
  for (let r = 0; r * COURSE < H; r++) for (let x = START - (r % 2) * STONE * 0.5; x < length - START;) {
    const w = STONE * (0.75 + random() * 0.6), y = r * COURSE - SUNK * (r ? 0 : 1), h = COURSE + (r ? 0 : SUNK);
    for (const [a, b] of besides(x, x + w, y, gap)) if (b - a > 0.06) {
      const g = kit.place(slab(kit, b - a - 0.012, h - 0.012, 0.16, { bevel: 0.016, rows: 2 }), { at: [(a + b) / 2, y + h / 2, -0.06 + random() * 0.02], rotate: [(random() - 0.5) * 1.4, (random() - 0.5) * 1.4, 0] });
      out.push(own(kit.paint(kit.paint(g, { tone: -0.2 + random() * 0.7, wear: 0.12 }), { tone: -0.6, dirt: 0.5, where: ([, v]) => Math.max(0, 1 - v / 0.7) * 0.8 })));
    }
    x += w;
  }
  return out;
}
/** Unten bröckelt der Putz, oben bleibt er glatt und ohne Flecken, damit jeder Umriss klar steht */
const PATCHES: Patch[] = [{ at: [3.98, 0.7], r: [0.34, 0.4], seed: "links" }, { at: [8.1, 1.15], r: [0.3, 0.5], seed: "rechts" }, { at: [6.1, 0.35], r: [0.42, 0.26], seed: "mitte" }];
function canvas(kit: Kit): { putz: BufferGeometry[]; stein: BufferGeometry[] } {
  const { face, edges, bricks } = plaster(kit, box(-LAP, W + LAP, -SUNK, H + 0.04), [], PATCHES, 0.24), { noise } = kit;
  kit.paint(face, { tone: 1 });
  kit.paint(face, { tone: 0.55, where: ([x, y]) => noise(x * 0.5, y * 0.6, 2) * 0.5 });
  kit.paint(face, { tone: -0.5, dirt: 0.5, where: ([x, y]) => Math.max(0, 1 - y / 1.3) * (0.4 + 0.9 * noise(x * 1.8, y * 1.2, 5)) });
  return { putz: [face, ...edges].map(own), stein: bricks.map((g) => own(kit.paint(g, { tone: -0.2, dirt: 0.3 }))) };
}
/** Steinplatten in Bahnen quer durch den Raum, der Hauptweg ist blank getreten */
function floor(kit: Kit): BufferGeometry[] {
  const random = kit.rng("platten"), deep = 0.55, out: BufferGeometry[] = [];
  for (let r = 0; r * deep < FRONT + 0.2; r++) for (let x = START - random() * 0.5; x < W - START;) {
    const w = 0.55 + random() * 0.5, cut = Math.max(0, -LAP - x), stone = slab(kit, w - cut - 0.012, deep - 0.012, 0.09, { bevel: 0.01, rows: 2 });
    // Abgeschnitten wird vor dem Drehen, so liegt der sichtbare Teil der Platte, wo er lag.
    const g = kit.place(cut ? kit.place(stone, { at: [cut / 2, 0, 0] }) : stone, { at: [x + w / 2, -0.045 - random() * 0.005, (r + 0.5) * deep], rotate: [-90 + (random() - 0.5) * 0.5, (random() - 0.5) * 0.5, 0] });
    kit.paint(g, { tone: -0.35 + random() * 0.6, wear: 0.05, dirt: 0.15 });
    out.push(own(kit.paint(g, { tone: 0.5, wear: 0.3, where: ([, , z]) => Math.max(0, 1 - Math.abs(z - 5.3) / 1) * 0.7 })));
    x += w;
  }
  return out;
}
function ceiling(kit: Kit): BufferGeometry[] {
  const random = kit.rng("decke"), wide = 0.3, long = FRONT + 0.4, out: BufferGeometry[] = [];
  for (let x = START; x < W - START; x += wide) {
    const from = Math.max(x, -LAP), to = Math.min(x + wide, W + LAP);
    out.push(own(kit.place(plankOf(kit, to - from - 0.006, long, 0.03, { bevel: 0.004, rows: 16, ends: false, tone: -0.4 + random() * 0.6 }), { at: [(from + to) / 2, H + 0.015, long / 2 - 0.2], rotate: [90, 0, 0] })));
  }
  return out;
}
/** Zweite Haut hinter allen Flächen: dicht, und in den Fugen dunkel. In der Türöffnung ist sie offen. */
const skin = (kit: Kit): BufferGeometry[] => [
  kit.place(plate(kit, W + 2 * SKIN, H + 0.6), { at: [W / 2, H / 2, -0.04] }),
  kit.place(sheet(kit, box(-0.5, FRONT + 0.5, -0.3, H + 0.3), [hole().reverse()], 9), { at: [-0.1, 0, FRONT], rotate: [0, 90, 0] }),
  kit.place(plate(kit, FRONT + 1.6, H + 0.6), { at: [W + 0.1, H / 2, FRONT / 2], rotate: [0, -90, 0] }),
  kit.place(plate(kit, W + 2 * SKIN, FRONT + 1.6), { at: [W / 2, -0.07, FRONT / 2], rotate: [-90, 0, 0] }),
  kit.place(plate(kit, W + 2 * SKIN, FRONT + 1.6), { at: [W / 2, H + 0.05, FRONT / 2], rotate: [90, 0, 0] }),
].map((g) => own(kit.paint(g, { tone: -1, dirt: 1 })));

export default defineAsset({
  id: "magazin-huelle",
  budget: { triangles: 70000, size: [13.6, 4.8, 11.3], tolerance: 0.2 },
  build(kit) {
    kit.ambient({ distance: 0.4, growth: 0.04, detail: 0.2, ground: false, wall: false });
    const at = (side: Side) => (g: BufferGeometry) => kit.place(g, STAND[side]), { putz, stein } = canvas(kit);
    const reveal = own(kit.paint(kit.refine(rim(hole(), [0.002, -DOOR.deep]), 0.2), { tone: -0.4, dirt: 0.2 }));
    const front = kit.paint(sheet(kit, box(-LAP, W + LAP, -SUNK, H + 0.04), [], 1.4), { tone: -0.3 });
    // Quader, Putz und Platten werfen keinen Schatten: Dicht ist die Haut dahinter. Die Lampe in Vitas Hand zeichnet ihre Karte in jedem
    // Bild neu, das spart dort 55.000 Dreiecke.
    const lit = { castShadow: false };
    return kit.group(
      kit.mesh(kit.merge(putz), "putz", lit),
      kit.mesh(kit.merge([...ashlar(kit, FRONT, "links", { from: GATE - DOOR.half - 0.2, to: GATE + DOOR.half + 0.2, high: DOOR.height }).map(at("left")), ...ashlar(kit, FRONT, "rechts").map(at("right")), at("left")(reveal), at("front")(own(front)), ...stein]), "stein", lit),
      kit.mesh(kit.merge(floor(kit)), "stein", lit),
      kit.mesh(kit.merge([...ceiling(kit), ...skin(kit)]), "holz-dunkel"),
      kit.pivot("portal", [0, 0, 0], kit.mesh(kit.merge(portal(kit, GATE, DOOR.half, DOOR.height).map(at("left"))), "stein")),
      ...[1.9, 6, 10.1].map((x, i) => kit.marker("emit", `staub-${i + 1}`, [x, 2, 2.6])),
    );
  },
});
