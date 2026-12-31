// Was man im Labor sieht: jedes Klickziel, die Griffe am Becken, den Grund mit den Heften und die leere Wand der Schattenbilder.
// Baut die Modelle aus `assets-src` und schickt Strahlen aus den Kameras. Ohne Browser.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { Box3, type Mesh, type Object3D, PerspectiveCamera, Raycaster, Vector2, Vector3 } from "three";
import type { Condition } from "@engine/core/schema/index.ts";
import { evalCondition } from "@engine/core/state/conditions.ts";
import type { AssetDef } from "../../assets-src/kit/types.ts";
import { createKit } from "../../assets-src/kit/index.ts";
import { ROOT } from "../../tools/lib/alias.mjs";
import { GAMES } from "../../tools/lib/games.mjs";
import { loadGame } from "./loadGame.ts";

const game = loadGame(GAMES.kapitel3), room = game.worlds.get("kellerraum")!, { hotspots = {} } = game.content.rooms.get("kellerraum")!.def;
const METALS = ["silber", "zinn", "messing", "kupfer", "eisen", "blei"], EVENING = ["zeit.s6w2", "k3.r01.licht"];
type View = { position: readonly number[]; target: readonly number[]; fov?: number };
type Thing = { mesh: Mesh; hotspot?: string; asset: string };

/** Alle Modelle des Raums an ihrem Ort. Der Schlamm bleibt weg, er liegt am Ende unter der Bodenplatte. */
const things = (async () => {
  const out: Thing[] = [];
  for (const { id, at } of room.assets) {
    const made = (await import(`../../assets-src/${id}/index.ts`)) as { default: AssetDef }, root: Object3D = await made.default.build(createKit(id).kit), [x, z] = at as readonly [number, number];
    root.position.set(x / 200, 0, z / 200); root.updateMatrixWorld(true);
    root.getObjectByName("pivot:schlamm-1")?.removeFromParent();
    root.traverse((o) => { if ((o as Mesh).isMesh) out.push({ mesh: o as Mesh, asset: id, ...(o.name.startsWith("hotspot:") && { hotspot: o.name.slice(8) }) }); });
  }
  return out;
})();
const holds = (when: Condition | undefined, flags: readonly string[]) => !when || evalCondition(when, { flags: new Set(flags), inventory: new Map(), counters: new Map() } as never);
function eye({ position, target, fov = 34 }: View, dx = 0): PerspectiveCamera {
  const c = new PerspectiveCamera(fov, 16 / 9, 0.1, 40);
  c.position.set(position[0]! + dx, position[1]!, position[2]!); c.lookAt(target[0]! + dx, target[1]!, target[2]!); c.updateMatrixWorld(true);
  return c;
}
const inFrame = (c: PerspectiveCamera, p: Vector3) => { const v = p.clone().project(c); return Math.abs(v.x) <= 1 && Math.abs(v.y) <= 1; };
/** Das Erste auf dem Weg von der Kamera zu `p` */
function first(c: PerspectiveCamera, p: Vector3, among: readonly Thing[]) {
  const ray = new Raycaster(); ray.setFromCamera(new Vector2(...p.clone().project(c).toArray().slice(0, 2)), c);
  const [hit] = ray.intersectObjects(among.map((t) => t.mesh), false);
  return hit && { ...among.find((t) => t.mesh === hit.object)!, point: hit.point };
}
const boxOf = (all: readonly Thing[], id: string) => all.filter((t) => t.hotspot === id).reduce((b, t) => b.union(new Box3().setFromObject(t.mesh, true)), new Box3());
/** Punkte auf der Vorderseite eines Kastens */
const front = (b: Box3): Vector3[] => [0.2, 0.5, 0.8].flatMap((u) => [0.2, 0.5, 0.8].map((v) => new Vector3(b.min.x + (b.max.x - b.min.x) * u, b.min.y + (b.max.y - b.min.y) * v, b.max.z)));
/** Trifft ein Strahl das Ziel, bevor ein anderes Modell oder Ziel kommt? */
const clickable = (c: PerspectiveCamera, id: string, all: readonly Thing[], active: ReadonlySet<string>) => {
  const own = all.find((t) => t.hotspot === id)!.asset, among = all.filter((t) => (t.hotspot ? active.has(t.hotspot) : t.asset !== own));
  return front(boxOf(all, id)).some((p) => inFrame(c, p) && first(c, p, among)?.hotspot === id);
};

test("FA-E-31: Jedes Klickziel ist aus der Standardkamera zu treffen, in jedem Lichtzustand", async () => {
  const all = await things, { follow, ...view } = room.cameras.standard as View & { follow: { center: number; deadZone: number; factor: number } };
  // Vita ganz links, in der Mitte und ganz rechts
  const eyes = [0.9, 4, 7.2].map((x) => { const d = x - follow.center; return eye(view, Math.sign(d) * Math.max(0, Math.abs(d) - follow.deadZone) * follow.factor); });
  for (const flags of [["zeit.s5ferien"], ["zeit.s6w2"], [...EVENING, "k3.r01.geloest"]]) {
    const active = new Set(Object.entries(hotspots).flatMap(([id, h]) => (holds(h.visibleIf, flags) ? [id] : [])));
    // Den Grund sieht man von hier nicht, dafür gibt es die nahe Ansicht
    const hidden = [...active].filter((id) => id !== "hotspot-hefte" && !eyes.some((c) => clickable(c, id, all, active)));
    assert.deepEqual(hidden, [], flags.join(" "));
  }
});
test("FA-E-37: Die nahe Ansicht zeigt alle sechs Griffe und Vita an beiden Plätzen", async () => {
  const all = await things, c = eye(room.cameras.becken!), active = new Set(METALS.map((m) => `hotspot-${m}`));
  for (const id of active) assert.ok(clickable(c, id, all, active), id);
  for (const id of ["hotspot-kupfer", "hotspot-silber"]) { const { x, y } = hotspots[id]!.walkTo!; for (const h of [0.05, 1.6]) assert.ok(inFrame(c, new Vector3(x / 200, h, y / 200)), `Vita bei ${id}, Höhe ${h}`); }
});
test("FA-E-37: Beim Leeren schneidet die Kamera auf den Grund, dort liegen die Hefte frei", async () => {
  const all = await things, c = eye(room.cameras["becken-grund"]!), books = all.filter((t) => t.asset === "kellerraum-hefte" && !t.hotspot), solid = all.filter((t) => !t.hotspot);
  const middle = books.reduce((b, t) => b.union(new Box3().setFromObject(t.mesh, true)), new Box3()).getCenter(new Vector3());
  assert.equal(first(c, middle, solid)?.asset, "kellerraum-hefte");
  for (const id of ["s6w2-leer", "s6w2-splitter"]) {
    const { shots, back } = room.scenes![id]!;
    assert.deepEqual([shots.map(({ how, path }) => [how, path]), back], [[["schnitt", "becken-grund"]], 0], id);
    assert.ok(JSON.stringify(game.content.cutscenes.get(id)).includes('"k3.r01.geloest"},{"type":"wait"'), `${id}: Das Bild bekommt keine Zeit`);
  }
});
test("FA-E-41: Nach dem Leeren sind die Hefte aus der nahen Ansicht zu treffen, bis sie gelesen sind", async () => {
  const all = await things, flags = [...EVENING, "k3.r01.geloest"], active = new Set(Object.entries(hotspots).flatMap(([id, h]) => (holds(h.visibleIf, flags) ? [id] : [])));
  const near = Object.entries(room.cameras).filter(([, c]) => c.near && holds(c.near.when, flags) && c.near.at?.includes("hotspot-hefte"));
  assert.equal(near.length, 1);
  for (const [name, camera] of near) assert.ok(clickable(eye(camera), "hotspot-hefte", all, active), name);
});
test("FA-E-79: Vor der Fläche der Schattenbilder steht und hängt nichts", async () => {
  const all = (await things).filter((t) => !t.hotspot), c = eye(room.cameras.wand!), { position: [x, y], size: [w, h] } = room.epilogs!["schattenbild-1"]!;
  for (let i = 0; i <= 8; i++) for (let k = 0; k <= 5; k++) {
    const hit = first(c, new Vector3(x + w * (i / 8 - 0.5), y + h * (k / 5 - 0.5), 0), all);
    assert.ok(hit?.asset === "kellerraum-huelle" && Math.abs(hit.point.z) < 0.03, `${hit?.asset} bei ${i}/${k}`);
  }
});
test("FA-E-34: Erst hält Vita den Leuchtstein, 3,5 s später geht das Licht mit seinen Schatten an", () => {
  const [step] = game.content.cutscenes.get("s6w2-licht")!.steps as unknown as { else: { type: string; flag?: string; ms?: number }[] }[], [take, wait, light] = step!.else;
  assert.deepEqual([take!.flag, wait!.ms! >= 3500, light!.flag], ["k3.r01.stein", true, "k3.r01.licht"]);
  const flags = ["zeit.s6w2", "k3.r01.stein"], lit = (name: string, f: string[]) => holds(room.signals![name]!.when, f), { held } = room.gives!.leuchtstein as { held: Condition };
  assert.deepEqual([holds(held, flags), lit("stein-hand", flags), lit("stein", flags), lit("stein", EVENING), holds(held, EVENING)], [true, true, false, true, true]);
});
test("FA-E-55: Die Stimmungen des Labors ändern Helligkeit und Kontrast, aber keine Farbe", () => {
  const moods = Object.entries((JSON.parse(fs.readFileSync(path.join(ROOT, "kapitel3/world3d/effekte/stimmungen.json"), "utf8")) as { moods: Record<string, object> }).moods).filter(([name]) => name.startsWith("labor-"));
  assert.ok(moods.length > 0, "Keine Stimmung des Labors gefunden");
  for (const [name, mood] of moods) assert.deepEqual(Object.keys(mood).sort(), ["contrast", "exposure"], name);
});
