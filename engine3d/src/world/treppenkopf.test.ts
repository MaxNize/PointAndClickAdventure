// Der Treppenkopf im Korridor, gerechnet am gebauten Asset aus jeder Kamera, die es dort gibt: auch aus denen des Prologs, falls das
// Kapitel eine davon einmal übernimmt. Der Schacht ist nur gemalt, der Boden darunter ist ganz (assets-src/treppe-lehrgang/shaft.ts).
import assert from "node:assert/strict";
import test from "node:test";
import { Box3, type Mesh, type Object3D, PerspectiveCamera, Raycaster, Vector3 } from "three";
import { createKit } from "../../assets-src/kit/index.ts";
import treppe from "../../assets-src/treppe-lehrgang/index.ts";
import { roomOf, worlds } from "./kapitel1Stage.ts";
import { followed, viewAt } from "./standardView.ts";

type V3 = [number, number, number];
type Shot = { name: string; position: V3; target: V3; fov: number };
const U = 1 / 200, world = worlds.get("korridor")!, place = world.assets.find((a) => a.id === "treppe-lehrgang")!;
const root: Object3D = await treppe.build(createKit(treppe.id).kit), meshes: Mesh[] = [], stair = place.at!.map((v) => v * U) as [number, number];
root.position.set(stair[0], 0, stair[1]); root.updateMatrixWorld(true);
root.traverse((o) => { if ((o as Mesh).isMesh) { (o as Mesh).geometry.computeBoundingSphere(); meshes.push(o as Mesh); } });
const targets = meshes.filter((m) => m.name.startsWith("hotspot:")), shown = meshes.filter((m) => !targets.includes(m)), boxOf = (list: Mesh[]) => list.reduce((b, m) => b.expandByObject(m, true), new Box3());
/** Was über den Boden ragt und jemanden dahinter verdecken kann */
const railing = shown.filter((m) => boxOf([m]).max.y > 0.1), flat = shown.filter((m) => !railing.includes(m));

type Path = Omit<Shot, "name">;
const pathsOf = (value: unknown): Path[] => (typeof value !== "object" || value === null ? [] : [...("position" in value && "target" in value ? [value as Path] : []), ...Object.values(value).flatMap(pathsOf)]);
/** Standardkamera, wenn Vita bei `x` (Einheiten) steht, dazu alle benannten Kameras und jeder Punkt jeder Fahrt */
function shotsAt(x: number, y: number): Shot[] {
  const view = viewAt(world, [x, y]), { scenes = {} } = world as unknown as { scenes?: Record<string, unknown> };
  const named = Object.entries(world.cameras).filter(([name]) => name !== "standard").map(([name, c]) => ({ name, ...(c as Path) }));
  const rides = Object.entries(scenes).flatMap(([name, scene]) => pathsOf((scene as { shots?: unknown }).shots).map((c, i) => ({ name: `${name}/${i}`, ...c })));
  return [{ name: "standard", fov: view.fov, ...followed(view, [x, y]) } as Shot, ...named, ...rides];
}
const looking = ({ position, target, fov }: Shot): PerspectiveCamera => {
  const camera = new PerspectiveCamera(fov ?? 30, 16 / 9, 0.05, 60);
  camera.position.set(...position); camera.lookAt(...target); camera.updateMatrixWorld(true); camera.updateProjectionMatrix();
  return camera;
};
const inPicture = (camera: PerspectiveCamera, at: Vector3): boolean => {
  const p = at.clone().project(camera);
  return Math.abs(p.x) <= 1 && Math.abs(p.y) <= 1 && at.clone().sub(camera.position).dot(camera.getWorldDirection(new Vector3())) > 0.1;
};
const hits = (from: Vector3, to: Vector3, list: Mesh[]): boolean => new Raycaster(from, to.clone().sub(from).normalize(), 0, from.distanceTo(to) - 1e-4).intersectObjects(list, false).length > 0;
/** Vita als Fläche von 1,65 × 0,42 m, die zur Kamera schaut */
const body = (x: number, z: number): Vector3[] => Array.from({ length: 7 * 16 }, (_, i) => new Vector3(x + (((i % 7) + 0.5) / 7 - 0.5) * 0.42, ((Math.floor(i / 7) + 0.5) / 16) * 1.65, z));

/** An ihrem Platz vor der Treppe sind es rund 20 %. Am meisten verdecken die zwei Pfosten am linken Ende. */
const MOST = 0.35;
test("FA-E-40: Von jeder Kamera im Korridor aus sieht man Vita hinter dem Geländer", () => {
  const { walkTo } = roomOf("korridor").hotspots!["hotspot-treppe"]!, out: string[] = [];
  let checked = 0;
  for (const x of [1170, 1285, walkTo.x, 1515, 1562, 1630]) for (const y of [walkTo.y, 560]) for (const shot of shotsAt(x, y).slice(0, y === 560 ? 1 : undefined)) {
    const camera = looking(shot), points = body(x * U, y * U).filter((p) => inPicture(camera, p));
    if (points.length < 25) continue;
    checked++;
    const covered = points.filter((p) => hits(camera.position, p, railing)).length / points.length;
    if (covered > MOST) out.push(`${shot.name}, Vita bei ${x}/${y}: ${Math.round(covered * 100)} % verdeckt`);
  }
  assert.ok(checked > 25, `nur ${checked} Ansichten gerechnet`);
  assert.deepEqual(out, []);
});

test("FA-E-55: Der Schacht ist je Kapitel in seiner Farbwelt gemalt, an derselben Stelle und gleich hell", () => {
  const versions = root.getObjectsByProperty("type", "Group").filter((o) => String(o.name).startsWith("palette:")), names = versions.map((o) => o.name.slice("palette:".length));
  assert.deepEqual(names, ["albedo", "citrinitas", "rubedo", "nigredo"]);
  const looks = versions.slice(0, 3).map((o) => {
    const { position, color } = (o.children[0] as Mesh).geometry.attributes, sum = [0, 0, 0];
    for (let i = 0; i < color!.count; i++) { sum[0]! += color!.getX(i); sum[1]! += color!.getY(i); sum[2]! += color!.getZ(i); }
    return { points: position!.count, r: sum[0]!, b: sum[2]!, light: 0.2126 * sum[0]! + 0.7152 * sum[1]! + 0.0722 * sum[2]! };
  });
  const [silver, sulphur, copper] = looks as [typeof looks[0], typeof looks[0], typeof looks[0]];
  assert.ok(silver.b > silver.r && sulphur.r > sulphur.b && copper.r > sulphur.r, JSON.stringify(looks));
  for (const { points, light } of looks) { assert.equal(points, silver.points); assert.ok(Math.abs(light / silver.light - 1) < 0.2, `Helligkeit ${light / silver.light}`); }
});

test("FA-E-40: Keine Kamera sieht unter die Einfassung", () => {
  const plate = place.grey![0]!, [w, , d] = plate.box, [x, , z] = plate.at, out = new Set<string>();
  for (const shot of shotsAt(1400, 530)) {
    const camera = looking(shot);
    for (let i = 0; i <= 12; i++) for (let k = 0; k <= 6; k++) {
      const floor = new Vector3(stair[0] + x + (i / 12 - 0.5) * w, 0, stair[1] + z + (k / 6 - 0.5) * d);
      if (inPicture(camera, floor) && !hits(camera.position, floor, flat)) out.add(`${shot.name}: Boden bei ${floor.x.toFixed(2)}/${floor.z.toFixed(2)} zu sehen`);
    }
  }
  assert.deepEqual([...out], []);
});

test("FA-E-40: Der Treppenkopf ragt nicht in den Laufweg, sein Klickkörper deckt die Graukästen und ist höchstens 6 cm größer", () => {
  const near = Math.max(...roomOf("korridor").walkable.outer.map(([, y]) => y)) * U, have = boxOf(targets), want = new Box3();
  assert.ok(boxOf(shown).min.z > near + 0.2);
  for (const { box, at } of place.grey!) want.union(new Box3().setFromCenterAndSize(new Vector3(at[0] + stair[0], at[1], at[2] + stair[1]), new Vector3(...box)));
  assert.deepEqual(targets.map((m) => m.name), ["hotspot:hotspot-treppe"]);
  assert.ok(have.clone().expandByScalar(0.001).containsBox(want), "kleiner als die Kästen");
  assert.ok(want.clone().expandByScalar(0.06).containsBox(have), "zu groß");
});
