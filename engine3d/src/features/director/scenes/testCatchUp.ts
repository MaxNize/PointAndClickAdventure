// Nur für Tests: das Testspiel für das Überspringen (FA-E-41), abgeglichen wie in startGame.ts.
import type { Scene } from "../../../world/sceneSchema.ts";
import { HOF, playScenes, point, run, STUBE, wait } from "./testScenes.ts";

export const flag = (name: string) => ({ type: "setFlag", flag: name }), scene = (how: "gleiten" | "schnitt", x: number): Scene => ({ on: "cutscene", shots: [{ how, path: [point(0, [x, 1.7, 7])] }] });
export const LAMP = { signals: { lampe: { when: { flag: "an" }, drives: [{ do: "glow", node: "part:glut", ms: 4000, on: 1, off: 0 }] } } };
export const go = (room: string, spawn: string) => ({ type: "changeRoom", room, spawn });
export const steps = [wait(1), flag("an"), wait(4)];

/** Hof und Stube mit einer Lampe, die nach einem Flag 4 s braucht, und den Sequenzen dazu */
export function play(t: Parameters<typeof playScenes>[0], more: Parameters<typeof playScenes>[1] = {}) {
  const game = playScenes(t, {
    hof: { mit: scene("schnitt", 1), fort: scene("schnitt", 1), danach: scene("gleiten", 4) }, edit(hof, stube) { Object.assign(hof, LAMP); Object.assign(hof.cameras.standard!, { follow: { center: 3, deadZone: 0, factor: 0.2 } }); Object.assign(stube, LAMP); },
    cutscenes: { mit: steps, ohne: steps, danach: [wait(9)], fort: [...steps, go(STUBE, "angekommen")], still: [...steps, go(STUBE, "angekommen")], wieder: [...steps, go(HOF, "zurueck")] }, ...more,
  }), { stage, runtime, events, actors, camera } = game;
  // Wie in startGame.ts: Jedes Flag gleicht den Raum ab, und wer im selben Raum neu ankommt, steht sofort dort.
  runtime.events.on("flagChanged", () => stage.sync(runtime.state));
  runtime.events.on("roomEntered", ({ room }) => { if (room === stage.active.id) { stage.sync(runtime.state, { snap: true, room }); actors.reset(room, { player: true }); } });
  let caught = 0;
  events.on("caughtUp", () => { caught++; });
  const glow = (room = HOF) => +stage.room(room).drives.glow.get("part:glut")!.toFixed(3);
  /** Höchstens so weit rückt die Kamera in einem Bild, m */
  const most = (sec: number) => { let at = camera.position.clone(), far = 0; game.wait(sec, () => { far = Math.max(far, camera.position.distanceTo(at)); at = camera.position.clone(); }); return far; };
  const start = (id: string, sec = 0.5) => { game.begin(run(id)); game.wait(sec); camera.userData.cut = false; };
  const home = { position: camera.position.clone(), target: camera.position.clone().add(camera.getWorldDirection(camera.position.clone())), fov: camera.fov };
  return { ...game, home, glow, most, start, caught: () => caught };
}
