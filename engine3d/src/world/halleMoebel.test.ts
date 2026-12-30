// Möbel der Halle, so wie sie gebaut sind und in base.json stehen: Wege bleiben frei, die Kellertür zeigt ihre drei Stellungen, der Gang
// hinter der Treppe ist dicht.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { DoubleSide, MathUtils, Mesh, MeshBasicMaterial, type Object3D, Raycaster, Vector3 } from "three";
import kellertuer from "../../assets-src/halle-kellertuer/index.ts";
import { CELLAR, ROOM, STAIR } from "../../assets-src/halle-huelle/measures.ts";
import treppe from "../../assets-src/halle-treppe/index.ts";
import { createKit } from "../../assets-src/kit/index.ts";
import { ROOT } from "../../tools/lib/alias.mjs";
import { GAMES } from "../../tools/lib/games.mjs";
import { playWay, readWays } from "../../tools/lib/ways.mjs";
import { createRoomDrives } from "./drives.ts";
import { loadGame } from "./loadGame.ts";
import { followed, standardView } from "./standardView.ts";

type XY = { x: number; y: number };
const FURNITURE = [kellertuer, treppe], game = loadGame(GAMES.kapitel2), world = game.worlds.get("halle")!, room = game.content.rooms.get("halle")!.def;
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
const drivesFor = (flags: Iterable<string>) => { const d = createRoomDrives(world, room); d.sync({ flags: new Set(flags), inventory: new Map() }, { snap: true }); d.update(0); return d; };
const shows = (flags: Iterable<string>) => { const { shown } = drivesFor(flags); return ["halle-tuer-zu", "halle-tuer-offen", "halle-spalt"].filter((name) => (shown.get(`part:${name}`) ?? 1) > 0); };

test("FA-E-71: Rundenweg, Laufziele und die ganze begehbare Fläche der Halle bleiben frei von Möbeln", () => {
  const solid = [...models.values()].flatMap((m) => visible(m, ["part:halle-tuer-offen"])), SHOULDER = 0.2, blocked = new Set<string>();
  const bump = ({ x, y }: XY, label: string) => {
    for (const high of [0.12, 0.6, 1.1, 1.6]) for (let i = 0; i < 12; i++) {
      const a = (i / 12) * 2 * Math.PI;
      if (new Raycaster(new Vector3(x / 200, high, y / 200), new Vector3(Math.cos(a), 0, Math.sin(a)), 0, SHOULDER).intersectObjects(solid, false).length) blocked.add(`${label} bei ${Math.round(x)}/${Math.round(y)}`);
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
