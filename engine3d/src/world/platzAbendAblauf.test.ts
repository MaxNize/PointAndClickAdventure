// Kamera und Wege in den Szenen am Abendplatz, ohne Browser: Wer spricht, ist im Bild, Schnitte haben Abstand, Fahrten sind gerade und langsam.
import assert from "node:assert/strict";
import test from "node:test";
import { PerspectiveCamera, Ray, Vector3 } from "three/webgpu";
import { flowsOf, markTime, shotStarts, type Flow } from "../features/director/scenes/flow.ts";
import { activeOf, placeAt } from "../features/director/scenes/plays/walk.ts";
import { GAMES } from "../../tools/lib/games.mjs";
import { loadGame } from "./loadGame.ts";
import { METERS_PER_UNIT as U } from "./roomFrame.ts";
import type { PlayOf, Scene } from "./sceneSchema.ts";

type View = { t: number; position: readonly number[]; target: readonly number[]; fov: number };
const { worlds, content } = loadGame(GAMES.kapitel3), world = worlds.get("platz-abend")!, room = content.rooms.get("platz-abend")!.def;
const scenes = Object.entries(world.scenes), HEAD = 1.55, CUTS_APART = 1.5, MOST_SPEED = 0.2;
/** Hier spricht jemand absichtlich von außerhalb des Bildes: Szene und Nummer der Einstellung */
const UNSEEN = new Set(["s6w5-a 1"]);

const pathOf = ({ path }: Scene["shots"][number]): View[] => (typeof path === "string" ? [{ t: 0, ...world.cameras[path]! }] : path) as View[];
const mix = (a: readonly number[], b: readonly number[], k: number) => a.map((v, i) => v + (b[i]! - v) * k);
function viewAt(shot: Scene["shots"][number], t: number): View {
  const path = pathOf(shot), a = path[0]!, b = path.at(-1)!, k = b.t > 0 ? Math.min(1, t / b.t) : 0;
  return { t, position: mix(a.position, b.position, k), target: mix(a.target, b.target, k), fov: a.fov };
}
function cameraOf({ position, target, fov }: View): PerspectiveCamera {
  const c = new PerspectiveCamera(fov, 16 / 9, 0.1, 100);
  c.position.fromArray(position as number[]); c.lookAt(new Vector3(...(target as [number, number, number]))); c.updateMatrixWorld();
  return c;
}
/** Kopf einer Figur zur Zeit `t`: nach ihren Einträgen in der Szene, sonst an ihrem ersten Platz ohne eigenes Flag */
function headAt(scene: Scene, who: string, t: number, flow: Flow): Vector3 | undefined {
  const plays = (scene.plays ?? []).filter((p): p is PlayOf<"figure"> => p.do === "figure" && p.who === who), since = (mark?: string) => { const at = markTime(scene, mark, flow); return at === undefined || at > t ? undefined : t - at; };
  if (plays.length) { const play = activeOf(plays, since), [x, z] = placeAt(play, since(play.mark) ?? -1); return new Vector3(x, HEAD, z); }
  const home = room.characters!.findLast((c) => c.character === who);
  return home && new Vector3(home.x * U, HEAD, home.y * U);
}
const PEOPLE = ["player", ...new Set(room.characters!.map((c) => c.character))];

function speaks(id: string, scene: Scene, flow: Flow): void {
  const starts = shotStarts(scene, (m) => markTime(scene, m, flow));
  for (const { t, name } of flow.events.filter((e) => e.kind === "say" && e.name !== "player")) {
    const now = starts.findLastIndex((s) => s !== undefined && s <= t + 0.01), where = `${id}, Einstellung ${now}, ${t.toFixed(1)} s: ${name}`;
    if (UNSEEN.has(`${id} ${now}`)) continue;
    const camera = cameraOf(viewAt(scene.shots[now]!, t - starts[now]!)), face = headAt(scene, name, t, flow)!, top = face.clone().setY(1.75).project(camera), p = face.clone().project(camera);
    assert.ok(Math.abs(p.x) < 0.85 && p.z < 1, `${where} ist nicht im Bild (${p.x.toFixed(2)})`);
    // Der Balken oben deckt 11 % der Bildhöhe
    assert.ok(top.y < 0.78, `${where} ist oben abgeschnitten (${top.y.toFixed(2)})`);
    const way = new Ray(camera.position, face.clone().sub(camera.position).normalize()), far = camera.position.distanceTo(face);
    for (const other of PEOPLE) {
      const at = other === name ? undefined : headAt(scene, other, t, flow);
      if (at && camera.position.distanceTo(at) < far) assert.ok(way.distanceToPoint(at) > 0.3, `${where}: ${other} steht davor`);
    }
  }
}

test("FA-E-37: In jeder Szene am Abendplatz ist im Bild, wer spricht, und niemand steht davor", () => {
  assert.ok(scenes.length >= 6);
  for (const [id, scene] of scenes) for (const flow of flowsOf(content, scene.on, id)) speaks(id, scene, flow);
});

test("FA-E-37: Am Abendplatz liegen zwischen zwei Schnitten mindestens 1,5 s, auch bis zum Ende der Szene", () => {
  for (const [id, scene] of scenes) for (const flow of scene.on === "cutscene" ? flowsOf(content, "cutscene", id) : []) {
    const starts = shotStarts(scene, (m) => markTime(scene, m, flow)), all = [...starts, flow.t];
    for (const [i, at] of all.entries()) {
      assert.ok(at !== undefined, `${id}: Einstellung ${i} kommt nie`);
      if (i > 0) assert.ok(at - all[i - 1]! >= CUTS_APART - 0.01, `${id}: Einstellung ${i - 1} dauert ${(at - all[i - 1]!).toFixed(1)} s`);
    }
  }
});

test("FA-E-37: Jede Fahrt am Abendplatz geht gerade auf der Blickachse, höchstens 0,2 m je Sekunde", () => {
  for (const [id, scene] of scenes) for (const [i, shot] of scene.shots.entries()) {
    const path = pathOf(shot), a = path[0]!, b = path.at(-1)!, way = new Vector3(...mix(b.position, a.position, 0).map((v, k) => v - a.position[k]!) as [number, number, number]);
    assert.ok(path.length <= 2, `${id}: Einstellung ${i} hat mehr als eine Bewegung`);
    if (path.length < 2) continue;
    assert.ok(way.length() / b.t <= MOST_SPEED, `${id}: Einstellung ${i} fährt ${(way.length() / b.t).toFixed(2)} m/s`);
    const flat = ([x, , z]: readonly number[]) => new Vector3(x, 0, z), axis = flat(a.target).sub(flat(a.position)).normalize();
    assert.ok(Math.abs(way.clone().normalize().dot(axis)) > 0.999, `${id}: Einstellung ${i} fährt quer`);
  }
});
