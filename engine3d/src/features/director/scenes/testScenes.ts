// Nur für Tests: Szenen in der echten Regie, ohne Browser, im Testspiel mit zwei Räumen (world/testPassages.ts).
import { registerHooks } from "node:module";
import type { WorldContext } from "../../../world/context.ts";
import { METERS_PER_UNIT } from "../../../world/roomFrame.ts";
import type { Scene } from "../../../world/sceneSchema.ts";
import { HOF, playPassages, STUBE } from "../../../world/testPassages.ts";
import { calmOf, type Pose } from "./calm.ts";

registerHooks({ resolve: (name, context, next) => next(name === "@game" ? new URL("../../../world/noExtras.ts", import.meta.url).href : name, context) });
const { default: director } = await import("../index.ts");

export { HOF, STUBE };
type V3 = [number, number, number];
export type Point = { t: number; position: V3; target: V3; fov: number };
export const point = (t: number, position: V3, target: V3 = [6, 1.2, 2], fov = 28): Point => ({ t, position, target, fov });
export const say = (text = "Ein Satz.") => ({ type: "say", text });
export const wait = (sec: number) => ({ type: "wait", ms: sec * 1000 });
export const run = (cutscene: string) => ({ type: "startCutscene", cutscene });

type Setup = { hof?: Record<string, Scene>; stube?: Record<string, Scene>; cutscenes?: Record<string, object[]>; dialogs?: Record<string, { sentences: number; effects?: object[] }>; ready?: string[] };
export function playScenes(t: { after(fn: () => void): void }, { hof = {}, stube = {}, cutscenes = {}, dialogs = {}, ready }: Setup) {
  const { window, location } = globalThis;
  Object.assign(globalThis, { window: new EventTarget(), location: { search: "?title=0" } });
  const lines = (n: number) => Array.from({ length: n }, (_, i) => ({ speaker: "player", text: `Satz ${i + 1}` }));
  const more = Object.fromEntries([
    ...Object.entries(cutscenes).map(([id, steps]) => [`cutscenes/${id}.json`, { id, steps }]),
    ...Object.entries(dialogs).map(([id, { sentences, effects }]) => [`dialogs/${id}.json`, { id, start: "a", nodes: { a: { lines: lines(sentences), ...(effects && { effects }) } } }]),
  ]);
  const game = playPassages(t, { more, scenes: { [HOF]: { scenes: hof }, [STUBE]: { scenes: stube } }, ...(ready && { ready }) }), { host, stage, camera, events, look, actors, runtime } = game;
  let ui = true;
  Object.assign(document, { documentElement: { toggleAttribute: (_name: string, off: boolean) => { ui = !off; } } });
  look.sway = { roll: 0, drift: 0, zoom: 0, sec: 4 };
  const ctx = { host, stage, camera, events, view: look, actor: actors.view, renderer: { domElement: new EventTarget() }, settings: { values: { compare: 0 } } } as unknown as WorldContext;
  const feature = director(ctx);
  t.after(() => { feature.dispose(); Object.assign(globalThis, { window, location }); });
  /** Kamera in Metern des Raums, das Ziel 5 m voraus */
  const pose = (): Pose => {
    const { frame, world } = stage.active, local = (v: typeof camera.position): V3 => { const [x, y] = frame.toPlan(v); return [x * METERS_PER_UNIT, v.y - world.frame.position[1], y * METERS_PER_UNIT]; };
    return { position: local(camera.position), target: local(camera.getWorldDirection(camera.position.clone()).multiplyScalar(5).add(camera.position)) };
  };
  const step = (sec = 1 / 60) => { game.frame(sec); feature.update!({ dt: sec, time: 0 }); };
  return {
    ...game, step, pose, marks: () => [...stage.marks.names].map((n) => n.replace("szene.", "")),
    /** `each` nach jedem Bild */
    wait(sec: number, each: () => void = () => {}) { for (let i = 0; i < Math.round(sec * 60); i++) { step(); each(); } },
    begin: (...effects: object[]) => runtime.runEffects(effects as Parameters<typeof runtime.runEffects>[0]),
    skip: () => runtime.dispatch({ type: "skip" }),
    /** Sind Knöpfe und Inventar zu sehen? */
    ui: () => ui,
    /** Ort, Balken und Belichtung, gerundet */
    shot: () => ({ at: pose().position.map((v) => +v.toFixed(3)), letterbox: +look.letterbox.toFixed(3), exposure: +look.exposure.toFixed(3), owner: camera.userData.shot as string | undefined }),
  };
}

/** Ruhemaße einer gespielten Fahrt mit 60 Bildern je Sekunde */
export function calmOfFrames(poses: readonly Pose[]) {
  // calmOf misst mit Schritten von 0,02 s, dazwischen liegt kein Bild: Ein Bild steht deshalb für 0,02 s, die Werte werden zurückgerechnet.
  const k = 0.02 * 60, calm = calmOf((t) => poses[Math.min(poses.length - 1, Math.max(0, Math.round(t / 0.02)))]!, 0, (poses.length - 1) * 0.02, 0.02);
  const most = (of: "pull" | "pan" | "tilt" | "twist") => Math.max(...calm.map((c) => Math.abs(c[of])));
  return { pull: most("pull") * k ** 2, pan: most("pan") * k, tilt: most("tilt") * k, twist: most("twist") * k ** 2 };
}
