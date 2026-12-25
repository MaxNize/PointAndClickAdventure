// Prüfseite für tools/check/steps/raumplaetze.mjs: Echte Räume mit allen Paketen des Spiels (Licht, Regie, Effekte, Klang, Physik),
// Figuren und Dateien kommen, gehen und kommen wieder, reihum auf einem Rundgang. Es steht immer nur der Raum, in dem man ist.
// Gezählt wird nach jedem Gehen: was das Kommen neu gebaut hat, was liegen bleibt und ob der alte Raum aus dem Hauptspeicher verschwindet.
import { Mesh, type SkinnedMesh } from "three/webgpu";
import type { Live, Made } from "./liveGpu.ts";
import type { Held } from "./liveHolders.ts";
import { createRoomGame } from "./roomGame.ts";

/** Man ging in `room`, danach ging `left`. `made`: was das Kommen gebaut hat. `full`: Grafikkarte, solange beide standen. Der Rest gilt für danach, `gone`: `left` ist aus dem Hauptspeicher verschwunden. */
export type Round = { room: string; left: string; made: Made; full: Live; live: Live; held: Held & { objects: number; figures: number }; glb: number; gone: boolean };
/** Absichtliche Fehler: `programme` hält niemand fest, ein `zuhörer` meldet sich nicht ab, ein `rest` gibt bei jedem Besuch ein Netz nicht frei. */
export type Fault = "programme" | "zuhörer" | "rest";

/** Der Test im Browser sucht damit im Speicherabbild, wer den Raum hält. */
class MarkedRoot {}

const collect = (globalThis as { gc?: () => void }).gc, wait = (ms: number) => new Promise((next) => setTimeout(next, ms));
async function isGone(ref: WeakRef<object>): Promise<boolean> {
  if (!collect) throw new Error("Der Browser braucht --js-flags=--expose-gc");
  for (let i = 0; i < 20 && ref.deref(); i++) { await wait(50); collect(); }
  return !ref.deref();
}

/** `tour`: Der erste Raum steht am Anfang, danach geht es `laps` Runden weiter und jedes Mal zu ihm zurück. */
export async function checkRoomSeats({ tour, laps, forceWebGL, fault }: { tour: readonly string[]; laps: number; forceWebGL: boolean; fault?: Fault }): Promise<Round[]> {
  const [first, ...others] = tour as [string, ...string[]], game = await createRoomGame({ first, forceWebGL, keep: fault !== "programme" }), { stage, gpu } = game, rounds: Round[] = [];
  const count = () => { let objects = 0, figures = 0; game.scene.traverse((o) => { objects++; if ((o as SkinnedMesh).isSkinnedMesh) figures++; }); return { ...game.held, objects, figures }; };
  const refTo = (id: string) => { const { group } = stage.room(id); group.userData.mark = new MarkedRoot(); return new WeakRef(group); };
  const forget = (id: string) => { const { group } = stage.room(id); game.events.on("transit", () => { group.userData.seen = true; }); };
  /** Einmal gezeichnet und dann nur aus der Szene genommen: Die Puffer bleiben auf der Grafikkarte. */
  const litter = async (id: string) => {
    const { group } = stage.room(id), found: Mesh[] = [];
    group.traverseVisible((o) => { if ((o as Mesh).isMesh && o.userData.target === undefined) found.push(o as Mesh); });
    const [{ geometry, material }] = found as [Mesh], rest = new Mesh(geometry.clone(), material);
    rest.frustumCulled = false;
    group.add(rest);
    await game.run(2);
    rest.removeFromParent();
  };
  const visit = async (left: string, room: string): Promise<Round> => {
    const made = await gpu.count(async () => { await game.enter(room); await game.go(room); await wait(300); }), full = { ...gpu.live }, ref = refTo(left);
    if (fault === "zuhörer") forget(left);
    if (fault === "rest") await litter(room);
    game.leave(left);
    await game.run(3);
    await wait(300);
    return { room, left, made, full, live: { ...gpu.live }, held: count(), glb: game.store.count, gone: await isGone(ref) };
  };
  let here = first;
  for (let lap = 0; lap < laps; lap++) for (const room of [...others, first]) { rounds.push(await visit(here, room)); here = room; }
  game.dispose();
  return rounds;
}
