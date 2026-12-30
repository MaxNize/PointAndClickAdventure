// Reginas Platz im Kellerflügel: Nach jeder Kreuzung steht sie neben Vita, nie in ihr und nie vor ihrem Gesicht. Gerechnet aus den Daten, ohne Grafik. Dazu Vitas Ankunft in den Ansichten von Kapitel 2 und 3.
import assert from "node:assert/strict";
import test from "node:test";
import { PerspectiveCamera, Vector3 } from "three/webgpu";
import { GAMES } from "../../tools/lib/games.mjs";
import { loadGame } from "./loadGame.ts";
import { METERS_PER_UNIT as U } from "./roomFrame.ts";
import type { RoomCamera } from "./schema.ts";

const { worlds, content } = loadGame(GAMES.kapitel2!), { cameras } = worlds.get("kellerfluegel")!, { def } = content.rooms.get("kellerfluegel")!;
type Plan = { x: number; y: number };
const REGINA = "regina-aurum-zimmerpartnerin", regina = def.characters!.find((c) => c.character === REGINA && JSON.stringify(c.visibleIf) === '{"flag":"zeit.s4w7"}')!, arrival = def.spawns!.start!;
const goal = (hotspot: string): Plan => def.hotspots![`hotspot-${hotspot}`]!.walkTo!, MOUTHS = ["muendung-links", "muendung-mitte", "muendung-rechts"], BUCKETS = ["eimer-seite", "eimer-vorn", "eimer-nah"];
/** Wohin Vita aus jeder Ansicht geht. In die Nische geht Regina mit, dort hat sie ihren eigenen Platz. */
const WAYS: Record<string, string[]> = { "k-1": MOUTHS, "k-2": MOUTHS, "k-3": MOUTHS, "k-nische": [], "k-4": MOUTHS, "k-horcht": BUCKETS, "k-tuer": ["tuer"] };
/** Halbe Breite von Schultern und Kopf (m) */
const BODY = 0.22, HEAD = 0.13;

/** Waagerechte Lage und Entfernung im Bild, dazu wie viel ein Meter dort ausmacht */
function seen({ position, target, fov }: RoomCamera, { x, y }: Plan) {
  const camera = new PerspectiveCamera(fov, 16 / 9), at = new Vector3(x * U, position[1], y * U);
  camera.position.set(...position); camera.lookAt(target[0], position[1], target[2]); camera.updateMatrixWorld();
  const far = -at.clone().applyMatrix4(camera.matrixWorldInverse).z;
  return { x: at.project(camera).x, far, metre: 1 / (far * camera.aspect * Math.tan((fov * Math.PI) / 360)) };
}
/** Verdeckt der Körper der vorderen das Gesicht der hinteren? */
function covers(view: RoomCamera, one: Plan, two: Plan): boolean {
  const [front, back] = [seen(view, one), seen(view, two)].sort((a, b) => a.far - b.far) as [ReturnType<typeof seen>, ReturnType<typeof seen>];
  return Math.abs(front.x - back.x) < BODY * front.metre + HEAD * back.metre;
}
const faults = (place: Plan) => Object.entries(WAYS).flatMap(([name, ways]) => {
  const view = cameras[name]!, spots: [string, Plan][] = [["Ankunft", arrival], ...ways.map((w): [string, Plan] => [w, goal(w)])];
  return [...(Math.abs(seen(view, place).x) > 0.9 ? [`${name}: Regina neben dem Bild`] : []), ...spots.filter(([, at]) => covers(view, place, at)).map(([spot]) => `${name}, ${spot}`)];
});

test("FA-E-83: Nach jeder Kreuzung im Kellerflügel sind Vitas und Reginas Gesicht frei, auch auf dem Weg zu Gängen und Eimern", () => {
  assert.deepEqual(faults(regina), []);
  assert.ok(faults({ x: 620, y: 1240 }).includes("k-4, muendung-links"), "der alte Platz fiele nicht auf");
});

test("FA-E-83: Im Kellerflügel steht niemand im anderen, weder bei der Ankunft noch wenn Vita zu Regina geht", () => {
  const apart = (a: Plan, b: Plan) => Math.hypot(a.x - b.x, a.y - b.y) * U;
  for (const [name, at, least] of [["Ankunft", arrival, 0.7], ["Vita bei Regina", regina.walkTo, 0.5], ...[...MOUTHS, ...BUCKETS, "tuer"].map((h) => [h, goal(h), 0.7])] as [string, Plan, number][]) assert.ok(apart(regina, at) >= least, `${name}: ${apart(regina, at).toFixed(2)} m`);
});

/** Ansichten, in denen der Bildrand Vita bei der Ankunft anschneidet */
const cropped = (views: Record<string, RoomCamera>, names = Object.keys(WAYS)) => names.filter((name) => { const { x, metre } = seen(views[name]!, arrival); return Math.abs(x) + BODY * metre > 0.95; });

test("FA-E-83: Nach jeder Kreuzung im Kellerflügel steht Vita ganz im Bild, der Rand schneidet sie nicht an", () => {
  assert.deepEqual(cropped(cameras), []);
  assert.deepEqual(cropped({ ...cameras, "k-3": { ...cameras["k-3"]!, target: [4.1, 1.45, 0] }, "k-4": { ...cameras["k-4"]!, target: [4.5, 0.8, 0] } }), ["k-3", "k-4"], "die alten Ansichten fielen nicht auf");
});

const night = loadGame(GAMES.kapitel3!), nightViews = night.worlds.get("kellerfluegel")!.cameras, NIGHT = ["k3-1", "k3-2", "k3-3", "k3-e2"];

test("FA-E-86: Auch auf dem Nachtweg steht Vita bei der Ankunft im Kellerflügel ganz im Bild, und kein Gang rutscht hinaus", () => {
  assert.deepEqual(Object.keys(nightViews).filter((name) => name.startsWith("k3-")).sort(), [...NIGHT].sort(), "eine Ansicht fehlt hier");
  assert.deepEqual(cropped(nightViews, NIGHT), []);
  for (const name of NIGHT) for (const way of MOUTHS) assert.ok(Math.abs(seen(nightViews[name]!, goal(way)).x) < 0.8, `${name}: ${way} am Rand`);
  const old: Record<string, RoomCamera> = { ...nightViews, "k3-1": { ...nightViews["k3-1"]!, position: [7.1, 2.4, 10.2], target: [4.2, 0.9, 0] }, "k3-e2": { ...nightViews["k3-e2"]!, target: [4.6, 0.9, 1] } };
  assert.deepEqual(cropped(old, NIGHT), ["k3-1", "k3-e2"], "die alten Ansichten fielen nicht auf");
});
