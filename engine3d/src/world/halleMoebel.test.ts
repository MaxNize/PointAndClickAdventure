// Möbel der Halle, so wie sie gebaut sind und in base.json stehen: Wege bleiben frei, die Kellertür zeigt ihre drei Stellungen, der Gang
// hinter der Treppe ist dicht, der Posttisch frei zu sehen, Flammen brennen nur am Abend.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { Box3, DoubleSide, MathUtils, Mesh, MeshBasicMaterial, type Object3D, PerspectiveCamera, Raycaster, Vector3 } from "three";
import bank from "../../assets-src/halle-bank/index.ts";
import kellertuer from "../../assets-src/halle-kellertuer/index.ts";
import { CELLAR, ROOM, STAIR } from "../../assets-src/halle-huelle/measures.ts";
import lampen from "../../assets-src/halle-lampen/index.ts";
import { DOOR_LAMP, SCONCES } from "../../assets-src/halle-lampen/measures.ts";
import posttisch from "../../assets-src/halle-posttisch/index.ts";
import treppe from "../../assets-src/halle-treppe/index.ts";
import vordergrund from "../../assets-src/halle-vordergrund/index.ts";
import { buildBvh } from "../../assets-src/kit/bvh.ts";
import { createKit } from "../../assets-src/kit/index.ts";
import { ROOT } from "../../tools/lib/alias.mjs";
import { GAMES } from "../../tools/lib/games.mjs";
import { playWay, readWays } from "../../tools/lib/ways.mjs";
import { createRoomDrives } from "./drives.ts";
import { loadGame } from "./loadGame.ts";
import { ASPECT, followed, standardView } from "./standardView.ts";

type XY = { x: number; y: number };
const FURNITURE = [kellertuer, treppe, posttisch, lampen, bank, vordergrund], game = loadGame(GAMES.kapitel2), world = game.worlds.get("halle")!, room = game.content.rooms.get("halle")!.def;
const read = (file: string) => JSON.parse(readFileSync(path.join(ROOT, "kapitel2", file), "utf8"));

/** Baut ein Möbel und stellt es an seinen Platz */
async function placed(asset: typeof kellertuer): Promise<Object3D> {
  const model = await asset.build(createKit(asset.id).kit), { at = [0, 0], elevation = 0, rotationY = 0 } = world.assets.find(({ id }) => id === asset.id)!;
  model.position.set(at[0] / 200, elevation, at[1] / 200); model.rotation.y = MathUtils.degToRad(rotationY); model.updateMatrixWorld(true);
  return model;
}
const models = new Map(await Promise.all(FURNITURE.map(async (asset) => [asset.id, await placed(asset)] as const)));
/** Alles, was man sieht, ohne Klickkörper und ohne die Teile in `hidden` */
function visible(model: Object3D, hidden: string[] = []): Mesh[] {
  const out: Mesh[] = [];
  const visit = (o: Object3D): void => {
    if (o.name.startsWith("hotspot:") || hidden.includes(o.name)) return;
    if (o instanceof Mesh) out.push(Object.assign(new Mesh(o.geometry, new MeshBasicMaterial({ side: DoubleSide })), { matrixWorld: o.matrixWorld.clone(), matrixAutoUpdate: false }));
    o.children.forEach(visit);
  };
  visit(model);
  return out;
}
/** Alle Dreiecke in einem Suchbaum: Der Wegetest fragt hunderttausendfach, three prüfte jedes Mal jedes Dreieck */
function solidOf(meshes: Mesh[]): ReturnType<typeof buildBvh> {
  const tri: number[] = [], p = new Vector3();
  for (const { geometry: g, matrixWorld } of meshes) { const at = g.getAttribute("position"), count = g.index?.count ?? at.count; for (let i = 0; i < count; i++) tri.push(...p.fromBufferAttribute(at, g.index?.getX(i) ?? i).applyMatrix4(matrixWorld).toArray()); }
  return buildBvh(Float64Array.from(tri));
}
const drivesFor = (flags: Iterable<string>) => { const d = createRoomDrives(world, room); d.sync({ flags: new Set(flags), inventory: new Map() }, { snap: true }); d.update(0); return d; };
const shows = (flags: Iterable<string>) => { const { shown } = drivesFor(flags); return ["halle-tuer-zu", "halle-tuer-offen", "halle-spalt"].filter((name) => (shown.get(`part:${name}`) ?? 1) > 0); };

test("FA-E-71: Rundenweg, Laufziele und die ganze begehbare Fläche der Halle bleiben frei von Möbeln", () => {
  const solid = solidOf([...models.values()].flatMap((m) => visible(m, ["part:halle-tuer-offen"]))), SHOULDER = 0.2, blocked = new Set<string>();
  const bump = ({ x, y }: XY, label: string) => {
    for (const high of [0.12, 0.6, 1.1, 1.6]) for (let i = 0; i < 12; i++) {
      const a = (i / 12) * 2 * Math.PI;
      if (solid.hit(x / 200, high, y / 200, Math.cos(a), 0, Math.sin(a), SHOULDER)) blocked.add(`${label} bei ${Math.round(x)}/${Math.round(y)}`);
    }
  };
  const round = read("content/rounds/r06-runde.json").path as XY[];
  round.slice(1).forEach((to, i) => { const from = round[i]!; for (let t = 0; t <= 1; t += 0.05) bump({ x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t }, "Runde"); });
  for (const [id, { walkTo }] of Object.entries(room.hotspots ?? {})) bump(walkTo, id);
  for (const [id, spawn] of Object.entries(room.spawns)) bump(spawn, id);
  const [xs, ys] = [0, 1].map((k) => room.walkable!.outer.map((p) => p[k]!)) as [number[], number[]];
  for (let x = Math.min(...xs); x <= Math.max(...xs); x += 35) for (let y = Math.min(...ys); y <= Math.max(...ys); y += 35) bump({ x, y }, "Boden");
  assert.deepEqual([...blocked], []);
});

test("FA-E-32: Die Kellertür ist zu, im Spalt liegt der Keil und das Blatt ist gedreht, ganz offen steht sie in Kapitel 2 nie", () => {
  const model = models.get("halle-kellertuer")!, turn = (flags: string[]) => MathUtils.radToDeg(drivesFor(flags).offsets.get("pivot:halle-kellertuer-blatt")?.ry ?? 0);
  for (const node of ["part:halle-tuer-zu", "part:halle-tuer-offen", "part:halle-spalt", "pivot:halle-kellertuer-blatt"]) assert.ok(model.getObjectByName(node), `${node} fehlt`);
  assert.deepEqual(shows(["kapitel2.begonnen", "zeit.s4w1"]), ["halle-tuer-zu"]);
  assert.equal(turn(["kapitel2.begonnen", "zeit.s4w1"]), 0);
  for (const flag of ["k2.r06.runde", "k2.r06.geloest"]) {
    const flags = ["kapitel2.begonnen", "zeit.s4w6", flag];
    assert.deepEqual(shows(flags), ["halle-tuer-zu", "halle-spalt"], flag);
    assert.ok(turn(flags) > 3, `Blatt nur ${turn(flags)} Grad offen`);
  }
  let count = 0;
  for (const { way } of readWays(path.join(ROOT, "kapitel2/wege"))) playWay(game, way, ({ room: id, flags }) => { if (id === "halle") { count++; const now = shows(flags); assert.ok(now.includes("halle-tuer-zu") && !now.includes("halle-tuer-offen"), now.join(", ")); } });
  assert.ok(count > 10, `nur ${count} Stände`);
});

test("FA-E-37: In der Ansicht der Runde sieht man den Spalt der Kellertür, geschlossen ist sie dicht", () => {
  const model = models.get("halle-kellertuer")!, leaf = model.getObjectByName("pivot:halle-kellertuer-blatt")!, eye = new Vector3(...(world.cameras.runde!.position as [number, number, number]));
  /** Blicke auf die Öffnung, die hinter der Wandfläche enden */
  const deep = (turn: number): number => {
    leaf.rotation.y = MathUtils.degToRad(turn); model.updateMatrixWorld(true);
    const solid = visible(model, ["part:halle-tuer-offen", "part:halle-spalt"]);
    let count = 0;
    for (let y = 0.3; y < CELLAR.top - 0.1; y += 0.2) for (let z = CELLAR.z - CELLAR.half; z <= CELLAR.z + CELLAR.half; z += 0.01) {
      const [hit] = new Raycaster(eye, new Vector3(0, y, z).sub(eye).normalize()).intersectObjects(solid, false);
      if (!hit || hit.point.x < -0.05) count++;
    }
    return count;
  };
  const motion = world.motions["kellertuer-spalt"] as { b: { ry: number } }, open = deep(motion.b.ry), shut = deep(0);
  assert.equal(shut, 0, `geschlossen gehen ${shut} Blicke hindurch`);
  assert.ok(open > 40, `im Spalt nur ${open} Blicke`);
});

test("FA-E-32: Das offene Blatt lässt die Fläche vor der Schwelle frei", () => {
  const model = models.get("halle-kellertuer")!, solid = visible(model, ["part:halle-tuer-zu", "part:halle-spalt"]);
  for (let x = 0.95; x <= 2.05; x += 0.1) for (let z = CELLAR.z - 0.55; z <= CELLAR.z + 0.55; z += 0.1) assert.equal(new Raycaster(new Vector3(x, 2.6, z), new Vector3(0, -1, 0), 0, 2.59).intersectObjects(solid, false).length, 0, `${x.toFixed(2)}/${z.toFixed(2)}`);
});

test("FA-E-32: Durch den Treppenbogen sieht man überall den Gang von innen, nirgends ins Leere", () => {
  const model = models.get("halle-treppe")!, solid = visible(model), view = standardView(world), missed: string[] = [];
  for (const m of solid) (m.material as MeshBasicMaterial).side = 0; // nur Vorderseiten, sonst zählte eine verkehrt herum gebaute Wand mit
  const eyes = [[2450, 1000], [2600, 1250], [1400, 1000]].map((at) => new Vector3(...followed(view, at as [number, number]).position)).concat(new Vector3(9, 1.7, 6.25), new Vector3(12.5, 1.7, 7.4), new Vector3(12.5, 1.7, 5));
  for (const eye of eyes) for (let y = 0.1; y < STAIR.spring + STAIR.half - 0.05; y += 0.15) for (let u = -0.8; u <= 0.8; u += 0.1) {
    if (y > STAIR.spring && Math.hypot(u, y - STAIR.spring) > STAIR.half - 0.05) continue;
    const through = new Vector3(ROOM.w + 0.02, y, STAIR.z + u);
    if (!new Raycaster(eye, through.clone().sub(eye).normalize()).intersectObjects(solid, false).length) missed.push(`${eye.x.toFixed(1)}: ${y.toFixed(2)}/${u.toFixed(1)}`);
  }
  assert.deepEqual(missed, []);
});

/** Blick aus der Standardkamera, wenn Vita bei `at` steht */
function shot(at: [number, number]): PerspectiveCamera {
  const view = standardView(world), { position, target } = followed(view, at), camera = new PerspectiveCamera(view.fov, ASPECT);
  camera.position.set(...position); camera.lookAt(new Vector3(...target)); camera.updateMatrixWorld();
  return camera;
}

test("FA-E-31: Der Posttisch ist frei zu sehen, wenn Vita rechts steht, kein anderes Möbel steht davor", () => {
  const table = visible(models.get("halle-posttisch")!), others = [...models].filter(([id]) => id !== "halle-posttisch").flatMap(([, m]) => visible(m, ["part:halle-tuer-offen"]));
  const space = new Box3(); for (const m of table) space.union(new Box3().setFromBufferAttribute(m.geometry.getAttribute("position") as never).applyMatrix4(m.matrixWorld));
  const camera = shot([2500, 1000]), eye = camera.position, size = space.getSize(new Vector3()), near = (ray: Raycaster, meshes: Mesh[]) => ray.intersectObjects(meshes, false)[0]?.distance ?? Infinity;
  /** Blicke auf ein dichtes Gitter im Kasten des Tischs, nur die, die ihn auch treffen */
  const looks = [0.2, 0.8].flatMap((x) => Array.from({ length: 25 * 25 }, (_, n) => new Vector3(x, (n % 25) / 24, Math.floor(n / 25) / 24).multiply(size).add(space.min)))
    .map((p) => { const ray = new Raycaster(eye, p.clone().sub(eye).normalize()); return { ray, on: near(ray, table), q: p.project(camera) }; }).filter(({ on }) => on < Infinity);
  const inside = looks.filter(({ q }) => Math.max(Math.abs(q.x), Math.abs(q.y)) < 1), free = inside.filter(({ ray, on }) => near(ray, others) > on);
  assert.ok(looks.length > 500, `nur ${looks.length} Blicke auf den Tisch`);
  assert.ok(free.length / looks.length > 0.95, `nur ${Math.round((free.length / looks.length) * 100)} % frei, ${looks.length - inside.length} Blicke außerhalb des Bilds`);
});

test("FA-E-31: Die Pfeiler vorn rahmen das Bild, wenn Vita ganz außen steht, und verdecken nie ein Klickziel", () => {
  const piers = visible(models.get("halle-vordergrund")!), targets = [...models.values()].flatMap((m) => { const out: Vector3[] = []; m.traverse((o) => { if (o.name.startsWith("hotspot:")) { const b = new Box3().setFromObject(o); for (const t of [0.1, 0.5, 0.9]) for (const u of [0.1, 0.5, 0.9]) out.push(new Vector3((b.min.x + b.max.x) / 2, b.min.y + (b.max.y - b.min.y) * t, b.min.z + (b.max.z - b.min.z) * u)); } }); return out; });
  assert.equal(targets.length, 27);
  for (const [x, side] of [[170, -1], [2620, 1]] as const) {
    const camera = shot([x, 1000]), edge = (share: number) => [0.3, 0.5, 0.7].filter((v) => new Raycaster(camera.position, new Vector3(side * share, v * 2 - 1, 0.5).unproject(camera).sub(camera.position).normalize()).intersectObjects(piers, false).length > 0).length;
    assert.equal(edge(0.97), 3, `bei ${x} fehlt der Pfeiler am Bildrand`);
    assert.equal(edge(0.8), 0, `bei ${x} reicht der Pfeiler zu weit ins Bild`);
  }
  for (const at of [170, 1400, 2620]) { const eye = shot([at, 1000]).position; for (const p of targets) { const d = p.distanceTo(eye); assert.ok(!new Raycaster(eye, p.clone().sub(eye).normalize(), 0, d).intersectObjects(piers, false).length, `von ${at} aus steht ein Pfeiler vor ${p.toArray().map((v) => v.toFixed(1)).join("/")}`); } }
});

test("FA-E-34: Flammen brennen genau am Abend, und jede sitzt an ihrer Lampe", () => {
  const burns = (flags: Iterable<string>) => (drivesFor(flags).shown.get("part:halle-flammen") ?? 1) > 0, seen = new Set<string>();
  for (const { way } of readWays(path.join(ROOT, "kapitel2/wege"))) playWay(game, way, ({ room: id, flags }) => { if (id === "halle") { const evening = [...flags].includes("zeit.s4w6"); assert.equal(burns(flags), evening, [...flags].filter((f) => f.startsWith("zeit.")).join(", ")); seen.add(evening ? "Abend" : "sonst"); } });
  assert.deepEqual([...seen].sort(), ["Abend", "sonst"]);
  const { lights } = read("world3d/halle/lights.json") as { lights: Record<string, { position: number[] }> }, flames = visible(models.get("halle-lampen")!.getObjectByName("part:halle-flammen")!, ["pivot:halle-kerzenschein"]);
  const places: [string, readonly number[]][] = [["tuerlampe", DOOR_LAMP], ["lampenschein", DOOR_LAMP], ["leuchter-1", SCONCES[0]!], ["leuchter-2", SCONCES[1]!]];
  for (const [name, at] of places) {
    assert.deepEqual(lights[name]!.position, [...at], name);
    const box = new Box3(), p = new Vector3(), here = new Vector3(...(at as [number, number, number]));
    for (const m of flames) { const points = m.geometry.getAttribute("position"); for (let i = 0; i < points.count; i++) if (p.fromBufferAttribute(points, i).applyMatrix4(m.matrixWorld).distanceTo(here) < 0.4) box.expandByPoint(p); }
    assert.ok(!box.isEmpty() && box.getCenter(new Vector3()).distanceTo(here) < 0.03, `${name}: Flamme sitzt bei ${box.getCenter(new Vector3()).toArray().map((v) => v.toFixed(2)).join("/")}`);
  }
});

test("FA-E-32: Der Brief an Salus liegt nur da, solange er im Text vorkommt", () => {
  const lies = (flags: string[]) => (drivesFor(flags).shown.get("part:halle-brief-salus") ?? 1) > 0;
  assert.ok(models.get("halle-posttisch")!.getObjectByName("part:halle-brief-salus"));
  assert.ok(lies(["kapitel2.begonnen", "zeit.s4w1"]) && lies(["kapitel2.begonnen", "zeit.s4w1", "k2.halle.post"]));
  assert.ok(!lies(["kapitel2.begonnen", "zeit.s4w1", "rettung.salus"]) && !lies(["kapitel2.begonnen", "zeit.s4w6"]));
});
