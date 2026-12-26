import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { Vector3 } from "three";
import { DOOR, HOLE } from "../lagertuer/index.ts";
import { createKit } from "../kit/index.ts";
import { areaOf, bead, shatter } from "../kit/mend.ts";
import type { V2, V3 } from "../kit/solid.ts";
import { netLight } from "../professor-fenster/net.ts";
import { arch, STORE, STORE_DOOR, WINDOW } from "./measures.ts";

type Box = { box: V3; at: V3; part?: string; hotspot?: string };
type Asset = { id: string; at: V2; grey?: Box[] };
const read = <T>(name: string): T => JSON.parse(fs.readFileSync(new URL(`../../kapitel1/world3d/professorenzimmer/${name}.json`, import.meta.url), "utf8")) as T;
const { assets } = read<{ assets: Asset[] }>("base"), { lights } = read<{ lights: Record<string, { position: V3; target?: V3; angle?: number }> }>("lights"), { motions } = read<{ motions: Record<string, { b: { ry: number } }> }>("lager");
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
test("FA-E-34: Professorenzimmer: Durch das Netz der Nähte fällt auf beide Fundorte eines Paars gleich viel Licht, samt Abstand zur Lampe", () => {
  const { kit } = createKit("professor-fenster"), { position } = lights.lagerlampe;
  for (const name of ["globus", "kiste", "teppich"]) {
    const [a, b] = ["links", "rechts"].map((side) => { const { at } = places.find((p) => p.id === `fundort-${name}-${side}`)!; return netLight(kit, [at[0] / 200, at[1] / 200], position); });
    assert.ok(Math.max(a.light, b.light) / Math.min(a.light, b.light) < 1.1 && Math.min(a.share, b.share) > 0.6, `${name}: links ${a.light.toFixed(4)}, rechts ${b.light.toFixed(4)}, offen ${a.share.toFixed(2)} und ${b.share.toFixed(2)}`);
  }
});
test("FA-E-34: Professorenzimmer: Die Öllampen stehen gleich weit von beiden Fundorten ihres Möbels", () => {
  for (const [lamp, furniture] of [["oellampe-links", "regal"], ["oellampe-rechts", "sessel"]]) {
    const [x, , z] = lights[lamp].position, far = ["links", "rechts"].map((side) => { const { at } = places.find((a) => a.id === `fundort-${furniture}-${side}`)!; return Math.hypot(at[0] / 200 - x, at[1] / 200 - z); });
    assert.ok(Math.abs(far[0] - far[1]) < 0.02, `${lamp}: ${far.map((d) => d.toFixed(2)).join(" und ")} m`);
  }
});
test("FA-E-41: Professorenzimmer: Das offene Blatt der Lagertür berührt weder Möbel noch Fundort noch den Weg einer Figur", () => {
  const { at } = assets.find((a) => a.id === "lagertuer")!, turn = (motions.lagertuer.b.ry * Math.PI) / 180, [hx, , hz] = DOOR.hinge;
  const on = (u: number, v: number): V2 => { const x = u - hx, z = v - hz; return [at[0] / 200 + hx + x * Math.cos(turn) + z * Math.sin(turn), at[1] / 200 + hz - x * Math.sin(turn) + z * Math.cos(turn)]; };
  const leaf = Array.from({ length: 40 }, (_, i) => [on(-DOOR.half + (2 * DOOR.half * i) / 39, DOOR.front), on(-DOOR.half + (2 * DOOR.half * i) / 39, DOOR.back - 0.02)]).flat();
  const aside = ["lagertuer", "professor-wand", "professor-voegel"], boxes = assets.filter((a) => !aside.includes(a.id)).flatMap((a) => (a.grey ?? []).map((g) => ({ id: a.id, x: a.at[0] / 200 + g.at[0], z: a.at[1] / 200 + g.at[2], w: g.box[0] / 2 + 0.02, d: g.box[2] / 2 + 0.02 })));
  const hits = boxes.filter(({ x, z, w, d }) => leaf.some(([px, pz]) => Math.abs(px - x) <= w && Math.abs(pz - z) <= d)).map((o) => o.id);
  assert.deepEqual(hits, [], "darin steckt das Blatt");
  const steps = Object.values(scenes).flatMap((o) => o.plays).flatMap(({ points = [] }) => points.slice(1).flatMap(([x, z], i) => Array.from({ length: 21 }, (_, k): V2 => [points[i][0] + ((x - points[i][0]) * k) / 20, points[i][1] + ((z - points[i][1]) * k) / 20])));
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
