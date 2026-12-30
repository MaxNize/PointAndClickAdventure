// Himmel über dem Abendplatz: geschlossen aus jeder Ansicht, hell und ruhig hinter Stadt, Ring und Köpfen, am hellsten hinter dem Stein.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { type BufferGeometry, type Mesh, type Object3D, PerspectiveCamera, Vector3 } from "three";
import { ROOT } from "../../tools/lib/alias.mjs";
import { createKit } from "../kit/index.ts";
import type { V3 } from "../kit/solid.ts";
import { solidOf } from "../platz-ring/daylight.ts";
import asset, { DOME } from "./index.ts";
import { cloudy, evening, highOf, sideOf } from "./paint.ts";
import { bytes, SKY, skyAt } from "./tones.ts";

type View = { position: V3; target: V3; fov: number };
const read = (file: string) => JSON.parse(fs.readFileSync(path.join(ROOT, "kapitel3/world3d/platz-abend", file), "utf8"));
const build = async (id: string): Promise<Object3D> => (await import(`../${id}/index.ts`)).default.build(createKit(id).kit) as Object3D;
const netsOf = (root: Object3D, part = ""): BufferGeometry[] => { const out: BufferGeometry[] = []; root.updateMatrixWorld(true); root.traverse((o) => { let named = !part; for (let p: Object3D | null = o; p; p = p.parent) named ||= p.name === part; if ((o as Mesh).isMesh && named) out.push((o as Mesh).geometry.clone().applyMatrix4(o.matrixWorld)); }); return out; };

const root = await build(asset.id), [dusk] = netsOf(root, "part:himmel-abend") as [BufferGeometry], [dawn] = netsOf(root, "part:himmel-morgen") as [BufferGeometry];
const base = read("base.json").cameras as Record<string, View>, standard = base.standard!;
/** Die mitlaufende Ansicht an beiden Enden, dazu alle festen */
const VIEWS: Record<string, View> = { ...base, ...(read("cameras.json").cameras as Record<string, View>), ...Object.fromEntries([-1.5, 1.5].map((x) => [`standard ${x}`, { ...standard, position: [standard.position[0] + x, standard.position[1], standard.position[2]], target: [standard.target[0] + x, standard.target[1], standard.target[2]] } as View])) };
/** Blickrichtungen einer Ansicht in einem Raster, `n` je Seite, etwas über den Bildrand hinaus: Man kann sich umsehen. */
function rays({ position, target, fov }: View, n: number, more = 1.15): { eye: Vector3; way: Vector3; deep: number }[] {
  const camera = new PerspectiveCamera(fov, 16 / 9, 0.1, 60), eye = new Vector3(...position);
  camera.position.copy(eye); camera.lookAt(new Vector3(...target)); camera.updateMatrixWorld();
  const ahead = camera.getWorldDirection(new Vector3());
  return Array.from({ length: n * n }, (_, i) => { const way = new Vector3(((i % n) / (n - 1) * 2 - 1) * more, (Math.floor(i / n) / (n - 1) * 2 - 1) * more, 0.5).unproject(camera).sub(eye).normalize(); return { eye, way, deep: way.dot(ahead) }; });
}
const light = (c: V3) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
const wayAt = (side: number, high: number): V3 => { const a = (side * Math.PI) / 180, b = (high * Math.PI) / 180; return [Math.sin(a) * Math.cos(b), Math.sin(b), -Math.cos(a) * Math.cos(b)]; };
const paint = evening(createKit(asset.id).kit.noise);

test("FA-E-32: Zwischen Boden, Krater und Himmel ist aus keiner Ansicht ein Loch, auch nicht aus der für die Schattenbilder", async () => {
  const sky = solidOf(dusk), ground = solidOf(...netsOf(await build("platz-abend-huelle")), ...netsOf(await build("platz-abend-krater"), "part:krater"));
  for (const [name, view] of Object.entries(VIEWS)) for (const { eye, way, deep } of rays(view, 41)) {
    const at = [eye.x, eye.y, eye.z, way.x, way.y, way.z] as const, where = `${name}: ${sideOf(way.toArray()).toFixed(0)}° zur Seite, ${highOf(way.toArray()).toFixed(1)}° hoch`;
    if (ground.hit(...at, 60 / deep)) continue;
    assert.ok(sky.hit(...at, 60 / deep), `${where}: kein Himmel vor dem Ende der Sicht`);
    // Wo der Blick das Rund trifft. Tiefer als der Kamm des Kraters darf nirgends Himmel sein: Dort gehört Boden hin.
    const [x, z] = [eye.x - DOME.at[0], eye.z - DOME.at[2]], flat = way.x ** 2 + way.z ** 2, half = x * way.x + z * way.z, high = eye.y + (way.y * (Math.sqrt(half ** 2 - flat * (x ** 2 + z ** 2 - DOME.r ** 2)) - half)) / flat;
    assert.ok(high > -3, `${where}: Himmel unter dem Boden, y ${high.toFixed(1)}`);
  }
});

test("FA-E-32: Das Rund steht hinter dem großen Stein von früher und hinter der Stadt", async () => {
  const [town] = (read("base.json").assets as { id: string; grey?: { box: V3; at: V3 }[] }[]).filter(({ id }) => id === "platz-abend-stadt"), before = (x: number, z: number, what: string) => assert.ok(Math.hypot(x - DOME.at[0], z - DOME.at[2]) < DOME.r - 0.5, `${what}: ${x.toFixed(1)}/${z.toFixed(1)}`);
  for (const { box, at } of town!.grey!) before(DOME.at[0] + Math.abs(at[0] - DOME.at[0]) + box[0] / 2, at[2] + box[2] / 2, "Stadt");
  const old = netsOf(await build("platz-abend-frueher"));
  assert.equal(old.length, 3);
  for (const { attributes: { position: p } } of old) for (let i = 0; i < p!.count; i++) before(p!.getX(i), p!.getZ(i), "Stein von früher");
});

test("FA-E-32: Am Horizont, hinter Stadt und Ring ist der Himmel nirgends dunkler als sein Verlauf, und dort steht keine Wolke", () => {
  for (let side = -70; side <= 50; side += 1) for (let high = -3; high <= 13; high += 0.5) {
    const way = wayAt(side, high);
    if (high > (side >= 12 ? 12 : 6.5)) continue; // Kante des Rings bis 11 Grad, Türme der Stadt bis 6,5
    assert.equal(cloudy(way), 0, `Wolke bei ${side}°, ${high}° hoch`);
    assert.ok(light(paint(way)) >= light(skyAt(way)) - 1e-6, `dunkler bei ${side}°, ${high}° hoch`);
    if (high <= 0) assert.ok(light(paint(way)) >= light(SKY.low) - 1e-6, `Horizont bei ${side}°`);
  }
});

test("FA-E-32: Der hellste Punkt liegt tief hinter dem Stein, und nichts überstrahlt wie eine Sonnenscheibe", () => {
  const { position: at, color } = dusk.attributes as { position: BufferGeometry["attributes"]["position"]; color: BufferGeometry["attributes"]["color"] };
  let best = 0, top: V3 = [0, 0, 0];
  for (let i = 0; i < at!.count; i++) { const v = light([color!.getX(i), color!.getY(i), color!.getZ(i)]); if (v > best) { best = v; top = [at!.getX(i) - DOME.at[0], at!.getY(i) - DOME.at[1], at!.getZ(i) - DOME.at[2]]; } }
  const l = Math.hypot(...top), way: V3 = [top[0] / l, top[1] / l, top[2] / l];
  assert.ok(Math.abs(sideOf(way)) < 4 && highOf(way) > 1 && highOf(way) < 9, `${sideOf(way).toFixed(1)}°, ${highOf(way).toFixed(1)}° hoch`);
  assert.ok(best < 0.92, best.toFixed(2));
});

test("FA-E-32: Von einer Masche zur nächsten springt die Farbe nirgends sichtbar", () => {
  // Höchstens 36 von 255 je Farbe auf 0,4 Grad Höhe, rund 13 Bildpunkte in Full HD: So weich sind die hellen Säume, mehr sähe aus wie eine Kante.
  for (let side = -70; side <= 50; side += 2.5) for (let high = -3; high < 25; high += 0.4) {
    const [a, b] = [bytes(paint(wayAt(side, high))), bytes(paint(wayAt(side, high + 0.4)))];
    for (const m of [0, 1, 2] as const) assert.ok(Math.abs(a[m] - b[m]) <= 36, `${side}°, ${high.toFixed(1)}° hoch: ${a.join("/")} zu ${b.join("/")}`);
  }
});

test("FA-E-32: Abend und Morgen teilen sich dasselbe Netz, der Morgen ist überall heller", () => {
  assert.deepEqual(dusk.attributes.position!.array, dawn.attributes.position!.array);
  const [a, b] = [dusk.attributes.color!, dawn.attributes.color!], sum = (c: typeof a, i: number) => light([c.getX(i), c.getY(i), c.getZ(i)]);
  for (let i = 0; i < a.count; i++) assert.ok(sum(b, i) > sum(a, i), `Ecke ${i}`);
});
