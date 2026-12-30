// Der Gang im Tor ist dicht: Hinter ihm steht nichts mehr, jeder Spalt im Mauerwerk leuchtet als heller Strich im dunklen Tor.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import type { BufferGeometry, Mesh } from "three";
import { createKit } from "../kit/index.ts";
import type { V3 } from "../kit/solid.ts";
import huelle from "../platz-huelle/index.ts";
import { BARE } from "../platz-huelle/floor.ts";
import { GATE, inBay, RING_Z } from "../platz-huelle/plan.ts";
import { arch, openAt } from "./bay.ts";
import { solidOf } from "./daylight.ts";
import ring from "./index.ts";

type Build = { build(kit: never): unknown };
/** Alle Netze eines Modells mit den Namen ihrer Teile und ihres Materials */
async function meshes(asset: { id: string } & Build): Promise<{ part: string; look: string; geometry: BufferGeometry }[]> {
  const root = (await asset.build(createKit(asset.id).kit as never)) as Mesh, out: { part: string; look: string; geometry: BufferGeometry }[] = [];
  root.traverse((o) => { const m = o as Mesh; if (m.isMesh) out.push({ part: m.parent!.name, look: (m.material as { name: string }).name, geometry: m.geometry }); });
  return out;
}
// Die gelbe Fassung ist dasselbe Netz, nur anders gefärbt.
const wall = solidOf(...(await meshes(ring)).filter(({ part }) => part === "palette:albedo").map(({ geometry }) => geometry));
type Scene = { shots: { path: { position: V3 }[] }[] };
const scenes = (JSON.parse(readFileSync(new URL("../../kapitel1/world3d/platz/szenen.json", import.meta.url), "utf8")) as { scenes: Record<string, Scene> }).scenes;
/** Von hier blickt man in das Tor hinein */
const EYES = scenes.gebet!.shots.flatMap(({ path }) => path.map((p) => p.position)).filter(([, , z]) => z < RING_Z);
/** Trifft der Blick durch diese Stelle des Gangs auf Stein, bevor er ihn verlässt? */
function closed([ex, ey, ez]: V3, [x, y, z]: V3): boolean {
  const d = [x - ex, y - ey, z - ez] as const, far = Math.hypot(...d);
  return wall.hit(ex, ey, ez, d[0] / far, d[1] / far, d[2] / far, far + 1.2);
}
const range = (from: number, to: number, step: number) => Array.from({ length: Math.floor((to - from) / step) }, (_, i) => from + (i + 0.5) * step);

test("FA-E-31: Durch die Seitenwände im Tor scheint kein Himmel, weder zwischen den Lagen noch zwischen den Steinen", () => {
  const spots = [...range(0.05, 5.5, 0.004).map((v) => [v, -4.3] as const), ...range(-7.3, -2.3, 0.004).map((w) => [1.3, w] as const)], open = new Set<string>();
  assert.ok(EYES.length > 6, "ohne Kameras prüft der Test nichts");
  for (const eye of EYES) for (const side of [-1, 1]) for (const [v, w] of spots) if (!closed(eye, inBay(GATE, side * 2.35, v, w))) open.add(`Seite ${side}, Höhe ${v.toFixed(2)}, Tiefe ${w.toFixed(2)}`);
  assert.deepEqual([...open], []);
});

test("FA-E-31: Die Mauer am Ende des Gangs ist nur in ihrer Pforte offen", () => {
  const half = 0.85, line = arch({ half, spring: 1.75, point: 1.3 }, 13), open = new Set<string>();
  for (const eye of EYES) for (const v of range(0.05, 6.2, 0.05)) for (const u of range(-2.2, 2.2, 0.005)) {
    if (Math.abs(u) > openAt(line, half, v) + 0.05 && !closed(eye, inBay(GATE, u, v, -7.45))) open.add(`${u.toFixed(2)} | ${v.toFixed(2)}`);
  }
  assert.deepEqual([...open], []);
});

test("FA-E-31: Halme stehen nur vor dem Tor, im hellen Gang flimmern sie", async () => {
  const straw = (await meshes(huelle)).find(({ look }) => look === "mat:papier")!.geometry.attributes.position!, z = Array.from({ length: straw.count }, (_, i) => straw.getZ(i));
  assert.ok(z.length > 200, "vor dem Tor bleiben sie");
  assert.ok(Math.max(...z) < BARE + 0.2 && BARE < RING_Z, `bis z ${Math.max(...z).toFixed(2)}`);
});
