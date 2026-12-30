// Was man im Ausgang (Raum `rampe`) sieht: jedes Klickziel, glatte Wände ohne Versteck, die Mauer im Seitengang und von draußen eine Fassade
// ohne Loch. Baut die Modelle aus `assets-src` und schickt Strahlen aus den Kameras, ohne Browser.
import assert from "node:assert/strict";
import test from "node:test";
import { Box3, type Mesh, type Object3D, PerspectiveCamera, Raycaster, Vector2, Vector3 } from "three";
import { evalCondition } from "@engine/core/state/conditions.ts";
import type { AssetDef } from "../../assets-src/kit/types.ts";
import { createKit } from "../../assets-src/kit/index.ts";
import { HINGE } from "../../assets-src/rampe-tor/index.ts";
import { GATE, PASSAGE, ROOM } from "../../assets-src/rampe-huelle/plan.ts";
import { GAMES } from "../../tools/lib/games.mjs";
import { loadGame } from "./loadGame.ts";
import { followed, viewAt } from "./standardView.ts";

const { content, worlds } = loadGame(GAMES.kapitel3), room = worlds.get("rampe")!, { hotspots = {} } = content.rooms.get("rampe")!.def;
type Thing = { mesh: Mesh; asset: string; part: string; hotspot?: string };
type View = { position: readonly number[]; target: readonly number[]; fov?: number };
type V2 = readonly [number, number];

const partOf = (o: Object3D | null): string => (o ? (/^part:/.test(o.name) ? o.name : partOf(o.parent)) : "");
/** Alle Modelle an ihrem Ort, das Tor zu oder ganz offen */
async function build(open: boolean): Promise<Thing[]> {
  const out: Thing[] = [];
  for (const { id, at, elevation = 0, rotationY = 0 } of room.assets) {
    const made = (await import(`../../assets-src/${id}/index.ts`)) as { default: AssetDef }, root: Object3D = await made.default.build(createKit(id).kit), [x, z] = at as V2;
    root.position.set(x / 200, elevation, z / 200);
    root.rotation.y = (rotationY * Math.PI) / 180;
    for (const { type, node, b } of Object.values(room.motions ?? {}) as { type: string; node: string; b: { ry?: number } }[]) if (open && type === "pose") { const pivot = root.getObjectByName(node); if (pivot) pivot.rotation.y = ((b.ry ?? 0) * Math.PI) / 180; }
    root.updateMatrixWorld(true);
    root.traverse((o) => { if ((o as Mesh).isMesh) out.push({ mesh: o as Mesh, asset: id, part: partOf(o), ...(o.name.startsWith("hotspot:") && { hotspot: o.name.slice(8) }) }); });
  }
  return out;
}
const shut = build(false), wide = build(true);
const solid = (all: readonly Thing[]) => all.filter((t) => !t.hotspot);

function eye({ position, target, fov = 34 }: View, aspect = 16 / 9): PerspectiveCamera {
  const c = new PerspectiveCamera(fov, aspect, 0.1, 60);
  c.position.set(position[0]!, position[1]!, position[2]!);
  c.lookAt(target[0]!, target[1]!, target[2]!);
  c.updateMatrixWorld(true);
  return c;
}
/** Das Erste auf einem Strahl */
function first(ray: Raycaster, among: readonly Thing[]) {
  const [hit] = ray.intersectObjects(among.map((t) => t.mesh), false);
  return hit && { ...among.find((t) => t.mesh === hit.object)!, point: hit.point, distance: hit.distance };
}
/** Strahl durch einen Bildpunkt, beide Zahlen von -1 bis 1 */
const through = (c: PerspectiveCamera, x: number, y: number) => { const ray = new Raycaster(); ray.setFromCamera(new Vector2(x, y), c); return ray; };

/** Trifft ein Klick das Ziel, bevor ein anderes Modell oder Ziel kommt? */
function clickable(c: PerspectiveCamera, id: string, all: readonly Thing[], active: ReadonlySet<string>): boolean {
  const own = all.filter((t) => t.hotspot === id), { min, max } = own.reduce((b, t) => b.union(new Box3().setFromObject(t.mesh, true)), new Box3());
  const among = all.filter((t) => (t.hotspot ? active.has(t.hotspot) : t.asset !== own[0]!.asset));
  return [0.2, 0.5, 0.8].some((u) => [0.2, 0.5, 0.8].some((v) => {
    const { x, y } = new Vector3(min.x + (max.x - min.x) * u, min.y + (max.y - min.y) * v, max.z).project(c);
    return Math.abs(x) <= 1 && Math.abs(y) <= 1 && first(through(c, x, y), among)?.hotspot === id;
  }));
}

test("FA-E-31: Ausgang: Jedes Klickziel ist aus der Standardkamera zu treffen, vor und nach der Begegnung", async () => {
  const all = await shut, seen = new Set<string>();
  for (const flags of [["k3.r03.s3.da"], ["k3.r03.e3.fertig", "k3.r03.s3.umweg"]]) {
    const active = new Set(Object.entries(hotspots).flatMap(([id, { visibleIf }]) => (!visibleIf || evalCondition(visibleIf, { flags: new Set(flags), inventory: new Map(), counters: new Map() } as never) ? [id] : [])));
    for (const id of active) {
      const { x, y } = hotspots[id]!.walkTo!, player: [number, number] = [x, y], view = viewAt(room, player);
      assert.ok(clickable(eye({ ...followed(view, player), fov: view.fov }), id, all, active), `${id} (${flags.join(" ")})`);
      seen.add(id);
    }
  }
  assert.deepEqual([...seen].sort(), Object.keys(hotspots).sort());
});

test("FA-E-31: Ausgang: Keine Wand hat eine Vertiefung, nur der Seitengang, und der endet an einer Mauer", async () => {
  const walls = solid(await shut).filter((t) => t.asset === "rampe-huelle" || t.asset === "rampe-tor"), end: number[] = [];
  /** Wie tief hinter der Wandfläche der Strahl erst anhält */
  const depth = (from: Vector3, dir: Vector3, face: number) => (first(new Raycaster(from, dir), walls)?.distance ?? 99) - face;
  for (let y = 0.55; y < 2.8; y += 0.2) {
    for (let x = 0.15; x < ROOM.w - 0.1; x += 0.15) {
      const deep = depth(new Vector3(x, y, 3), new Vector3(0, 0, -1), 3), inGate = x > GATE.from && x < GATE.to;
      if (x > PASSAGE.from && x < PASSAGE.to && y < PASSAGE.high) end.push(deep);
      else assert.ok(deep < (inGate ? ROOM.wall : 0.25), `Rückwand bei ${x.toFixed(2)}/${y.toFixed(2)}: ${deep.toFixed(2)} m tief`);
    }
    for (let z = 0.2; z < 6; z += 0.2) for (const side of [-1, 1]) {
      const deep = depth(new Vector3(ROOM.w / 2, y, z), new Vector3(side, 0, 0), ROOM.w / 2);
      assert.ok(deep < 0.25, `Seitenwand ${side} bei ${z.toFixed(2)}/${y.toFixed(2)}: ${deep.toFixed(2)} m tief`);
    }
  }
  assert.ok(end.length > 20);
  assert.deepEqual(end.filter((deep) => Math.abs(deep - PASSAGE.deep) > 0.1), [], "Die Mauer am Ende fehlt");
});

/** So weit reicht 16:9 seitlich in einem Bild von 21:9 */
const WIDE = 16 / 21;
const OUTSIDE = ["k3-r03-draussen", "k3-r03-blick"].flatMap((id) => room.scenes![id]!.shots.flatMap(({ path }) => path as unknown as View[]));

test("FA-E-31: Ausgang: Das Bild von draußen hat bis 21:9 kein Loch, und das helle Fenster ist darin", async () => {
  const all = solid(await wide);
  assert.ok(OUTSIDE.length >= 3);
  // 16:9 liegt ganz in 21:9. Die Ansichten unterscheiden sich um eine kurze Fahrt, Anfang und Ende genügen.
  for (const view of OUTSIDE.slice(0, 2)) {
    const c = eye(view, 21 / 9), holes: string[] = [];
    for (let i = 0; i <= 36; i++) for (let k = 0; k <= 14; k++) {
      const [x, y] = [i / 18 - 1, k / 7 - 1];
      if (!first(through(c, x, y), all)) holes.push(`${x.toFixed(2)}/${y.toFixed(2)}`);
    }
    assert.deepEqual(holes, []);
const glow = all.filter((t) => t.part === "part:fensterlicht").reduce((b, t) => b.union(new Box3().setFromObject(t.mesh, true)), new Box3()), { min, max } = glow;
    const lit = [0.2, 0.35, 0.65, 0.8].some((u) => [0.3, 0.45, 0.6].some((v) => { const { x, y } = new Vector3(min.x + (max.x - min.x) * u, min.y + (max.y - min.y) * v, min.z).project(c); return Math.abs(x) < WIDE && Math.abs(y) < 1 && first(through(c, x, y), all)?.part === "part:fensterlicht"; }));
    assert.ok(lit, "Das helle Fenster ist nicht zu sehen");
  }
});

test("FA-E-31: Ausgang: Von draußen steht Vita unverdeckt im offenen Tor", async () => {
  const all = solid(await wide), walk = content.cutscenes.get("k3-r03-draussen")!.steps.find((s) => s.type === "walkTo") as unknown as { x: number; y: number };
  const [x, z] = [walk.x / 200, walk.y / 200];
  assert.ok(x > GATE.split && x < HINGE[0]);
  for (const view of OUTSIDE) for (const side of [-0.15, 0, 0.15]) for (const y of [0.2, 0.6, 1, 1.4, 1.65]) {
    const c = eye(view), at = new Vector3(x + side, y, z), { x: u, y: v } = at.clone().project(c), hit = first(through(c, u, v), all);
    assert.ok(!hit || hit.distance > c.position.distanceTo(at), `${hit?.asset} steht vor ihr, Höhe ${y}`);
  }
});
