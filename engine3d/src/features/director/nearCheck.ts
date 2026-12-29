// Prüft die nahen Ansichten eines Raums (`near` in cameras.json, FA-E-41): Wo sie stehen dürfen, dass nie zwei zugleich gelten, dass die
// Kamera ruhig hin, zurück und von einer zur anderen kommt, und dass dort jedes Ziel zu sehen und groß genug ist. Regeln: docs/vertrag/kamera.md.
import { MathUtils, PerspectiveCamera, Vector3 } from "three";
import type { Condition, Room } from "@engine/core/schema/index.ts";
import { evalCondition } from "@engine/core/state/conditions.ts";
import { suggest, type Issue } from "../../world/issues.ts";
import type { ComposedRoom } from "../../world/room3d.ts";
import { atoms } from "../../world/roomChecks.ts";
import { METERS_PER_UNIT } from "../../world/roomFrame.ts";
import type { AssetPlacement, Room3D, RoomCamera } from "../../world/schema.ts";
import { ASPECT, standardView } from "../../world/standardView.ts";
import { BESIDE, spotsOf } from "./nearPlace.ts";
import { nearRide, numbersOf, only, resting, STANDARD } from "./nearView.ts";
import { viewOf } from "./scenes/glide.ts";

/** So lange (s) darf die Fahrt höchstens dauern */
export const RIDE_MOST = 6;
/** Kleinste Seite eines Ziels in Bildpunkten bei 1920 × 1080, wie in e2e/targets.mjs */
export const LEAST_PX = 24;
const HEIGHT = 1080, /** Mehr Flags probiert niemand durch. */ MOST_ATOMS = 14;

type Near = [name: string, camera: RoomCamera & { near: NonNullable<RoomCamera["near"]> }];
const nearOf = ({ cameras }: Pick<Room3D, "cameras">) => Object.entries(cameras).filter((c): c is Near => c[1].near !== undefined);

/** Gibt es einen Spielstand, in dem beide gelten? */
export function meets(a: Condition, b: Condition): boolean {
  const names = [...new Set([...atoms(a), ...atoms(b)])];
  if (names.length > MOST_ATOMS) return true;
  return Array.from({ length: 2 ** names.length }, (_, bits) => {
    const pick = (kind: string) => names.filter((n, i) => bits & (1 << i) && n.startsWith(kind)).map((n) => n.slice(2));
    const state = { flags: new Set(pick("f:")), inventory: new Map(pick("i:").map((i) => [i, 1])) };
    return evalCondition(a, state) && evalCondition(b, state);
  }).some(Boolean);
}

/** Gibt es einen Ort, der zu beiden gehört? */
function shareSpot([, a]: Near, [, b]: Near, def: Room): boolean {
  if (!a.near.at || !b.near.at) return true;
  const others = spotsOf(b.near.at, def);
  return spotsOf(a.near.at, def).some(([x, y]) => others.some(([u, v]) => Math.hypot(x - u, y - v) * METERS_PER_UNIT <= 2 * BESIDE));
}

type Box = { asset: string; hotspot?: string | undefined; /** Ecken im Raum (m) */ corners: Vector3[]; inside(p: Vector3): boolean };
/** Graukästen eines Assets, mit ihm gedreht. Klickkörper und Kästen stehen auch dort, wo das Asset sie selbst mitbringt. */
function boxesOf({ id, at = [0, 0], elevation = 0, rotationY = 0, grey = [] }: AssetPlacement): Box[] {
  const yaw = rotationY * MathUtils.DEG2RAD, foot = new Vector3(at[0] * METERS_PER_UNIT, elevation, at[1] * METERS_PER_UNIT), up = new Vector3(0, 1, 0);
  return grey.map(({ hotspot, at: mid, box }) => {
    const half = new Vector3(...box).divideScalar(2), centre = new Vector3(...mid);
    const corners = [-1, 1].flatMap((x) => [-1, 1].flatMap((y) => [-1, 1].map((z) => new Vector3(x, y, z).multiply(half).add(centre).applyAxisAngle(up, yaw).add(foot))));
    const inside = (p: Vector3) => { const q = p.clone().sub(foot).applyAxisAngle(up, -yaw).sub(centre); return Math.abs(q.x) < half.x && Math.abs(q.y) < half.y && Math.abs(q.z) < half.z; };
    return { asset: id, hotspot, corners, inside };
  });
}
/** Steht ein fremder Kasten auf der Linie vom Auge zum Ziel? */
const inFront = (eye: Vector3, to: Vector3, boxes: readonly Box[]) => {
  const n = Math.ceil(eye.distanceTo(to) / 0.02);
  return boxes.find((b) => Array.from({ length: n }, (_, i) => eye.clone().lerp(to, i / n)).some(b.inside));
};

/** Ein Ziel der Ansicht: im Bild, groß genug, nichts davor. Zurück kommt, was daran falsch ist. */
function wrongWith(target: string, { position, target: look, fov }: RoomCamera, boxes: readonly Box[]): string | undefined {
  const own = boxes.filter((b) => b.hotspot === target);
  if (!own.length) return "hat unter „grey“ keinen Kasten mit diesem „hotspot“, seine Größe lässt sich nicht prüfen";
  const camera = new PerspectiveCamera(fov, ASPECT, 0.05, 100);
  camera.position.set(...position); camera.lookAt(...look); camera.updateMatrixWorld();
  const seen = own.flatMap((b) => b.corners.map((c) => c.clone().project(camera))), span = (of: "x" | "y") => [Math.min(...seen.map((p) => p[of])), Math.max(...seen.map((p) => p[of]))] as const;
  const [left, right] = span("x"), [low, high] = span("y");
  if (left < -1 || right > 1 || low < -1 || high > 1 || seen.some((p) => p.z > 1)) return "liegt nicht ganz im Bild";
  const [wide, tall] = [((right - left) / 2) * HEIGHT * ASPECT, ((high - low) / 2) * HEIGHT];
  if (Math.min(wide, tall) < LEAST_PX) return `ist nur ${wide.toFixed(0)} × ${tall.toFixed(0)} Bildpunkte groß, mindestens ${LEAST_PX}`;
  const middle = own.flatMap((b) => b.corners).reduce((sum, c) => sum.add(c), new Vector3()).divideScalar(8 * own.length);
  const front = inFront(camera.position, middle, boxes.filter((b) => !b.hotspot && b.asset !== own[0]!.asset));
  return front && `ist von „${front.asset}“ verdeckt`;
}

/** Warum `near` an dieser Ansicht nicht stehen darf */
function misplaced([name, { follow }]: Near, { annex = {} }: Room3D): string | undefined {
  if (name === "standard" || name === "einfahrt" || name.startsWith("gespraech-")) return `„${name}“ hat schon eine feste Aufgabe`;
  if (Object.values(annex).some((a) => a.camera === name)) return `„${name}“ gehört einem Anbau`;
  return follow && "die nahe Ansicht steht still, „follow“ gilt dort nicht";
}

const viewIn = ({ position, target, fov }: RoomCamera) => viewOf(position, target, fov);
/** Die erste Fahrt, die nicht ruhig in `RIDE_MOST` zu schaffen ist: zur Standardansicht und zurück, dann zwischen zwei nahen Ansichten */
function slowRide([, camera]: Near, others: readonly Near[], home: ReturnType<typeof numbersOf>): string | undefined {
  const close = only(viewIn(camera)), ways = [["hin", STANDARD, close], ["zurück", close, STANDARD], ...others.flatMap(([name, other]) => {
    const there = only(viewIn(other));
    return [[`von „${name}“ hierher`, there, close], [`von hier zu „${name}“`, close, there]] as const;
  })] as const;
  for (const [way, from, to] of ways) {
    const { calm, sec } = nearRide(resting(from), to, home);
    if (!calm || sec > RIDE_MOST) return `die Fahrt ${way} bräuchte ${calm ? sec.toFixed(1) : "über 10"} s, um ruhig zu bleiben, erlaubt sind ${RIDE_MOST}. ${way === "hin" || way === "zurück" ? "Die Ansicht weiter weg stellen oder „fov“ näher an der Standardansicht wählen" : "Beide Ansichten näher zusammenlegen"}`;
  }
  return undefined;
}

export function checkNear({ room, origins }: ComposedRoom, def: Room): Issue[] {
  const issues: Issue[] = [], all = nearOf(room), boxes = room.assets.flatMap(boxesOf), known = Object.keys(def.hotspots ?? {});
  const home = numbersOf(viewIn(standardView(room)));
  for (const [i, near] of all.entries()) {
    const [name, camera] = near, { when, at = [] } = camera.near;
    const add = (code: string, path: string, message: string) => void issues.push({ level: "error", code, file: origins.get(`cameras.${name}`) ?? `world3d/${room.id}/cameras.json`, path: `cameras.${name}.near${path}`, message });
    const wrong = misplaced(near, room);
    if (wrong) { add("room3d.near-view", "", `${wrong}. „near“ braucht eine eigene Ansicht`); continue; }
    const mark = atoms(when).find((n) => n.startsWith("f:szene."));
    if (mark) add("room3d.invalid", ".when", `„${mark.slice(2)}“ gilt hier nie: Eine nahe Ansicht richtet sich nur nach dem Spielstand, Marken und laufende Szenen stehen nicht darin. Setz im Ablauf ein eigenes Flag`);
    const twin = all.slice(0, i).find((other) => meets(other[1].near.when, when) && shareSpot(other, near, def));
    if (twin) add("room3d.near-overlap", ".when", `kann zugleich mit „${twin[0]}“ gelten. Mit „not“ trennen oder andere Hotspots unter „at“ nennen`);
    const slow = slowRide(near, all.slice(0, i).filter((other) => !misplaced(other, room)), home);
    if (slow) add("room3d.near-jerky", "", slow);
    at.forEach((hotspot, n) => {
      if (!known.includes(hotspot)) return add("room3d.hotspot-unknown", `.at[${n}]`, `Hotspot „${hotspot}“ gibt es im Raum nicht. ${suggest(hotspot, known)}`);
      const bad = wrongWith(hotspot, camera, boxes);
      if (bad) add("room3d.near-target", `.at[${n}]`, `„${hotspot}“ ${bad}`);
    });
  }
  return issues;
}
