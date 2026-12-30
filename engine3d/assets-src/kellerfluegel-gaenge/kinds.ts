// Die drei Arten von Gängen. Man erkennt sie am Umriss: `level` wird nach hinten in gleichen Bögen kleiner, bei `down` sinken die Bögen mit
// den Stufen, bei `bend` steht nach 1,2 m eine Mauer, und der Gang läuft daneben um die Ecke.
import type { BufferGeometry } from "three";
import type { V2, V3 } from "../kit/solid.ts";
import type { Goods } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";
import { ARCH, archOver, GROOVE, WIDER } from "../kellerfluegel-huelle/measures.ts";
import { groove } from "../kellerfluegel-huelle/walls.ts";
import { BRICK, brick, brickAt, brickLeft, sheet } from "../werkstatt-huelle/masonry.ts";
import { plate } from "../werkstatt-huelle/timber.ts";
import { edge, floor, GANG, gather, gurt, landing, LANDING, own } from "./parts.ts";

/** Seite, zu der ein Gang abknickt. Das Geländer hängt gegenüber. */
export type Turn = 1 | -1;
export type Kind = (kit: Kit, seed: string, turn: Turn) => Goods;

export const level: Kind = (kit, seed) => gather(
  { stein: [...landing(kit), ...floor(kit, `${seed}-boden`, [LANDING, GANG.to])] },
  ...[-0.66, -1.3, -1.94].map((z, i) => gurt(kit, { z, seed: `${seed}-${i}` })),
);

/** Fünf Stufen, danach noch ein Stück Boden. Je Meter Tiefe geht es `slope` hinab. */
export const DOWN = { steps: 5, rise: 0.17, run: 0.28, slope: 0.17 / 0.28 } as const;
const footAt = (z: number): number => -Math.min(DOWN.steps, Math.max(0, Math.ceil((LANDING - z) / DOWN.run))) * DOWN.rise;
/** Trittstein mit runder Kante, in der Mitte ausgetreten */
function step(kit: Kit, i: number, random: () => number): BufferGeometry {
  const y = -DOWN.rise * (i + 1), z = LANDING - DOWN.run * i, high = 0.15, worn = (x: number) => Math.exp(-((x / 0.3) ** 2));
  const g = kit.deform(kit.bevelBox(2 * GANG.half, high, DOWN.run + 0.03, { bevel: 0.012, segments: 1 }), (p) => { if (p.y > 0) p.y -= 0.014 * worn(p.x); });
  return own(kit.paint(kit.paint(kit.place(g, { at: [0, y - high / 2, z - DOWN.run / 2 - 0.015] }), { tone: -0.68 + (random() - 0.5) * 0.3, wear: 0.15 }), { wear: 0.55, where: ([x, py, pz]) => (py > y - 0.03 && pz < z - DOWN.run + 0.02 ? worn(x) : 0) }));
}
/** Handlauf aus Rundeisen: vorn ein Stück waagerecht, dann mit den Stufen hinab, an drei Haken in der Wand */
function rail(kit: Kit, turn: Turn): BufferGeometry[] {
  const x = turn * -0.53, wall = turn * -(ARCH.half + WIDER), high = 0.94, line = (z: number): number => high - Math.max(0, LANDING + 0.06 - z) * DOWN.slope, ends = [-0.34, LANDING + 0.06, -2.1] as const;
  const hook = (z: number) => [kit.tube([[wall, line(z) - 0.09, z], [x, line(z) - 0.075, z], [x, line(z) - 0.01, z]], 0.009, { radial: 6, bend: 0.03 }), kit.place(kit.lathe([[0, 0], [0.034, 0], [0.03, 0.01], [0, 0.012]], { segments: 10, bevel: 0 }), { at: [wall + turn * 0.002, line(z) - 0.09, z], rotate: [0, 0, turn * -90] })];
  return [kit.tube([[x, high - 0.09, ends[0] + 0.012], [x, high, ends[0]], ...ends.slice(1).map((z): V3 => [x, line(z), z])], 0.017, { radial: 9, bend: 0.04 }), ...[-0.5, -1.16, -1.86].flatMap(hook)].map((g) => kit.paint(g, { tone: -0.5, wear: 0.5, dirt: 0.2 }));
}
export const down: Kind = (kit, seed, turn) => {
  const random = kit.rng(`${seed}-stufen`), low = -DOWN.steps * DOWN.rise;
  const arches = [[-0.66, 0.2], [-1.04, 0.44], [-1.46, 0.69], [-1.88, 0.95]] as const;
  return gather(
    { stein: [...landing(kit), ...Array.from({ length: DOWN.steps }, (_, i) => step(kit, i, random)), ...floor(kit, `${seed}-boden`, [LANDING - DOWN.steps * DOWN.run, GANG.to], low)], "eisen-matt": rail(kit, turn) },
    ...arches.map(([z, drop], i) => gurt(kit, { z, drop, foot: footAt(z - 0.12), seed: `${seed}-${i}` })),
  );
};

/** Mauer im Knick: So tief steht sie, und so weit vor der Mitte endet sie. Aus dem Raum sieht man schräg hinein, dort bleibt beides im Bild. */
export const BEND = { z: -1.48, past: -0.06 } as const;
/** Steine, die ein wenig vor der Mauer stehen, im Verband des Materials */
function proud(kit: Kit, seed: string, inside: (x: number, y: number) => boolean): BufferGeometry[] {
  const random = kit.rng(seed), out: BufferGeometry[] = [];
  for (let row = 0; (row + 1) * BRICK.h < 2.4; row++) for (let col = brickAt(-0.7, (row + 0.5) * BRICK.h)[1]; brickLeft(row, col) < 0.7; col++) {
    const x = brickLeft(row, col), y = row * BRICK.h, all = [[x, y], [x + BRICK.w, y], [x, y + BRICK.h], [x + BRICK.w, y + BRICK.h]].every(([u, v]) => inside(u!, v!));
    if (random() < 0.7 && all) out.push(own(kit.paint(edge(kit, brick(kit, row, col, random, { proud: 0.006 + random() * 0.018, rough: 1.7 })), { tone: -0.25 + (random() - 0.5) * 0.4, dirt: 0.2 }), "wall"));
  }
  return out;
}
/** Mauer von der Tunnelwand bis zur Ecke, links und rechts vertauschbar. Die Rille läuft auch über sie. */
function rear(kit: Kit, seed: string, turn: Turn): Goods {
  const edgeX = BEND.past, far = ARCH.half + WIDER, over = archOver(ARCH, WIDER - 0.004, 24).filter(([x]) => x < edgeX - 0.02), corner = edgeX - 0.005, top = ARCH.spring + Math.sqrt((far - 0.004) ** 2 - corner ** 2);
  const side = (line: V2[]): V2[] => (turn > 0 ? line : line.map(([x, y]): V2 => [-x, y]).reverse());
  const low = side([[-far, -0.02], [corner, -0.02], [corner, GROOVE.lo], [-far, GROOVE.lo]]), high = side([[-far, GROOVE.hi], [corner, GROOVE.hi], [corner, top], ...[...over].reverse()]);
  const inside = (x: number, y: number) => { const u = x * turn; return u < edgeX - 0.2 && u > -far - 0.08 && (y < GROOVE.lo - 0.005 || y > GROOVE.hi + 0.005) && (y < ARCH.spring || Math.hypot(u, y - ARCH.spring) < far - 0.02); };
  const wall = [...[low, high].map((line) => kit.paint(sheet(kit, line, [], 0.24), { tone: -0.4, dirt: 0.3, wear: 0.15 })), ...proud(kit, `${seed}-mauer`, inside)].map((g) => kit.paint(g, { tone: -0.8, dirt: 0.5, where: ([, y]) => Math.max(0, 1 - y / 0.5) }));
  const back = kit.paint(kit.place(plate(kit, GANG.to - BEND.z, 2.44), { at: [turn * (corner - 0.01), 1.22, (BEND.z + GANG.to) / 2], rotate: [0, turn * 90, 0] }), { tone: -1, dirt: 0.8 });
  const [a, b] = turn > 0 ? [-far, corner] : [-corner, far], put = (g: BufferGeometry) => own(kit.place(g, { at: [0, 0, BEND.z] }), "wall");
  return { ziegel: [...wall.map(put), own(back, "wall")], stein: [own(kit.place(groove(kit, a, b), { at: [0, 0, BEND.z] })), ...quoins(kit, seed, turn, top)] };
}
/** Eckquader der Mauer, abwechselnd lang und kurz */
function quoins(kit: Kit, seed: string, turn: Turn, top: number): BufferGeometry[] {
  const random = kit.rng(`${seed}-ecke`), rows = 7, stone = (y0: number, y1: number, i: number) => {
    const w = (i % 2 ? 0.17 : 0.26) + random() * 0.02, d = i % 2 ? 0.3 : 0.2;
    return edge(kit, kit.paint(kit.place(kit.bevelBox(w, y1 - y0 - 0.006, d, { bevel: 0.012, segments: 1, rim: 0 }), { at: [turn * (BEND.past - w / 2 + random() * 0.008), (y0 + y1) / 2, BEND.z - d / 2 + 0.03 + random() * 0.008] }), { tone: -0.75 + random() * 0.35 }));
  };
  const marks = [...Array.from({ length: 4 }, (_, i) => (GROOVE.lo * i) / 3), ...Array.from({ length: rows - 3 }, (_, i) => GROOVE.hi + ((top - 0.02 - GROOVE.hi) * i) / (rows - 4))];
  return marks.flatMap((y, i) => (i === 3 || i === marks.length - 1 ? [] : [stone(y, marks[i + 1]!, i)]));
}
export const bend: Kind = (kit, seed, turn) => {
  const open: V2 = turn > 0 ? [BEND.past - 0.02, GANG.half] : [-GANG.half, 0.02 - BEND.past];
  // Neben der Mauer ist die Tunnelwand schwarz: Dort geht es um die Ecke
  const gap = kit.paint(kit.place(plate(kit, 1.66, ARCH.spring), { at: [turn * 0.672, ARCH.spring / 2, -0.88 - 0.83], rotate: [0, turn * -90, 0] }), { tone: -1, dirt: 1 });
  return gather({ stein: [...landing(kit), ...floor(kit, `${seed}-boden`, [LANDING, BEND.z]), ...floor(kit, `${seed}-ecke`, [BEND.z, GANG.to], 0, open)], "holz-dunkel": [gap] }, gurt(kit, { z: -0.66, seed: `${seed}-0` }), rear(kit, seed, turn));
};
