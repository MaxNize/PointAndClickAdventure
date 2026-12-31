// Halle: Licht und Kameras rechnen mit denselben Zahlen wie Hülle, Fenster und Graukästen. Was die Bilder nicht zeigen, wenn sich etwas verschiebt.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { BoxGeometry, DoubleSide, Mesh, MeshBasicMaterial, PerspectiveCamera, Raycaster, Vector3 } from "three";
import fenster from "../../assets-src/halle-fenster/index.ts";
import huelle from "../../assets-src/halle-huelle/index.ts";
import { FRONT, ROOM, WINDOW } from "../../assets-src/halle-huelle/measures.ts";
import { buildBvh } from "../../assets-src/kit/bvh.ts";
import { createKit } from "../../assets-src/kit/index.ts";
import { ROOT } from "../../tools/lib/alias.mjs";
import { GAMES } from "../../tools/lib/games.mjs";
import { playWay, readWays } from "../../tools/lib/ways.mjs";
import { createRoomDrives } from "./drives.ts";
import { loadGame } from "./loadGame.ts";
import type { Room3D } from "./schema.ts";
import { followed, standardView } from "./standardView.ts";

type V3 = [number, number, number];
type Lamp = { type: string; role?: string; with?: string; figures?: boolean; position: V3; target: V3 };
type Shot = { position: readonly number[]; target: readonly number[]; fov: number };
const read = (file: string) => JSON.parse(readFileSync(path.join(ROOT, "kapitel2", file), "utf8"));
const lights = read("world3d/halle/lights.json").lights as Record<string, Lamp>, cameras = read("world3d/halle/cameras.json").cameras as Record<string, Shot>;
const SUNS = ["sonne", "abendsonne", "mond"], RESERVE = ["sockellampe", "schwellenglut"];
const TIMES = ["zeit.s4w6", "zeit.s4w13", "k2.w13.nacht", "zeit.s5ferien", "zeit.s6w1", "zeit.s6w4", "k3.w4.nacht"];
const games = { kapitel2: loadGame(GAMES.kapitel2), kapitel3: loadGame(GAMES.kapitel3) }, world = games.kapitel2.worlds.get("halle")!;

/** Was in der Halle brennt, wenn diese Flags gelten */
function burning(chapter: keyof typeof games, names: string[]): (flags: Iterable<string>) => string[] {
  const { worlds, content } = games[chapter], drives = createRoomDrives(worlds.get("halle")!, content.rooms.get("halle")!.def);
  return (flags) => { drives.sync({ flags: new Set(flags), inventory: new Map() }, { snap: true }); return names.filter((name) => drives.lightLevel(name) > 0); };
}
/** Jeder Stand, in dem ein Weg des Kapitels in der Halle steht */
function visits(chapter: keyof typeof games): string[][] {
  const out: string[][] = [];
  for (const { way } of readWays(path.join(ROOT, chapter, "wege"))) playWay(games[chapter], way, ({ room, flags }) => { if (room === "halle") out.push([...flags]); });
  return out;
}
const everyMix = Array.from({ length: 2 ** TIMES.length }, (_, n) => ["kapitel2.begonnen", ...TIMES.filter((_, i) => n & (1 << i))]);

for (const chapter of ["kapitel2", "kapitel3"] as const) test(`FA-E-55: In der Halle scheint in jedem Spielstand von ${chapter} genau ein Stand der Sonne`, () => {
  const on = burning(chapter, SUNS), seen = new Set<string>(), walked = visits(chapter);
  assert.ok(walked.length > 10, `nur ${walked.length} Stände`);
  for (const flags of [...everyMix, ...walked]) assert.equal(on(flags).length, 1, `${on(flags).join(", ") || "keine"} bei ${flags.filter((f) => TIMES.includes(f)).join(", ") || "ohne Flag"}`);
  for (const flags of walked) seen.add(on(flags)[0]!);
  const wanted = chapter === "kapitel2" ? SUNS : ["abendsonne", "mond"]; // in Kapitel 3 führt kein Weg am Tag hierher
  assert.deepEqual([...seen].sort(), [...wanted].sort(), "die Wege zeigen andere Stände als gedacht");
});

test("FA-E-34: Die beiden Vorratslampen sind in Kapitel 2 nie an", () => {
  const on = burning("kapitel2", RESERVE);
  for (const name of RESERVE) assert.ok(lights[name], `${name} fehlt`);
  for (const flags of [[], ...everyMix, ...visits("kapitel2")]) assert.deepEqual(on(flags), [], flags.join(", "));
});

test("FA-E-55: Jede Lampe der Halle hat eine Rolle, außer einer Vorratslampe", () => {
  assert.deepEqual(Object.keys(lights).filter((name) => !lights[name]!.role), ["schwellenglut"]);
});

test("FA-E-34: Alle Stände der Sonne sind gleich weit von ihrem Ziel entfernt, sonst schneidet die Schattenkarte etwas weg", () => {
  assert.deepEqual(Object.keys(lights).filter((name) => name === "sonne" || lights[name]!.with === "sonne").sort(), [...SUNS].sort());
  const far = SUNS.map((name) => new Vector3(...lights[name]!.position).distanceTo(new Vector3(...lights[name]!.target)));
  for (const d of far) assert.ok(Math.abs(d - far[0]!) < 0.05, far.map((v) => v.toFixed(2)).join(", "));
});

const box = (size: readonly number[], at: Vector3, turn = 0, target = ""): Mesh => {
  const mesh = new Mesh(new BoxGeometry(size[0], size[1], size[2]), new MeshBasicMaterial({ side: DoubleSide }));
  mesh.position.copy(at); mesh.rotation.y = (turn * Math.PI) / 180; mesh.userData.target = target; mesh.updateMatrixWorld();
  return mesh;
};
/** Hülle und Fenster, soweit sie Schatten werfen */
async function shell(): Promise<Mesh[]> {
  const out: Mesh[] = [], add = async (asset: typeof huelle, place: (o: Awaited<ReturnType<typeof huelle.build>>) => void) => {
    const model = await asset.build(createKit(asset.id).kit);
    place(model); model.updateMatrixWorld(true);
    model.traverse((o) => { if (o instanceof Mesh && o.userData.castShadow !== false) out.push(Object.assign(new Mesh(o.geometry, new MeshBasicMaterial({ side: DoubleSide })), { matrixWorld: o.matrixWorld.clone(), matrixAutoUpdate: false })); });
  };
  await add(huelle, () => {});
  await add(fenster, (o) => { o.position.set(0, 0, WINDOW.z); o.rotation.y = Math.PI / 2; });
  return out;
}

test("FA-E-34: Der Mond trifft die Statue und nicht den Platz von Fides daneben", async () => {
  const casters = await shell(), { position, target } = lights.mond!, back = new Vector3(...position).sub(new Vector3(...target)).normalize();
  const share = (points: Vector3[]) => points.filter((p) => !new Raycaster(p, back, 0.02, 30).intersectObjects(casters, false).length).length / points.length;
  const column = (x: number, z: number, half: number, low: number, high: number) => [-half, 0, half].flatMap((dx) => Array.from({ length: 12 }, (_, i) => new Vector3(x + dx, low + ((high - low) * i) / 11, z)));
  const fides = games.kapitel2.content.rooms.get("halle")!.def.characters!.find(({ character }) => character.startsWith("fides"))!;
  const statue = share(column(7, 0.75, 0.25, 0.95, 2.7)), beside = share(column(fides.x / 200, fides.y / 200, 0.2, 0.1, 1.7));
  assert.ok(statue > 0.15, `Statue nur zu ${Math.round(statue * 100)} % im Mondlicht`);
  assert.equal(beside, 0, `Fides zu ${Math.round(beside * 100)} % im Mondlicht`);
});

/** Nahe und ferne Grenze der Schattenkarte einer Sonne (`features/light/rig.ts`) */
const NEAR = 1, FAR = 19;
const range = (to: number, step = 0.3) => Array.from({ length: Math.floor(to / step) }, (_, i) => 0.1 + i * step);
/** Punkte auf Boden, Rückwand und rechter Stirnwand */
const inside = (step: number) => [...range(ROOM.w, step).flatMap((x) => [...range(FRONT, step).map((z) => new Vector3(x, 0.02, z)), ...range(6, step).map((y) => new Vector3(x, y, 0.03))]), ...range(FRONT, step).flatMap((z) => range(6, step).map((y) => new Vector3(ROOM.w - 0.05, y, z)))];
/** Feines Raster gegen schmale Striche. Näher als `SPARE` an der nahen Grenze zeigt das Bild schon Licht, wo rechnerisch noch Schatten ist. */
const FINE = 0.05, SPARE = 0.09;
/** Alle Dreiecke in einem Suchbaum */
function solidOf(meshes: Mesh[]): ReturnType<typeof buildBvh> {
  const corners = ({ geometry: g, matrixWorld }: Mesh) => { const at = g.getAttribute("position"); return Array.from({ length: g.index?.count ?? at.count }, (_, i) => new Vector3().fromBufferAttribute(at, g.index?.getX(i) ?? i).applyMatrix4(matrixWorld).toArray()).flat(); };
  return buildBvh(Float64Array.from(meshes.flatMap(corners)));
}
test("FA-E-34: Kein Stand der Sonne scheint durch Wände, die Schattenkarte fasst Wände und Ecken", async () => {
  const solid = solidOf(await shell());
  for (const name of SUNS) {
    const from = new Vector3(...lights[name]!.position), way = new Vector3(...lights[name]!.target).sub(from).normalize();
    const leaks = (step: number, leaky: (depth: number, hit: (far: number) => boolean) => boolean) => inside(step).filter((p) => {
      const depth = p.clone().sub(from).dot(way), q = p.clone().addScaledVector(way, -0.03), hit = (far: number) => solid.hit(q.x, q.y, q.z, -way.x, -way.y, -way.z, far);
      return leaky(depth, hit) && hit(40);
    }).map((p) => p.toArray().map((n) => n.toFixed(2)).join("/"));
    assert.deepEqual(leaks(0.3, (depth) => depth > FAR), [], `${name}: hinter der fernen Grenze`);
    const near = leaks(FINE, (depth, hit) => !hit(depth - NEAR - SPARE));
    assert.equal(near.length, 0, `${name}: ${near.length} Punkte an der nahen Grenze, etwa ${near[0]}`);
  }
});

/** Kästen des Raums. `parts`: geschaltete Teile, die in diesem Stand zu sehen sind */
const boxesWith = (room: Room3D, parts: string[]): Mesh[] => room.assets.flatMap(({ at = [0, 0], elevation = 0, grey = [] }) => grey.filter(({ part }) => !part || parts.includes(part))
  .map(({ box: size, at: [x, y, z], turn = 0, hotspot = "" }) => box(size, new Vector3(at[0] / 200 + x, elevation + y, at[1] / 200 + z), turn, hotspot)));
/** Anteil der Vorderseiten eines Ziels, die im Bild liegen und frei sind */
function free(shot: Shot, boxes: Mesh[], target: string): number {
  const camera = new PerspectiveCamera(shot.fov, 16 / 9), eye = new Vector3(...shot.position);
  camera.position.copy(eye); camera.lookAt(new Vector3(...shot.target)); camera.updateMatrixWorld();
  const own = boxes.filter((b) => b.userData.target === target), steps = [-0.45, -0.15, 0.15, 0.45], tried = own.flatMap((b) => { const { width, height, depth } = (b.geometry as BoxGeometry).parameters; return steps.flatMap((x) => steps.map((y) => b.localToWorld(new Vector3(width > depth ? x * width : 0, y * height, width > depth ? 0 : x * depth)))); });
  const seen = tried.filter((p) => {
    const q = p.clone().project(camera);
    return Math.abs(q.x) < 1 && Math.abs(q.y) < 1 && new Raycaster(eye, p.clone().sub(eye).normalize()).intersectObjects(boxes, false)[0]?.object.userData.target === target;
  });
  return seen.length / Math.max(1, tried.length);
}
const PARTS = ["halle-eimer-steht", "halle-bueste-gerade", "halle-tuer-zu"], boxes = boxesWith(world, PARTS);

test("FA-E-37: Die Ansicht der Runde zeigt Hahn, Eimer, Büste und Kellertür zugleich und frei", () => {
  for (const id of ["hotspot-hahn", "hotspot-eimer", "hotspot-bueste", "hotspot-kellertuer"]) assert.ok(free(cameras.runde!, boxes, id) > 0.5, `${id}: ${free(cameras.runde!, boxes, id)}`);
});

test("FA-E-31: Die beiden Ansichten an der Statue zeigen Statue und Flugblatt frei", () => {
  for (const name of ["vor-der-statue", "treffpunkt"]) for (const id of ["hotspot-statue", "hotspot-flugblatt"]) assert.ok(free(cameras[name]!, boxes, id) > 0.7, `${name}, ${id}: ${free(cameras[name]!, boxes, id)}`);
});

test("FA-E-31: Aus der Standardkamera liegt jedes Klickziel frei, wenn Vita davor, links oder rechts steht", () => {
  const view = standardView(world);
  for (const id of Object.keys(world.hotspots)) {
    const best = Math.max(...[[300, 1000], [1400, 1000], [2500, 1000]].map((at) => free({ ...followed(view, at as [number, number]), fov: view.fov }, boxes, id)));
    assert.ok(best > 0.5, `${id}: ${best}`);
  }
});
