// Salon: Klickziele, Köpfe und Kerzenlicht. Strahlen gegen die Graukästen aus `base.json`, sie sind die Hüllmaße der Modelle.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { Box3, BoxGeometry, Frustum, Matrix4, Mesh, PerspectiveCamera, Raycaster, Vector3 } from "three/webgpu";
import type { Vec3 } from "./schema.ts";
import { followed, standardView } from "./standardView.ts";

type Grey = { box: Vec3; at: Vec3; turn?: number; hotspot?: string };
type Asset = { id: string; at: [number, number]; elevation?: number; grey?: Grey[] };
type View = { position: Vec3; target: Vec3; fov: number };
type Shot = { path: (View & { t: number })[] };
const read = (path: string) => JSON.parse(readFileSync(new URL(`../../kapitel2/${path}`, import.meta.url), "utf8"));
const base = read("world3d/anwesen/base.json"), room = read("content/rooms/anwesen/room.json"), cameras = read("world3d/anwesen/cameras.json").cameras as Record<string, View>;
const scenes = read("world3d/anwesen/szenen.json").scenes as Record<string, { shots: Shot[] }>, lights = read("world3d/anwesen/lights.json"), { signals } = read("world3d/anwesen/dinge.json");

/** Graukästen des Raums. Die Fassade steht draußen und ist hier nie zu sehen. */
const things = (base.assets as Asset[]).filter((a) => a.id !== "anwesen-fassade").flatMap((a) => (a.grey ?? []).map(({ box, at, turn = 0, hotspot }) => {
  const mesh = new Mesh(new BoxGeometry(...box));
  mesh.position.set(a.at[0] / 200 + at[0], (a.elevation ?? 0) + at[1], a.at[1] / 200 + at[2]); mesh.rotation.y = (turn * Math.PI) / 180; mesh.updateMatrixWorld();
  return { mesh, hotspot, asset: a.id, box };
}));
function eye({ position, target, fov }: View): PerspectiveCamera {
  const c = new PerspectiveCamera(fov, 16 / 9, 0.1, 60); c.position.set(...position); c.lookAt(...target); c.updateMatrixWorld();
  return c;
}
const inFrame = (c: PerspectiveCamera, p: Vector3) => { const v = p.clone().project(c); return Math.abs(v.x) < 1 && Math.abs(v.y) < 1 && v.z < 1; };
/** Das Erste zwischen `from` (Kamera oder Lampe) und `p` */
function first(from: Vector3, p: Vector3) {
  const way = p.clone().sub(from), [hit] = new Raycaster(from.clone(), way.clone().normalize(), 0, way.length()).intersectObjects(things.map((t) => t.mesh), false);
  return hit && things.find((t) => t.mesh === hit.object)!;
}
/** 27 Punkte in einem Kasten mit Mitte `at` und Maßen `size` */
const inside = (at: Vector3, size: readonly number[]) => [-0.4, 0, 0.4].flatMap((x) => [-0.4, 0, 0.4].flatMap((y) => [-0.4, 0, 0.4].map((z) => at.clone().add(new Vector3(x * size[0]!, y * size[1]!, z * size[2]!)))));
/** Anteil eines Kopfes, der im Bild liegt und vor dem nichts steht. `own` verdeckt sich selbst nicht. */
const freeShare = (c: PerspectiveCamera, at: Vector3, own?: Mesh) => { const all = inside(at, [0.2, 0.24, 0.2]); return all.filter((p) => { const hit = first(c.position, p); return inFrame(c, p) && (!hit || hit.mesh === own); }).length / all.length; };

const VITA_SPOT = room.onEnter[0].then.find((e: { type: string }) => e.type === "walkTo") as { x: number; y: number };
// Mitte der Köpfe, im Spiel gemessen: Vita und Professor stehen, Aeternitas sitzt
const VITA = new Vector3(VITA_SPOT.x / 200, 1.42, VITA_SPOT.y / 200), AETERNITAS = new Vector3(9.05, 1.02, 4);
const family = things.filter((t) => t.asset === "anwesen-familie" && t.box[1] === 0.23).map((t) => t.mesh);

test("FA-E-31: Aus der Standardkamera ist jedes Klickziel des Salons zu treffen, wo Vita auch steht", () => {
  const eyes = [250, 1200, 2150].map((x) => { const view = standardView(base); return eye({ ...followed(view, [x, 1200]), fov: view.fov }); });
  const hits = (id: string) => things.filter((t) => t.hotspot === id).some(({ mesh, box, asset }) => inside(mesh.position, box).some((p) => eyes.some((c) => inFrame(c, p) && first(c.position, p)?.asset === asset)));
  assert.deepEqual(Object.keys(room.hotspots).filter((id) => !hits(id)), []);
});

test("FA-E-31: Während der Fahrt auf die Fassade ist kein Stück des Salons im Bild", () => {
  // Die Hülle hat keinen Graukasten, ihre Maße nennt der Bericht des Modells. Sie steht im Ursprung des Raums.
  const { min, max } = JSON.parse(readFileSync(new URL("../../assets-out/anwesen-huelle.report.json", import.meta.url), "utf8")) as { min: Vec3; max: Vec3 };
  const salon = [{ asset: "anwesen-huelle", box: new Box3(new Vector3(...min), new Vector3(...max)) }, ...things.map(({ asset, mesh }) => ({ asset, box: new Box3().setFromObject(mesh) }))];
  for (const view of scenes["s3w20-fassade"]!.shots.flatMap((s) => s.path)) {
    const c = eye(view), sight = new Frustum().setFromProjectionMatrix(new Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse), c.coordinateSystem);
    assert.deepEqual(salon.filter(({ box }) => sight.intersectsBox(box)).map((s) => s.asset), [], `${view.t} s`);
  }
});

test("FA-E-37: Die Fahrt über die Tafel ist frei vom Vordergrund, zeigt Aeternitas und mindestens drei der Familie", () => {
  const { path } = scenes["s3w20-tafel"]!.shots[0]!, front = things.filter((t) => t.asset === "anwesen-vordergrund");
  assert.equal(family.length, 4);
  for (const view of path) {
    const c = eye(view), seen = family.filter((head) => freeShare(c, head.position, head) > 0.3).length;
    assert.ok(freeShare(c, AETERNITAS) > 0.6, `${view.t} s: Aeternitas nur zu ${Math.round(freeShare(c, AETERNITAS) * 100)} % frei`);
    assert.ok(seen >= 3, `${view.t} s: nur ${seen} der Familie`);
    for (const { mesh, box } of front) assert.ok(!inside(mesh.position, box).some((p) => inFrame(c, p)), `${view.t} s: Vordergrund im Bild`);
  }
  assert.ok(room.onEnter[0].then[1].cutscene === "s3w20-tafel" && read("content/cutscenes/s3w20-tafel.json").steps[0].ms === path.at(-1)!.t * 1000);
});

test("FA-E-37: In keinem Gespräch und keinem Schnitt steht etwas vor dem Kopf, um den es geht", () => {
  const talks = Object.entries(cameras).map(([id, view]) => [id, view, id.endsWith("player") ? VITA : AETERNITAS] as const);
  assert.equal(talks.length, 8);
  const cuts = ["s3w20-gutta-geht", "s3w20-gutta-kommt", "s3w20-hinaus"].flatMap((id) => scenes[id]!.shots.flatMap(({ path }) => path.map((view) => [id, view, view.target[0] > 8 ? AETERNITAS : new Vector3(...view.target)] as const)));
  for (const [id, view, head] of [...talks, ...cuts]) { const share = freeShare(eye(view), head); assert.ok(share > 0.85, `${id}: Kopf nur zu ${Math.round(share * 100)} % frei`); }
});

test("FA-E-55: Jede Lampe im Salon hat eine Rolle, nur eine Flamme flackert und keine Schicht wird geschaltet", () => {
  const lamps = Object.entries(lights.lights as Record<string, { role?: string; layer?: string; flicker?: unknown }>), layers = lamps.flatMap(([, l]) => l.layer ?? []);
  assert.deepEqual(lamps.filter(([, l]) => !l.role).map(([id]) => id), []);
  assert.deepEqual(lamps.filter(([, l]) => l.flicker).map(([id]) => id), ["kerze-1-figur"]);
  assert.deepEqual([...new Set(layers)].sort(), ["leuchter", "ritzen"]);
  assert.deepEqual([lights.states, lights.moods, lights.look.states], [undefined, undefined, undefined]);
  const driven = Object.values(signals as Record<string, { drives: { do: string }[] }>).flatMap((s) => s.drives.map((d) => d.do));
  assert.ok(!driven.includes("light"), "Ein Signal schaltet Licht");
});

test("FA-E-37: Der Lampenschein kommt von hinten über die Familie: Das Hauptlicht hängt hinter ihr und trifft Leinen und Köpfe ungehindert", () => {
  const { position, target, angle } = lights.lights.leuchter as { position: Vec3; target: Vec3; angle: number }, lamp = new Vector3(...position), axis = new Vector3(...target).sub(lamp).normalize();
  // `angle` ist der halbe Öffnungswinkel: ab 90 Grad strahlt ein Spot rundum und beleuchtet die Rückwand
  assert.ok(angle <= 65, `${angle} Grad`);
  for (const p of [...family.map((h) => new Box3().setFromObject(h)).map((b) => new Vector3((b.min.x + b.max.x) / 2, b.max.y + 0.01, (b.min.z + b.max.z) / 2)), new Vector3(6, 0.77, 4)]) {
    const way = p.clone().sub(lamp);
    assert.ok(way.z > 0.5 && (axis.angleTo(way) * 180) / Math.PI < angle, `${p.toArray().join("/")} liegt nicht im Schein`);
    const hit = first(lamp, p);
    assert.equal(hit?.asset, undefined, `${hit?.asset} steht im Licht`);
  }
});
