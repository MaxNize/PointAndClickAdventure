// Hülle des Verstecks: niedriger, rußiger Ziegelkeller. Die Tonne liegt quer zur Kamera, ihre Bogenseiten sind links und rechts. Die Rückwand
// ist bis zum Kämpfer gerade und trägt nur in der Mitte noch Kalk: Davor stehen die Umrisse. Raumfest, Ursprung = Ecke hinten links.
import type { BufferGeometry } from "three";
import { defineAsset } from "../kit/index.ts";
import { KALK, limewash } from "../kit/kalk.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { archRing, ceilingAt, vault, type Vault } from "../kit/vault.ts";
import { masonry, sheet } from "../werkstatt-huelle/masonry.ts";
import { rim } from "../zimmer-huelle/plaster.ts";

/** Breite und Tiefe des Raums. Boden, Seiten und Tonne laufen über den Grundriss (6 m tief) hinaus bis kurz vor die Kamera. */
const W = 8, FRONT = 9;
/** Das Gewölbe in seinen eigenen Achsen: Seine Breite ist die Tiefe des Raums, siehe `TURN`. Der Kämpfer liegt über Zetteln und Leine. */
export const VAULT: Vault = { w: FRONT, d: W, spring: 2.2, rise: 0.8 };
/** Unterkante des Gewölbes über der Stelle z, entlang x ist sie überall gleich hoch */
export const roofAt = (z: number): number => ceilingAt(VAULT, z, 0);
/** Hier trägt die Rückwand noch Kalk: x von, bis */
export const LIME = [4.1, 7] as const;
/** So weit stehen die Ziegel hinter dem Kalk, und so weit reichen die Wände hinter das Gewölbe */
const BACK = 0.012, LAP = 0.12;
/** Gurtbogen und ihre Konsolen, Mitte entlang x */
const RIBS = [1.32, 4.72] as const;
const SOOT: V2 = [2.5, 2.3];
/** Ruß und Druckerschwärze. `ziegel` wird vor allem durch Schmutz dunkel, kaum durch die Tönung. */
const BLACK = { tone: -1, dirt: 1 } as const;

type Side = "back" | "left" | "right" | "front";
/** Von der Ansicht einer Wand (x nach rechts, Blick von innen) in den Raum */
const STAND: Record<Side, { at: V3; rotate: V3 }> = { back: { at: [0, 0, 0], rotate: [0, 0, 0] }, right: { at: [W, 0, 0], rotate: [0, -90, 0] }, left: { at: [0, 0, FRONT], rotate: [0, 90, 0] }, front: { at: [W, 0, FRONT], rotate: [0, 180, 0] } };
/** Aus den Achsen des Gewölbes in den Raum */
const TURN = STAND.right;
const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };
const wall = (g: BufferGeometry): BufferGeometry => { g.userData.uv = "wall"; return own(g); };
const near = (d: number, r: number): number => Math.max(0, 1 - Math.abs(d) / r);
const kept = (kit: Kit, g: BufferGeometry, to: { at: V3; rotate: V3 }): BufferGeometry => Object.assign(kit.place(g, to), { userData: { ...g.userData } });

/** Umriss einer Wand gegen den Uhrzeigersinn, oben gerade oder als Bogen */
const outlineOf = (length: number, arched: boolean): V2[] => [[-0.03, -0.06], [length + 0.03, -0.06], ...(arched ? Array.from({ length: 41 }, (_, i): V2 => { const x = length * (1 - i / 40); return [x, roofAt(x) + LAP]; }) : [[length + 0.03, VAULT.spring + LAP], [-0.03, VAULT.spring + LAP]] as V2[])];
/** Feuchte unten, Ruß unterm Gewölbe und in den Ecken, dazwischen Reste alter Tünche */
function weather(kit: Kit, g: BufferGeometry, length: number, seed: number): BufferGeometry {
  kit.paint(g, { ...KALK.floor, tone: -0.3, where: ([x, y]) => 0.4 + kit.noise(x * 0.9 + seed, y * 1.1, 3) * 0.8 });
  kit.paint(g, { tone: 0.35, dirt: 0, where: ([x, y]) => Math.max(0, kit.noise(x * 0.8 + seed, y * 1.2, 8) - 0.52) * 3 });
  kit.paint(g, { ...KALK.damp, where: ([x, y]) => 1.2 * near(y, KALK.damp.high * (0.7 + kit.noise(x * 1.6 + seed, 2, 3))) });
  return own(kit.paint(g, { ...BLACK, where: ([x, y]) => Math.min(1, Math.max(near(x, 0.7), near(length - x, 0.7), Math.min(1, (y - 1.5) / 1.1))) * 0.85 }));
}
/** Lose, vorstehende und fehlende Steine je Wand */
const WORN: Record<Side, { missing: [number, number, number][]; restless: [number, number, number][] }> = {
  back: { missing: [[2.35, 1.72, 0.4], [7.45, 1.2, 0]], restless: [[0.9, 1.9, 0.8], [3.2, 1.9, 0.7], [7.5, 1.5, 0.7]] },
  left: { missing: [[2.9, 1.35, 0], [7.3, 1.9, 0.5]], restless: [[3.4, 1.4, 1.1], [7, 1.6, 1]] },
  right: { missing: [[4.6, 0.9, 0.5]], restless: [[3.6, 1.2, 1], [1.2, 1.7, 0.8]] },
  front: { missing: [], restless: [] },
};
function side(kit: Kit, name: Side, seed: number): BufferGeometry[] {
  const arched = name === "left" || name === "right", length = arched ? FRONT : W;
  const { holes, bricks, pockets } = masonry(kit, { size: [length, VAULT.spring], seed: `versteck-${name}`, calm: (x) => name === "front" || (name === "back" && x > LIME[0] - 0.2 && x < LIME[1] + 0.2), ...WORN[name] });
  return [sheet(kit, outlineOf(length, arched), holes, name === "front" ? 1.2 : 0.34), ...bricks, ...pockets].map((g) => { const { userData } = g, back = Object.assign(kit.place(g, { at: [0, 0, -BACK] }), { userData }); return kept(kit, wall(weather(kit, back, length, seed * 5.3)), STAND[name]); });
}

/** Stehen gebliebener Kalk auf der Rückwand: der große Grund hinter Figuren und Zetteln, dazu Reste an den Haken der Leine */
const LEFT_OVER: readonly { box: [number, number, number, number]; seed: string }[] = [{ box: [LIME[0], LIME[1], 0.42, VAULT.spring + 0.05], seed: "grund" }, { box: [0.72, 1.3, 1.28, 1.95], seed: "haken" }, { box: [2.02, 2.5, 0.7, 1.2], seed: "rest" }];
/** Rechteck mit ausgefranstem Rand, gegen den Uhrzeigersinn. Oben endet es gerade am Kämpfer. */
function frayed(kit: Kit, { box: [x0, x1, y0, y1], seed }: (typeof LEFT_OVER)[number]): V2[] {
  const random = kit.rng(`kalk-${seed}`), shift = random() * 9, corners: V2[] = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], mx = (x0 + x1) / 2, my = (y0 + y1) / 2, deep = Math.min(0.5, (x1 - x0) * 0.4);
  return corners.flatMap((a, i) => {
    const b = corners[(i + 1) % 4]!, n = Math.max(6, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.045));
    return Array.from({ length: n }, (_, k): V2 => {
      const x = a[0] + ((b[0] - a[0]) * k) / n, y = a[1] + ((b[1] - a[1]) * k) / n, far = Math.hypot(x - mx, y - my);
      const off = ((kit.noise(x * 2.6 + shift, y * 2.6, 4) - 0.6) * deep + (kit.noise(x * 9, y * 9 + shift, 2) - 0.5) * 0.1 + (random() - 0.5) * 0.02) / far;
      return [x + (x - mx) * off, y > VAULT.spring ? y : Math.min(VAULT.spring, y + (y - my) * off)];
    });
  });
}
function lime(kit: Kit): { faces: BufferGeometry[]; edges: BufferGeometry[] } {
  const outlines = LEFT_OVER.map((spot) => frayed(kit, spot));
  const faces = outlines.map((o) => {
    const g = limewash(kit, sheet(kit, o, [], 0.26), { size: [W, VAULT.spring + 0.5], seed: 7.3 });
    return wall(kit.paint(g, { tone: -0.35, dirt: 0.35, where: ([x, y]) => Math.max(0, kit.noise(x * 1.1, y * 1.4, 9) - 0.5) * 1.6 + near(y - VAULT.spring, 0.5) * 0.7 }));
  });
  return { faces, edges: outlines.map((o) => wall(kit.paint(rim([...o].reverse(), [0, -BACK - 0.002]), { tone: 0.3, wear: 0.9 }))) };
}

/** Wo gegangen wird: von der Tür nach rechts zur Laterne und hinauf zu den Zetteln */
const trodden = (x: number, z: number): number => Math.max(near(z - 3.6, 1) * near(x - 4, 3.8), near(x - 5, 0.9) * near(z - 2, 1.6));
/** Bodenziegel. Um die Presse ist die Druckerschwärze eingetreten, an den Wänden steht Feuchte. */
function floor(kit: Kit): BufferGeometry[] {
  const { holes, bricks, pockets } = masonry(kit, { size: [W, FRONT], seed: "versteck-boden", calm: (_, y) => y < 2.8, missing: [[5.9, FRONT - 2.2, 0], [2.2, FRONT - 4.9, 0.5], [6.6, FRONT - 4.7, 0]], restless: [[1.4, FRONT - 3.2, 0.8], [5.4, FRONT - 1.6, 0.9], [4.6, FRONT - 4.6, 1], [6.9, FRONT - 3.4, 0.7]] });
  return [sheet(kit, [[-0.05, -0.05], [W + 0.05, -0.05], [W + 0.05, FRONT + 0.05], [-0.05, FRONT + 0.05]], holes, 0.34), ...bricks, ...pockets].map((g) => {
    const f = kept(kit, g, { at: [0, 0, FRONT], rotate: [-90, 0, 0] });
    kit.paint(f, { ...KALK.floor, where: ([x, , z]) => 0.6 + kit.noise(x * 1.1, 2, z * 1.3) * 0.7 });
    kit.paint(f, { tone: 0.2, wear: 0.35, where: ([x, , z]) => trodden(x, z) * 0.7 });
    return wall(kit.paint(f, { ...BLACK, where: ([x, , z]) => Math.min(1, Math.max(near(x, 0.5), near(W - x, 0.5), near(z, 0.4), near(Math.hypot((x - 3.3) * 0.7, z - 1.9), 1.5) * 1.5 * (0.5 + kit.noise(x * 2.4, 6, z * 2.4)))) }));
  });
}
/** Konsole aus zwei Steinen, auf der ein Gurtbogen an der Rückwand ansetzt */
const corbel = (kit: Kit, x: number): BufferGeometry[] => [[0.24, 0.12, 0.3, VAULT.spring - 0.06], [0.15, 0.13, 0.26, VAULT.spring - 0.185]].map(([out, high, wide, y]) => own(kit.paint(kit.place(kit.bevelBox(wide!, high! - 0.006, out! * 2, { bevel: 0.014, segments: 1, rim: 0 }), { at: [x, y!, 0] }), { tone: -0.55, dirt: 0.12, wear: 0.1 })));
/** Tonne aus blanken Ziegeln, am Scheitel und über der Laterne schwarz vom Ruß */
function barrel(kit: Kit): BufferGeometry {
  const g = vault(VAULT, { across: 44, along: 26, lap: 0.02 }), moved = kit.deform(g, (p) => { p.y -= 0.018 * kit.noise(p.x * 1.4, 1, p.z * 1.5) * Math.min(1, Math.max(0, (p.y - VAULT.spring) / 0.3)); }, { crease: 34 });
  const top = kept(kit, Object.assign(moved, { userData: { ...g.userData } }), TURN);
  kit.paint(top, { ...KALK.floor, tone: -0.4, where: ([x, , z]) => 0.5 + kit.noise(x * 0.9, 3, z * 0.9) * 0.6 });
  kit.paint(top, { tone: 0.4, dirt: 0.1, where: ([x, , z]) => Math.max(0, kit.noise(x * 0.7 + 3, 5, z * 0.9) - 0.55) * 2.6 });
  return own(kit.paint(top, { ...BLACK, where: ([x, , z]) => Math.min(1, Math.max(0.35 + near(z - FRONT / 2, 2.5) * 0.65, near(Math.hypot(W - x - 0.4, z - SOOT[0]), SOOT[1]) * 1.2)) }));
}

export default defineAsset({
  id: "druckerei-huelle",
  budget: { triangles: 60000, size: [8.12, 3.18, 9.29], tolerance: 0.1 },
  build(kit) {
    kit.ambient({ distance: 0.4, growth: 0.04, detail: 0.2, ground: false, wall: false });
    const sides = (["back", "left", "right", "front"] as const).flatMap((name, i) => side(kit, name, i + 1)), { faces, edges } = lime(kit);
    const rings = RIBS.flatMap((x, i) => archRing(kit, VAULT, W - x, { deep: 0.25, high: 0.18, seed: `gurt-${i}` })).map((g) => own(kit.paint(kit.place(g, TURN), { tone: -0.55, dirt: 0.8 })));
    return kit.group(
      kit.mesh(wall(kit.merge([...sides, ...floor(kit), barrel(kit)])), "ziegel", { castShadow: false }),
      kit.mesh(wall(kit.merge([...faces, ...edges])), "putz", { castShadow: false }),
      kit.mesh(kit.merge(rings), "ziegel"),
      kit.mesh(kit.merge(RIBS.flatMap((x) => corbel(kit, x))), "stein"),
    );
  },
});
