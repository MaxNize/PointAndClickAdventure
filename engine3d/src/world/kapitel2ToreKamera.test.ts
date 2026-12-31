// Kameras der Gespräche an den Toren in Woche 19: Hinter Vita steht der Hof, nie die offene Seite des Raums, und hinter Ordos Kopf kein heller Mond des Rads.
import assert from "node:assert/strict";
import test from "node:test";
import { PerspectiveCamera, Vector3 } from "three/webgpu";
import { AXIS, YARD } from "../../assets-src/tore-huelle/plan.ts";
import { WHEEL } from "../../assets-src/tore-rad/roll.ts";
import { GAMES } from "../../tools/lib/games.mjs";
import { PLAYER_SPEAKER, SETTLE, shotName, withPartner } from "../features/director/dialogShots.ts";
import { loadGame } from "./loadGame.ts";
import { METERS_PER_UNIT as U } from "./roomFrame.ts";
import type { RoomCamera } from "./schema.ts";

const { worlds, content } = loadGame(GAMES.kapitel2!), { cameras } = worlds.get("tore")!, { def } = content.rooms.get("tore")!;
const ORDO = "ordo-cera-kommunikator", PARTNERS = { "s4w19-tor-fabula": "fabula-membrana-bibliothekarin", "s4w19-tor-redire": "redire-cinis-der-kranke", "s4w19-tor-fides": "fides-stannum-neuer-freund" };
const placeOf = (id: string) => def.characters!.find((c) => c.character === id)!, metres = ({ x, y }: { x: number; y: number }): [number, number] => [x * U, y * U];

/** Kamera gleich nach dem Schnitt, da steht sie am weitesten weg */
function cameraOf({ position, target, fov }: RoomCamera): PerspectiveCamera {
  const camera = new PerspectiveCamera(fov, 16 / 9, 0.1, 100), to = new Vector3(...target);
  camera.position.copy(to).addScaledVector(new Vector3(...position).sub(to), 1 + SETTLE); camera.lookAt(to); camera.updateMatrixWorld();
  return camera;
}
/** Trifft ein Blick durch das Bild den offenen Rand des Hofs? Geprüft am linken und rechten Bildrand, in Bodennähe und darüber */
function openSide(view: RoomCamera): boolean {
  const camera = cameraOf(view), { position: from } = camera;
  return [-1, -0.5, 0, 0.5, 1].some((x) => {
    const way = new Vector3(x, 0, 0.5).unproject(camera).sub(from), wall = way.x > 0 ? (YARD.w - from.x) / way.x : -from.x / way.x;
    return way.z > 0 && from.z + way.z * wall > YARD.d;
  });
}
/** Mitte der acht Monde, wenn das Rad links neben dem offenen Tor steht (assets-src/tore-rad/wheel.ts) */
const MOONS = Array.from({ length: 8 }, (_, i) => { const a = ((112.5 - i * 45) * Math.PI) / 180 + WHEEL.travel / WHEEL.r; return new Vector3(AXIS - WHEEL.travel + 1.8 * Math.cos(a), 1.75 + 1.8 * Math.sin(a), WHEEL.front); });

test("FA-E-83: An den Toren blickt keine Kamera hinter Vita aus dem Hof hinaus, auch nicht mit ihrem Gegenüber im Bild", () => {
  for (const [dialog, partner] of Object.entries(PARTNERS)) {
    const view = cameras[shotName(dialog, PLAYER_SPEAKER)]!, both = withPartner(view, metres(placeOf(partner).walkTo), metres(placeOf(partner)));
    assert.ok(both, `${dialog}: Vita und ihr Gegenüber passen nicht zusammen ins Bild`);
    for (const v of [view, both]) assert.equal(openSide(v), false, `${dialog}: hinter Vita ist der Hof offen`);
  }
});

test("FA-E-83: An den Toren steht kein Mond des Rads hinter Ordos Kopf", () => {
  const [x, z] = metres(placeOf(ORDO)), head = [1.25, 1.85].map((y) => new Vector3(x, y, z));
  for (const dialog of Object.keys(PARTNERS)) {
    const camera = cameraOf(cameras[shotName(dialog, ORDO)]!), [chin, top] = head.map((p) => p.clone().project(camera)) as [Vector3, Vector3], half = (top.y - chin.y) / 2;
    const behind = MOONS.map((m) => m.clone().project(camera)).filter((m) => Math.abs(m.x - top.x) * camera.aspect < half + 0.1 && m.y > chin.y - 0.1 && m.y < top.y + 0.1);
    assert.equal(behind.length, 0, `${dialog}: ein Mond bei ${behind.map((m) => `${m.x.toFixed(2)}/${m.y.toFixed(2)}`).join()}`);
  }
});
