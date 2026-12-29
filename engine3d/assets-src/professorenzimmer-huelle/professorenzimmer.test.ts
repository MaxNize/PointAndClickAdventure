import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { type Mesh, type Object3D, Vector3 } from "three";
import { DOOR, HOLE } from "../lagertuer/index.ts";
import { createKit } from "../kit/index.ts";
import { areaOf, bead, shatter } from "../kit/mend.ts";
import type { V2, V3 } from "../kit/solid.ts";
import { netLight } from "../professor-fenster/net.ts";
import birds from "../professor-voegel/index.ts";
import decor, { RAIL } from "../professor-wand/index.ts";
import { shell } from "./box.ts";
import { arch, STORE, STORE_DOOR, WINDOW } from "./measures.ts";
import { PATCHES } from "./walls.ts";

type Box = { box: V3; at: V3; part?: string; hotspot?: string };
type Asset = { id: string; at: V2; grey?: Box[] };
const read = <T>(name: string): T => JSON.parse(fs.readFileSync(new URL(`../../kapitel1/world3d/professorenzimmer/${name}.json`, import.meta.url), "utf8")) as T;
const { assets } = read<{ assets: Asset[] }>("base"), { lights } = read<{ lights: Record<string, { position: V3; target?: V3; angle?: number; range?: number }> }>("lights"), { motions } = read<{ motions: Record<string, { b: { ry: number } }> }>("lager");
const { scenes } = read<{ scenes: Record<string, { plays: { do: string; points?: V2[] }[] }> }>("szenen");
const inside = ([x, y]: V2, p: readonly V2[]) => p.reduce((odd, [ax, ay], i) => { const [bx, by] = p[(i + 1) % p.length]; return ay > y !== by > y && x < ax + ((y - ay) * (bx - ax)) / (by - ay) ? !odd : odd; }, false);

/** Trifft die Lampe diesen Punkt durch das Bogenfenster und liegt er in ihrem Kegel? */
export function litThroughWindow([x, y, z]: V3, [lx, ly, lz]: V3, target: V3, angle: number): boolean {
  const t = (WINDOW.glass - lz) / (z - lz), way = [x - lx, y - ly, z - lz], aim = target.map((v, i) => v - [lx, ly, lz][i]);
  const cos = way.reduce((sum, v, i) => sum + v * aim[i], 0) / Math.hypot(...way) / Math.hypot(...aim);
  return cos > Math.cos((angle * Math.PI) / 180) && inside([lx + (x - lx) * t, ly + (y - ly) * t], arch());
}
const places = assets.filter((a) => a.id.startsWith("fundort-"));

test("FA-E-34: Professorenzimmer: Durchs Bogenfenster erreicht das Licht von jedem Paar beide Fundorte oder keinen", () => {
  const { position, target, angle } = lights.lagerlampe;
  assert.equal(places.length, 10);
  for (const left of places.filter((a) => a.id.endsWith("-links"))) {
    const right = places.find((a) => a.id === left.id.replace("-links", "-rechts"))!, [a, b] = [left, right].map(({ at: [x, z] }) => litThroughWindow([x / 200, 0.1, z / 200], position, target!, angle!));
    assert.equal(a, b, `${left.id}: links ${a}, rechts ${b}`);
  }
});
test("FA-E-34: Professorenzimmer: Durch das Netz der Nähte fällt auf beide Fundorte eines Paars gleich viel und gleich gefärbtes Licht, samt Abstand zur Lampe", () => {
  const { kit } = createKit("professor-fenster"), { position } = lights.lagerlampe;
  for (const name of ["globus", "kiste", "teppich"]) {
    const [a, b] = ["links", "rechts"].map((side) => { const { at } = places.find((p) => p.id === `fundort-${name}-${side}`)!; return netLight(kit, [at[0] / 200, at[1] / 200], position); });
    const off = a.light.map((v, i) => Math.max(v, b.light[i]) / Math.min(v, b.light[i])), text = [a, b].map(({ light, share }) => `${light.map((v) => v.toFixed(4)).join(" ")}, offen ${share.toFixed(2)}`).join(" und ");
    assert.ok(Math.max(...off) < 1.1 && Math.min(a.share, b.share) > 0.6, `${name}: links und rechts in Rot, Grün, Blau ${text}`);
  }
});
test("FA-E-34: Professorenzimmer: Die Öllampen stehen gleich weit von beiden Fundorten ihres Möbels", () => {
  for (const [lamp, furniture] of [["oellampe-links", "regal"], ["oellampe-rechts", "sessel"]]) {
    const [x, , z] = lights[lamp].position, far = ["links", "rechts"].map((side) => { const { at } = places.find((a) => a.id === `fundort-${furniture}-${side}`)!; return Math.hypot(at[0] / 200 - x, at[1] / 200 - z); });
    assert.ok(Math.abs(far[0] - far[1]) < 0.02, `${lamp}: ${far.map((d) => d.toFixed(2)).join(" und ")} m`);
  }
});
test("FA-E-34: Professorenzimmer: Der Schein über dem Leimtopf bleibt am Tisch, kein Fundort bekommt etwas ab", () => {
  const [x, y, z] = lights.leimschein.position, { range } = lights.leimschein;
  for (const { id, at } of places) { const far = Math.hypot(at[0] / 200 - x, y, at[1] / 200 - z); assert.ok(far > range! + 0.15, `${id}: ${far.toFixed(2)} m bei ${range} m Reichweite`); }
});
test("FA-E-40: Professorenzimmer: Die Hakenleisten hängen an festem Putz, nicht über einem Loch", () => {
  const free = (side: "left" | "right", mid: number) => PATCHES[side].every(({ at, r }) => Math.abs(at[1] - RAIL.y) > r[1] + 0.15 || Math.abs(at[0] - mid) > r[0] + 0.56 + 0.05);
  assert.ok(free("left", RAIL.left) && free("right", RAIL.right));
  assert.ok(!free("right", 2.75), "Gegenprobe: Hier hing sie über dem Loch");
});
test("FA-E-41: Professorenzimmer: Das offene Blatt der Lagertür berührt weder Möbel noch Fundort noch den Weg einer Figur", () => {
  const { at } = assets.find((a) => a.id === "lagertuer")!, turn = (motions.lagertuer.b.ry * Math.PI) / 180, [hx, , hz] = DOOR.hinge;
  const on = (u: number, v: number): V2 => { const x = u - hx, z = v - hz; return [at[0] / 200 + hx + x * Math.cos(turn) + z * Math.sin(turn), at[1] / 200 + hz - x * Math.sin(turn) + z * Math.cos(turn)]; };
  const leaf = Array.from({ length: 40 }, (_, i) => [on(-DOOR.half + (2 * DOOR.half * i) / 39, DOOR.front), on(-DOOR.half + (2 * DOOR.half * i) / 39, DOOR.back - 0.02)]).flat();
  const aside = ["lagertuer", "professor-wand", "professor-voegel"], boxes = assets.filter((a) => !aside.includes(a.id)).flatMap((a) => (a.grey ?? []).map((g) => ({ id: a.id, x: a.at[0] / 200 + g.at[0], z: a.at[1] / 200 + g.at[2], w: g.box[0] / 2 + 0.02, d: g.box[2] / 2 + 0.02 })));
  const hits = boxes.filter(({ x, z, w, d }) => leaf.some(([px, pz]) => Math.abs(px - x) <= w && Math.abs(pz - z) <= d)).map((o) => o.id);
  assert.deepEqual(hits, [], "darin steckt das Blatt");
  const steps = Object.values(scenes).flatMap((o) => o.plays ?? []).flatMap(({ points = [] }) => points.slice(1).flatMap(([x, z], i) => Array.from({ length: 21 }, (_, k): V2 => [points[i][0] + ((x - points[i][0]) * k) / 20, points[i][1] + ((z - points[i][1]) * k) / 20])));
  assert.ok(steps.length > 100);
  for (const p of steps) assert.ok(Math.min(...leaf.map(([x, z]) => Math.hypot(x - p[0], z - p[1]))) > 0.28, `Figur bei ${p.map((v) => v.toFixed(2)).join(" | ")} streift das Blatt`);
});
test("FA-E-40: Professorenzimmer: Das Schlüsselloch sitzt, wo der Graukasten es zeigt, und die Lampe hängt in der Nische über dem Fenster", () => {
  const eye = assets.find((a) => a.id === "lagertuer")!.grey!.find((g) => g.part === "auge")!;
  assert.ok(Math.hypot(eye.at[0] - HOLE[0], eye.at[1] - HOLE[1]) < 0.005);
  const [x, y, z] = lights.lagerlampe.position;
  assert.ok(x > STORE.from && x < STORE.to && z < 0 && z > -STORE.deep && y > WINDOW.low + WINDOW.rise && y < STORE.h);
  assert.ok(STORE_DOOR.height < WINDOW.low);
});
test("FA-E-32: kit/mend: Scherben füllen die Fläche ganz, und jede Naht ist eine geschlossene Form", () => {
  const { kit } = createKit("probe"), outline: V2[] = [[0, 0], [2, 0], [2, 1], [0, 1]], { shards, cracks } = shatter(outline, { random: kit.rng("a"), count: 30, hit: [0.6, 0.4] });
  assert.equal(shards.length, 30);
  assert.ok(Math.abs(shards.reduce((sum, s) => sum + areaOf(s), 0) - 2) < 1e-9);
  assert.ok(shards.every((s) => areaOf(s) > 0) && cracks.length >= 27);
  const index = bead(kit, [[0, 0, 0], [0.4, 0.1, 0]], { r: 0.01 });
  assert.ok(index.index!.count / 3 > 60);
  // Nach außen gewickelt: Der Rauminhalt ist positiv. Sonst sieht man nur die dunkle Innenseite.
  const p = index.attributes.position, at = (i: number) => new Vector3().fromBufferAttribute(p, index.index!.getX(i));
  let volume = 0;
  for (let i = 0; i < index.index!.count; i += 3) volume += at(i).dot(at(i + 1).cross(at(i + 2))) / 6;
  assert.ok(volume > 0.4 * 0.01 ** 2, `Rauminhalt ${volume}`);
});
/** Alle Punkte eines Assets im Raum. Vögel und Wandschmuck haben ihren Ursprung in der Raumecke. */
function pointsOf(def: typeof birds): Vector3[] {
  const root = def.build(createKit(def.id).kit) as Object3D, out: Vector3[] = []; root.updateMatrixWorld(true);
  root.traverse((o) => { const p = (o as Mesh).geometry?.attributes.position; for (let i = 0; p && i < p.count; i++) out.push(new Vector3().fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld)); });
  return out;
}
test("FA-E-40: Professorenzimmer: Vögel und Wandschmuck hängen außerhalb des Lichts aus dem Bogenfenster, die Vögel auch gedreht über allen Köpfen", () => {
  const { position, target, angle } = lights.lagerlampe;
  for (const name of ["schwalbe", "spanvogel", "faltvogel"]) {
    const { min, max } = shell(birds, `pivot:${name}`), mid = [0, 2].map((k) => (min[k] + max[k]) / 2), r = Math.hypot(max[0] - min[0], max[2] - min[2]) / 2;
    assert.ok(min[1] > 2.45, `${name} hängt bis ${min[1].toFixed(2)}`);
    assert.ok(mid[0] + r < STORE.from || mid[0] - r > STORE.to, `${name} dreht sich vor das Fenster`);
  }
  for (const def of [birds, decor]) assert.ok(!pointsOf(def).some((p) => p.z > 0.01 && litThroughWindow(p.toArray() as V3, position, target!, angle!)), `${def.id} steht im Licht`);
});
test("FA-E-40: Professorenzimmer: Der Wandschmuck bleibt an den Wänden, über dem Sockel und weg von Türen und Öllampen", () => {
  for (const { x, y, z } of pointsOf(decor)) {
    const deep = Math.min(x, 9 - x, z);
    assert.ok(deep > -0.01 && deep < 0.16 && y > 1, `${[x, y, z].map((v) => v.toFixed(2)).join(" | ")}`);
    if (z < 0.1) assert.ok(Math.abs(x - 4.5) > 1.75, `vor Lagertür oder Öllampe: x ${x.toFixed(2)}`);
    if (x > 8.8) assert.ok(z > 1.85, `vor der Tür zum Gang: z ${z.toFixed(2)}`);
  }
});
