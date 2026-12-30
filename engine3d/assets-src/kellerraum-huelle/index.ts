// Hülle des Labors: gekalkte Ziegeltonne mit einem Gurtbogen, Ziegelboden mit Rinne, alles unten nass. Die Tonne läuft in die Tiefe, so ist die
// Rückwand in der Mitte 3,4 m hoch, und dort bleibt sie glatt und frei. Raumfest, Ursprung = Ecke hinten links. Alle Flächen zeigen nach innen.
import type { BufferGeometry } from "three";
import { defineAsset } from "../kit/index.ts";
import { cladding, flakes, KALK, limewash } from "../kit/kalk.ts";
import type { V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { archRing, ceilingAt, pier, vault, type Vault } from "../kit/vault.ts";
import { masonry, sheet } from "../werkstatt-huelle/masonry.ts";
import { uneven } from "../zimmer-huelle/plaster.ts";

/** Boden, Wände und Tonne laufen über den Grundriss (6 m tief) hinaus bis kurz vor die Standardkamera. */
export const VAULT: Vault = { w: 8, d: 9, spring: 2.2, rise: 1.2 };
/** Dieses Stück der Rückwand bleibt glatt, hell und leer: x von, bis, y von, bis */
export const CLEAR = [3, 6, 1.05, 2.85] as const;
/** So weit reichen die Stirnwände hinter das Gewölbe, sonst klafft neben dem Kämpfer ein Spalt */
export const LAP = 0.12;
const RIB = 2.9;
const { w: W, d: FRONT, spring: SPRING } = VAULT;

type Side = "back" | "left" | "right" | "front";
/** Von der Ansicht einer Wand (x nach rechts, Blick von innen) in den Raum */
const STAND: Record<Side, { at: V3; rotate: V3 }> = { back: { at: [0, 0, 0], rotate: [0, 0, 0] }, right: { at: [W, 0, 0], rotate: [0, -90, 0] }, left: { at: [0, 0, FRONT], rotate: [0, 90, 0] }, front: { at: [W, 0, FRONT], rotate: [0, 180, 0] } };
const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };
const wall = (g: BufferGeometry): BufferGeometry => { g.userData.uv = "wall"; return own(g); };
const near = (d: number, r: number): number => Math.max(0, 1 - Math.abs(d) / r);
/** 1 in der freien Fläche, läuft auf 0,5 m aus */
const fresh = (x: number, y: number): number => Math.max(0, 1 - Math.hypot(Math.max(0, CLEAR[0] - x, x - CLEAR[1]), Math.max(0, CLEAR[2] - y, y - CLEAR[3])) / 0.5);

/** Verputz je Wand. Abgeplatzt ist sie nur, wo man es sieht: nicht hinter Regal, Tür und Zylinder und nie in der freien Fläche. */
const FLAKED: Record<Side, readonly number[]> = { back: [0.62, 7.45], left: [2.5, 5.5], right: [2.25, 4.25, 5.75], front: [] };
function side(kit: Kit, name: Side, at: number): { plain: BufferGeometry[]; bricks: BufferGeometry[] } {
  const tall = name === "back" || name === "front", length = tall ? W : FRONT, put = (g: BufferGeometry) => Object.assign(kit.place(g, STAND[name]), { userData: { ...g.userData } });
  const made = cladding(kit, { w: length, spring: SPRING, ...(tall && { top: (x: number) => ceilingAt(VAULT, x, 0) + LAP }), flaked: flakes(kit, `labor-${name}`, FLAKED[name]) });
  const face = made.face.map((g) => {
    const wavy = uneven(kit, g, [length, SPRING + 0.4], at * 3.7 + 2), p = wavy.attributes.position;
    // Die freie Fläche ist nicht nur frisch gestrichen, sondern auch eben
    if (name === "back") for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) * (1 - fresh(p.getX(i), p.getY(i))));
    return wall(limewash(kit, wavy, { size: [length, tall ? 3.4 : SPRING], seed: at * 5.7 + 3, ...(name === "back" && { fresh }) }));
  });
  return { plain: [...face, ...made.edges.map(wall)].map(put), bricks: made.bricks.map((g) => put(wall(kit.paint(g, KALK.brick)))) };
}

/** Wo gegangen wird: von der Tür zum Becken und weiter zum Pult */
const trodden = (x: number, z: number): number => Math.max(near(z - 3.4, 0.9) * near(x - 4, 3.6), near(x - 1.6, 1.2) * near(z - 4.1, 0.9));
/** Bodenziegel hochkant. Um das Becken und an den Wänden steht das Wasser, dort sind sie dunkel und lose. */
function floor(kit: Kit): BufferGeometry[] {
  const { holes, bricks, pockets } = masonry(kit, { size: [W, FRONT], seed: "labor", calm: (_, y) => y < 2.8, missing: [[1.9, FRONT - 3.1, 0], [6.1, FRONT - 3.5, 0.5], [3.1, FRONT - 5.2, 0]], restless: [[2.5, FRONT - 1.7, 0.9], [5.6, FRONT - 3.1, 0.7], [4, FRONT - 3, 1], [1.4, FRONT - 4.8, 0.7]] });
  const lay = (g: BufferGeometry) => Object.assign(kit.place(g, { at: [0, 0, FRONT], rotate: [-90, 0, 0] }), { userData: { ...g.userData } });
  return [sheet(kit, [[-0.05, -0.05], [W + 0.05, -0.05], [W + 0.05, FRONT + 0.05], [-0.05, FRONT + 0.05]], holes, 0.26), ...bricks, ...pockets].map((g) => {
    const f = lay(g);
    kit.paint(f, { ...KALK.floor, where: ([x, , z]) => 0.5 + kit.noise(x * 1.1, 2, z * 1.3) * 0.7 });
    kit.paint(f, { tone: -0.95, dirt: 0.55, where: ([x, , z]) => Math.min(1, Math.max(near(x, 0.5), near(W - x, 0.5), near(z, 0.45), near(Math.hypot((x - 4) * 0.75, z - 1.9), 1.7), Math.max(0, kit.noise(x * 0.7 + 4, 5, z * 0.8) - 0.55) * 2.6)) });
    return own(kit.paint(f, { tone: 0.25, wear: 0.35, where: ([x, , z]) => trodden(x, z) * 0.7 }));
  });
}
/** Flache Steinrinne vom Becken zur Rückwand */
const gutter = (kit: Kit): BufferGeometry => own(kit.paint(kit.place(kit.extrude([[-0.15, -0.05], [0.15, -0.05], [0.15, 0.012], [0.1, 0.012], [0.05, -0.012], [-0.05, -0.012], [-0.1, 0.012], [-0.15, 0.012]], { depth: 1.56, bevel: 0, rim: 0 }), { at: [3.45, 0, 0] }), { tone: -0.7, dirt: 0.5 }));

export default defineAsset({
  id: "kellerraum-huelle",
  budget: { triangles: 40000, size: [8.5, 3.5, 9.1], tolerance: 0.1 },
  build(kit) {
    kit.ambient({ distance: 0.4, growth: 0.04, detail: 0.2, ground: false, wall: false });
    const sides = (["back", "left", "right", "front"] as const).map((name, i) => side(kit, name, i)), top = own(uneven3(kit, vault(VAULT, { across: 48, along: 30, lap: 0.02 })));
    kit.paint(top, { tone: KALK.vault });
    kit.paint(top, { ...KALK.soot, where: ([x, , z]) => Math.max(0, kit.noise(x * 0.6, 3, z * 0.8) - 0.5) * 2.2 });
    return kit.group(
      kit.mesh(wall(kit.merge([...sides.flatMap((s) => s.plain), wall(top)])), "putz", { castShadow: false }),
      kit.mesh(wall(kit.merge([...sides.flatMap((s) => s.bricks), ...floor(kit).map(wall)])), "ziegel", { castShadow: false }),
      kit.mesh(kit.merge(gutter(kit), ...pier(kit, VAULT, "left", RIB), ...pier(kit, VAULT, "right", RIB)), "stein"),
      kit.mesh(kit.merge(archRing(kit, VAULT, RIB)), "ziegel"),
    );
  },
});
/** Beulen im Gewölbe: Unter dem Kalk liegen von Hand gesetzte Ziegel */
function uneven3(kit: Kit, g: BufferGeometry): BufferGeometry {
  const moved = kit.deform(g, (p) => { p.y -= 0.014 * kit.noise(p.x * 1.4, 1, p.z * 1.5) * Math.min(1, Math.max(0, (p.y - SPRING) / 0.3)); }, { crease: 34 });
  return Object.assign(moved, { userData: { ...g.userData } });
}
