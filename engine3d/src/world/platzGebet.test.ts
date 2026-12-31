// Das Gebet am Platz: Hinter der Klasse liegt Tiefe. Unten ist die Mauer zu und fast schwarz, deshalb zeigt jede Einstellung auch die Bögen mit Himmel.
import assert from "node:assert/strict";
import test from "node:test";
import { PerspectiveCamera, Raycaster, Vector2, Vector3 } from "three/webgpu";
import { STOREYS } from "../../assets-src/aussicht-korridor/arenaPlan.ts";
import { BACK, type Bay, BREATH, LEFT, RIGHT } from "../../assets-src/platz-huelle/plan.ts";
import { type Opening, opening } from "../../assets-src/platz-ring/opening.ts";
import { worlds } from "./kapitel1Stage.ts";

type Key = { t: number; position: number[]; target: number[]; fov: number };
type Seen = "himmel" | "mauer" | "boden";
/** So dick ist die Mauer je Geschoss. Schräg gesehen verdeckt sie einen Teil jedes Bogens. */
const DEEP = [2.2, 1.8, 1.4] as const, WALL = [...LEFT, ...RIGHT, ...BACK];
const { shots } = JSON.parse(JSON.stringify(worlds.get("platz")!.scenes!.gebet)) as { shots: { path: Key[] }[] };

/** Wo der Strahl die Ebene `w` eines Jochs trifft: quer, Höhe, Weg. Nur von innen gesehen. */
function meets({ mid, u, w }: Bay, eye: Vector3, way: Vector3, deep: number) {
  const x = eye.x - mid[0], z = eye.z - mid[2], slope = way.x * w[0] + way.z * w[1], far = (deep - x * w[0] - z * w[1]) / slope;
  if (slope >= 0 || far <= 0) return undefined;
  return { u: (x + way.x * far) * u[0] + (z + way.z * far) * u[1], y: eye.y + way.y * far, far };
}
function within({ half, spring, point }: Opening, { u, y }: { u: number; y: number }): boolean {
  const r = half * point, a = Math.abs(u);
  return a < half && (y < spring || (a + r - half) ** 2 + (y - spring) ** 2 < r * r);
}
/** Joch mit seinem Geschoss an dieser Stelle, wenn dort noch Steine liegen */
function storey(b: Bay, y: number): number | undefined {
  const k = STOREYS.findIndex((s) => y < s.high), left = Math.min(1, b.stand - k), { low, high } = STOREYS[k] ?? { low: 0, high: 0 };
  return k >= 0 && left > 0 && y < low + left * (high - low) ? k : undefined;
}
/** Was der Strahl in einem Joch trifft und wie weit weg. Unten im Rücken der Klasse ist die Mauer zu, das Tor zählt mit. */
function through(b: Bay, eye: Vector3, way: Vector3): { far: number; seen: Seen } | undefined {
  const front = meets(b, eye, way, 0), k = front && storey(b, front.y);
  if (!front || k === undefined || Math.abs(front.u) > b.side) return undefined;
  const back = meets(b, eye, way, -DEEP[k]!), o = opening(b, k), open = [b.wing || k > 0, within(o, front), back && within(o, back)].every(Boolean);
  return { far: front.far, seen: open ? "himmel" : "mauer" };
}
function behind(eye: Vector3, way: Vector3): Seen {
  const ground = way.y < 0 ? { far: -eye.y / way.y, seen: "boden" as Seen } : { far: Infinity, seen: "himmel" as Seen };
  return WALL.reduce((near, b) => { const next = through(b, eye, way); return next && next.far < near.far ? next : near; }, ground).seen;
}
function cameraAt({ position, target, fov }: Key): PerspectiveCamera {
  const c = new PerspectiveCamera(fov, 16 / 9, 0.1, 60);
  c.position.fromArray(position); c.lookAt(new Vector3().fromArray(target)); c.updateMatrixWorld();
  return c;
}

/** Anteil des Bildes, der Himmel zeigt */
function skyShare(camera: PerspectiveCamera): number {
  const ray = new Raycaster(), seen: Seen[] = [];
  for (let x = -0.975; x < 1; x += 0.05) for (let y = -0.975; y < 1; y += 0.05) { ray.setFromCamera(new Vector2(x, y), camera); seen.push(behind(camera.position, ray.ray.direction)); }
  return seen.filter((s) => s === "himmel").length / seen.length;
}
/** Eine Wolke steigt rund 40 cm auf. Welche im Bild steht dabei nicht vor Mauer? */
const lostBreath = (camera: PerspectiveCamera): string[] => Object.entries(BREATH).filter(([, [x, y, z]]) => [0, 0.2, 0.4].some((rise) => {
  const mouth = new Vector3(x, y + rise, z), at = mouth.clone().project(camera);
  return at.z < 1 && Math.max(Math.abs(at.x), Math.abs(at.y)) < 1 && behind(camera.position, mouth.sub(camera.position)) !== "mauer";
})).map(([who]) => who);

test("FA-E-41: Beim Gebet ist in jeder Einstellung auf die Klasse Himmel zu sehen, hinter den Atemwolken aber Mauer", () => {
  const keys = shots.slice(0, 2).flatMap((s) => s.path);
  assert.equal(keys.length, 5);
  for (const key of keys) {
    const camera = cameraAt(key), share = skyShare(camera), name = `Kamera bei x ${key.position[0]}`;
    assert.ok(share >= 0.04, `${name}: ${Math.round(share * 100)} % Himmel`);
    assert.deepEqual(lostBreath(camera), [], name);
  }
});
