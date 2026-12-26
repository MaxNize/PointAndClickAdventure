// Räume mit einer Tür dazwischen stehen Rücken an Rücken, und auf der Türfahrt sind beide im Bild. Was von einer Raumhülle durch die
// gemeinsame Wand ragt, steht dann als Streifen im Nachbarraum. Geprüft an den gebauten Netzen. Ohne die Demo: Ihre Räume stehen schräg
// zueinander oder haben schräge Ecken, dort sagt der Kasten eines Raums nicht, was in ihm liegt.
import assert from "node:assert/strict";
import { test } from "node:test";
import { Box3, Ray, Triangle, Vector3 } from "three";
import { GAMES } from "../../tools/lib/games.mjs";
import { DOOR_SIZE, doorBetween } from "./doors.ts";
import { loadGame } from "./loadGame.ts";
import { createRoomFrame } from "./roomFrame.ts";
import type { Room3D } from "./schema.ts";
import { DEFAULT_OUTLINE } from "./roomShape.ts";
import { put, readBuilt, trianglesOf } from "./testMeshes.ts";

/** So weit darf etwas über die Wandfläche des Nachbarn stehen (m): Putz ist wellig, und Leisten decken die Kante. */
const SLACK = 0.01;
/** Rund um die Öffnung sitzt die Laibung, ihr Rand steckt hinter der Bekleidung der Tür. */
const RIM = 0.02;

/** Abstand der Prüfpunkte auf einem Dreieck (m) */
const STEP = 0.05;

type Door = { position: Vector3; into: Vector3 };
/** Von der Tür aus gesehen: Tiefe hinter der Wandfläche des Raums (innen positiv), Lage neben der Tür, Höhe. Gilt für Räume, deren Wände den Achsen der Welt folgen. */
function seenFrom({ frame: spec }: Room3D, door: Door) {
  const frame = createRoomFrame(spec), box = new Box3();
  for (const [x, y] of spec.outline ?? DEFAULT_OUTLINE) for (const h of [0, spec.height]) box.expandByPoint(frame.toWorld([x, y], h));
  const into = door.into.clone().multiplyScalar(Math.sign(box.getCenter(new Vector3()).sub(door.position).dot(door.into))), across = new Vector3(into.z, 0, -into.x);
  const at = (v: Vector3) => { const d = v.clone().sub(door.position); return new Vector3(d.dot(across), d.y, d.dot(into)); }, room = new Box3().setFromPoints([at(box.min), at(box.max)]), wall = room.min.z;
  for (const v of [room.min, room.max]) v.z -= wall;
  return { room: room.expandByScalar(-SLACK), local: (t: Triangle) => { const [a, b, c] = [t.a, t.b, t.c].map(at).map((v) => v.setZ(v.z - wall)); return new Triangle(a, b, c); } };
}

/** Punkte auf einem Dreieck, höchstens `STEP` auseinander */
function* spots({ a, b, c }: Triangle): Generator<Vector3> {
  const n = Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / STEP);
  for (let i = 0; i <= n; i++) for (let j = 0; i + j <= n; j++) yield new Vector3().addScaledVector(a, i / n).addScaledVector(b, j / n).addScaledVector(c, (n - i - j) / n);
}

/** Orte, an denen `shell` im Raum hinter der Tür zu sehen ist: in ihm oder in einem Loch seiner Wand, das `own` offen lässt (Nische). Netze einer Hülle zeigen nur ihre Vorderseite, abgewandtes zählt nicht. */
function reaching(shell: readonly Triangle[], own: readonly Triangle[], next: Room3D, door: Door): Vector3[] {
  const { room, local } = seenFrom(next, door), slab = room.clone(), ray = new Ray(new Vector3(), new Vector3(0, 0, 1)), n = new Vector3(), hit = new Vector3();
  slab.min.z = -DOOR_SIZE.wall; slab.max.z = SLACK;
  const cover = own.map(local).filter((t) => slab.intersectsTriangle(t)).map((t) => ({ t, box: new Box3().setFromPoints([t.a, t.b, t.c]) }));
  assert.ok(cover.length > 500, `nur ${cover.length} Dreiecke in der Wand von „${next.id}“`);
  slab.max.z = room.max.z;
  const hidden = (p: Vector3) => { ray.origin.copy(p); return cover.some(({ t, box }) => box.max.z > p.z && p.x >= box.min.x && p.x <= box.max.x && p.y >= box.min.y && p.y <= box.max.y && ray.intersectTriangle(t.a, t.b, t.c, false, hit)); };
  const opening = (v: Vector3) => Math.abs(v.x) < DOOR_SIZE.width / 2 + RIM && v.y < DOOR_SIZE.height + RIM;
  return shell.map(local).filter((t) => slab.intersectsTriangle(t) && t.getNormal(n).z > -0.95).flatMap((t) => {
    for (const p of spots(t)) if (slab.containsPoint(p) && !opening(p) && (p.z > SLACK || !hidden(p))) return [p];
    return [];
  });
}

for (const name of ["hauptspiel", "kapitel1"] as const) {
  const { worlds, content } = loadGame(GAMES[name]), hasShell = (room: Room3D) => room.assets.some((a) => a.id === `${room.id}-huelle`);
  for (const room of worlds.values()) test(`FA-E-32: ${name}: Der Kasten von „${room.id}“ ist der Raum`, () => assert.equal(Math.abs(room.frame.rotationY % 90), 0));
  for (const room of worlds.values()) for (const hotspot of Object.keys(room.doors)) {
    const to = content.rooms.get(room.id)!.def.hotspots![hotspot]!.exit!.room, next = worlds.get(to);
    if (!next || !hasShell(room) || !hasShell(next)) continue; // Graue Räume bekommen ihre Hülle erst noch.
    test(`FA-E-32: ${name}: Die Hülle von „${room.id}“ ist in „${to}“ nirgends zu sehen`, async () => {
      const [shell, own] = await Promise.all([room, next].map(async (r) => trianglesOf(put(await readBuilt(`${r.id}-huelle`), r, `${r.id}-huelle`), r.id).map((s) => s.triangle)));
      const found = reaching(shell!, own!, next, doorBetween(worlds, room.id, to)!);
      assert.equal(found.length, 0, `${found.length} Dreiecke, etwa ${found.slice(0, 3).map((p) => `${p.x.toFixed(2)} m neben der Tür, Höhe ${p.y.toFixed(2)}, ${p.z.toFixed(2)} m vor der Wand`).join(" | ")}`);
    });
  }
}
