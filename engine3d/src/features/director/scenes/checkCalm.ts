// Prüft, ob die Kamera einer Szene ruhig bleibt (FA-E-41): jede Einstellung, jeder Übergang und die Rückfahrt, auch wenn jemand
// schnell weiterklickt. Die Grenzen gelten für jede Kamerafahrt und werden nicht gelockert.
import type { Issue } from "../../../world/issues.ts";
import type { Room3D } from "../../../world/schema.ts";
import type { Scene } from "../../../world/sceneSchema.ts";
import { standardView } from "../../../world/standardView.ts";
import { backAt, backSec } from "./back.ts";
import { calmOf, LIMITS, type Calm } from "./calm.ts";
import { markTime, shotStarts, timeOf, type Flow } from "./flow.ts";
import { createGlide, poseOf, viewOf, type View } from "./glide.ts";
import { compileShot, lengthOf } from "./track.ts";

const UNITS = { pull: ["Beschleunigung", "m/s²"], pan: ["Schwenk", "°/s"], tilt: ["Neigen", "°/s"], twist: ["Drehbeschleunigung", "°/s²"] } as const;
/** So viele Sekunden liegen in der Prüfung zwischen zwei Auslösern, wenn der Spieler das Tempo bestimmt */
const PACES = [0.3, 1, 3, 8, 20], CUTS_APART = 1, EPS = 1e-6;

export type Live = { i: number; start: number };
/** Einstellungen, die wirklich gezeigt werden: Es gilt immer die letzte der Liste, deren Beginn erreicht ist. Überholte entfallen. */
export function liveShots(starts: readonly (number | undefined)[]): Live[] {
  let until = Infinity;
  const live: Live[] = [];
  for (let i = starts.length - 1; i >= 0; i--) {
    const start = starts[i];
    if (start === undefined || start >= until) continue;
    until = start;
    live.unshift({ i, start });
  }
  return live;
}

/** Kamera der Szene mit diesen Einstellungen. `done`: Ab dann steht sie, das letzte Gleiten und der Weg der letzten Einstellung sind fertig. */
export function rideOf(scene: Scene, world: Room3D, live: readonly Live[]) {
  const { position, target, fov } = standardView(world), home = viewOf(position, target, fov), glide = createGlide(home);
  let done = 0;
  for (const { i, start } of live) {
    const shot = scene.shots[i]!, { born, sec } = glide.go(start, compileShot(shot, { world }, () => home), shot.how === "schnitt" ? 0 : shot.sec);
    done = born + Math.max(sec, lengthOf(shot));
  }
  return { viewAt: glide.viewAt, home, done };
}

export type Pace = { live: Live[]; /** Die Abstände stehen fest und hängen nicht am Klick. */ fixed: boolean };
/** Zeiten der Einstellungen: aus dem Ablauf, wenn er feststeht, sonst je Klicktempo */
export function paces(scene: Scene, flows: readonly Flow[]): Pace[] {
  if (scene.on === "cutscene" && flows.every((f) => !f.open)) return flows.map((f) => ({ live: liveShots(shotStarts(scene, (m) => markTime(scene, m, f))), fixed: true }));
  const marks = scene.marks ?? {}, order = Object.keys(marks).filter((m) => typeof marks[m] === "object" && "when" in marks[m]);
  return PACES.map((sec) => ({ live: liveShots(shotStarts(scene, (m) => timeOf(marks, m, (_when, name) => (order.indexOf(name) + 1) * sec))), fixed: sec > CUTS_APART }));
}

const worst = (calm: readonly Calm[]) => (Object.keys(LIMITS) as (keyof typeof LIMITS)[]).flatMap((of) => {
  const c = calm.reduce<Calm | undefined>((most, now) => (!most || Math.abs(now[of]) > Math.abs(most[of]) ? now : most), undefined);
  return c && Math.abs(c[of]) > LIMITS[of] ? [{ of, t: c.t, value: Math.abs(c[of]) }] : [];
});
type Found = { path: string; message: string };
const say = (path: string, { of, t, value }: ReturnType<typeof worst>[number], hint: string): Found =>
  ({ path, message: `die Kamera ruckt bei ${t.toFixed(1)} s: ${UNITS[of][0]} ${value.toFixed(1)} ${UNITS[of][1]}, erlaubt sind ${LIMITS[of]}. ${hint}` });

/** Rückfahrt zur Folgekamera */
function checkBack({ back }: Scene, from: View, home: View): Found[] {
  if (back === "stay" || back === 0) return [];
  const sec = back ?? backSec(from, home), calm = calmOf(backAt(from, home, sec), 0, sec, 0.05); // 0 s: ein Schnitt, nichts zu messen
  return worst(calm).map((w) => say("back", w, "„back“ weglassen, größer wählen oder mit 0 schneiden"));
}

const checkCuts = (cuts: readonly Live[]): Found[] => cuts.slice(1).flatMap(({ i, start }, n) => {
  const apart = start - cuts[n]!.start;
  return apart < CUTS_APART ? [{ path: `shots[${i}]`, message: `der Schnitt kommt ${apart.toFixed(1)} s nach dem vorigen, mindestens ${CUTS_APART} s` }] : [];
});

function checkPace(scene: Scene, world: Room3D, { live, fixed }: Pace, returns: boolean): Found[] {
  if (live.length === 0) return [];
  const { viewAt, home, done: end } = rideOf(scene, world, live), cuts = live.filter(({ i }) => scene.shots[i]!.how === "schnitt"), edges = [0, ...cuts.map((c) => c.start), end];
  // Ein Schnitt zählt nicht als Bewegung, deshalb wird zwischen den Schnitten gemessen.
  const moves = edges.slice(0, -1).flatMap((from, n) => worst(calmOf((t) => poseOf(viewAt(t)), from + EPS, edges[n + 1]! - EPS, 0.05)));
  const shotAt = (t: number) => live.findLast(({ start }) => start <= t + 0.05)?.i ?? 0;
  return [...moves.map((w) => say(`shots[${shotAt(w.t)}]`, w, "Mehr Zeit geben, näher zusammenrücken oder schneiden")), ...(fixed ? checkCuts(cuts) : []), ...(returns ? checkBack(scene, viewAt(end), home) : [])];
}

/** Höchstens eine Meldung je Stelle, die erste. `returns`: Nach der Szene geht es in demselben Raum weiter, die Kamera fährt zurück. */
export function checkCalm(scene: Scene, world: Room3D, flows: readonly Flow[], returns: boolean, add: (code: string, path: string, message: string) => void): void {
  const seen = new Set<string>();
  for (const pace of paces(scene, flows)) for (const { path, message } of checkPace(scene, world, pace, returns)) {
    if (seen.has(path)) continue;
    seen.add(path);
    add("scene.jerky" satisfies Issue["code"], path, message);
  }
}
