// Baut aus dem Lageplan die Häuser: je Haus ein geschlossener Körper, dazu die Scheiben, hinter denen Licht brennt.
import type { BufferGeometry } from "three";
import type { V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { chimney, dormer, hipped, saddle, type Size, stepped, towered } from "./forms.ts";
import { LANDMARKS } from "./landmarks.ts";
import { FOOT, type Lot, lots, quarterOf, QUARTERS, SITES, slope, TOWN } from "./plan.ts";
import { niche, type Opening, pane, rowsOf } from "./windows.ts";

export type House = { quarter: number; x: number; body: BufferGeometry; panes: BufferGeometry[] };
type Look = { /** Reihe, 0 vorn */ row: number; roof: number; wall: number };
type Built = { solids: BufferGeometry[]; holes?: BufferGeometry[]; openings: Opening[] };

/** Hinten steht mehr Dunst in der Luft: Jede Reihe ist eine Spur heller. Dächer sind dunkler als Wände, Nischen am dunkelsten. */
function painted(kit: Kit, body: BufferGeometry, { row, roof, wall }: Look, openings: readonly Opening[]): BufferGeometry {
  const haze = row * 0.13, inside = (p: V3) => openings.some(({ x, y, z, w, h, turn = 0 }) => !turn && Math.abs(p[0] - x) < w / 2 + 0.002 && Math.abs(p[1] - y) < h / 2 + 0.002 && p[2] < z - 0.03 && p[2] > z - 0.06);
  const all = kit.paint(body, { tone: -1 + haze + wall, dirt: 0.34 - haze }), tiles = kit.paint(all, { tone: -1 + haze * 0.7 + roof, dirt: 0.7 - haze, where: (_, n) => (n[1] > 0.25 ? 1 : 0) });
  return kit.paint(tiles, { dirt: 1, where: (p) => (inside(p) ? 1 : 0) });
}
function build(kit: Kit, { solids, holes = [], openings }: Built, look: Look, at: V3, turn: number, lit: readonly Opening[]): Omit<House, "quarter" | "x"> {
  const cuts = [...holes, ...openings.map((o) => niche(kit, o))], whole = kit.csg.union(solids), body = cuts.length ? kit.csg.cut(whole, cuts) : whole;
  const set = (g: BufferGeometry) => kit.place(g, { at, rotate: [0, turn, 0] });
  return { body: set(kit.uv(painted(kit, body, look, openings), "wall")), panes: lit.map((o) => set(pane(kit, o))) };
}

type Shape = { solids: BufferGeometry[]; /** Breite der Fassade und wo sie steht */ wide: number; front: number };
/** Welche Form ein Haus hat: First nach hinten, First quer, Walm, Treppengiebel. Schmale Plätze tragen manchmal ein Turmhaus. */
function shape(kit: Kit, size: Size, roll: () => number): Shape {
  const kind = roll(), { w, d, eave, rise } = size, slim = Math.min(w, d) * 0.72;
  // Das Turmhaus ist schmaler als sein Bauplatz, Schornstein und Gaube fielen daneben.
  if (kind > 0.93 && w < 1) return { solids: towered(kit, slim, eave + 0.3, rise * 1.9), wide: slim, front: slim / 2 };
  const whole = kind < 0.36 ? saddle(kit, { ...size, rise: rise * 1.25 }, false) : kind < 0.68 ? saddle(kit, size, true) : kind < 0.82 ? hipped(kit, size) : stepped(kit, { ...size, rise: rise * 1.3 });
  return { solids: [...whole, ...extras(kit, size, roll)], wide: w, front: d / 2 };
}
function extras(kit: Kit, { d, w, eave, rise }: Size, roll: () => number): BufferGeometry[] {
  const out = roll() < 0.75 ? chimney(kit, (roll() - 0.5) * w * 0.5, -d * (0.05 + 0.15 * roll()), eave - 0.1, eave + rise * (0.95 + 0.4 * roll()) + 0.06) : [];
  return roll() < 0.3 ? [...out, dormer(kit, (roll() - 0.5) * w * 0.4, eave + 0.14, d * 0.4)] : out;
}
function house(kit: Kit, lot: Lot, index: number): House {
  const roll = kit.rng(`haus-${index}`), { solids, wide, front } = shape(kit, lot, roll), openings = lot.row < 4 ? rowsOf(roll, wide, front, lot.eave - 0.03) : [], lit = openings.filter(() => roll() < 0.2);
  const look: Look = { row: lot.row, wall: 0.28 * roll(), roof: 0.2 * roll() };
  return { quarter: quarterOf(lot.x), x: lot.x, ...build(kit, { solids, openings }, look, [lot.x, 0, lot.z], lot.turn, lit) };
}
export function houses(kit: Kit): House[] {
  const plan = lots(kit.rng("lageplan")), big = (Object.keys(LANDMARKS) as (keyof typeof LANDMARKS)[]).map((name): House => {
    const [x, z] = SITES[name], roll = kit.rng(name), parts = LANDMARKS[name](kit), lit = parts.openings.filter(() => roll() < 0.45);
    return { quarter: quarterOf(x), x, ...build(kit, parts, { row: 0.5, wall: 0.06, roof: 0 }, [x, 0, z], 0, lit) };
  });
  const hills = QUARTERS.map((_, i): House => {
    const top = slope(i), [a] = top[0]!, [b] = top[top.length - 1]!, solid = kit.extrude([[a, FOOT], [b, FOOT], ...top.reverse()], { depth: 0.6, bevel: 0, rim: 0 });
    return { quarter: i, x: (a + b) / 2, ...build(kit, { solids: [solid], openings: [] }, { row: 4, wall: 0, roof: 0 }, [0, 0, TOWN.far], 0, []) };
  });
  return [...plan.map((lot, i) => house(kit, lot, i)), ...big, ...hills];
}
