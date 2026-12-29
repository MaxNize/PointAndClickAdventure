// Prüfstand für die Bilder von Gesprächen und Szenen in `kapitel1`: Er spielt alle Wege im Kern und merkt sich je Satz, wer wo steht und
// welche Kamera gilt. Daraus rechnet er, ob der Sprecher zu sehen ist. Ohne Grafik, Köpfe sind Kugeln über dem Platz der Figur.
import path from "node:path";
import { PerspectiveCamera, type Vector3 } from "three/webgpu";
import { createRuntime } from "@engine/core/runtime/runtime.ts";
import { placementsOf } from "@engine/core/scene/placement.ts";
import type { Condition } from "@engine/core/schema/index.ts";
import { isVisible } from "@engine/core/state/conditions.ts";
import { DEFAULTS, settle, toCommand } from "../../../tools/content/demoPlay.mjs";
import { ROOT } from "../../tools/lib/alias.mjs";
import { readWays } from "../../tools/lib/ways.mjs";
import { applySavedState } from "@engine/core/save/loadState.ts";
import { nodeShotName, PLAYER_SPEAKER, shotName } from "../features/director/dialogShots.ts";
import { content, roomOf, SEATED, worlds } from "./kapitel1Stage.ts";
import { createRoomFrame, METERS_PER_UNIT as U } from "./roomFrame.ts";
import type { RoomCamera } from "./schema.ts";
import { applyFov } from "./viewCamera.ts";

type Who = { id: string; x: number; z: number; /** So viel tiefer liegt der Kopf, wenn sie sitzt (m) */ low?: number };
export type Said = { room: string; /** Gespräch oder Szene */ id: string; scene: boolean; /** Gespräch in einer Szene */ talk?: string; speaker: string; nth: number; camera: string; view: RoomCamera; people: Who[] };
type Mark = number | { when?: object & { says?: string; nth?: number }; mark?: string; after?: number };
type Key = RoomCamera & { t: number };
type Play = { do: string; who?: string; mark?: string; points?: [number, number][]; go?: [number, number][] };
type Scene = { on: string; marks?: Record<string, Mark>; shots: { mark?: string; after?: number; path: string | Key[] }[]; plays?: Play[] };
type Runtime = ReturnType<typeof createRuntime>;

const KIND = 1.14, GROWN = 1.63;
/** Scheitel im Stehen über dem Boden (m), Haare und Mützen eingerechnet. `headOf` rechnet auch das Sitzen */
export const topOf = (id: string) => (/kind-am-incendium/.test(id) ? KIND : GROWN) + 0.02;
const lerp = (a: number, b: number, k: number) => a + (b - a) * Math.min(1, Math.max(0, k));

/** Die laufende Szene: Zeit, erreichte Marken, Sätze je Figur */
function createClock(room: string, id: string, scene: Scene) {
  const reached = new Map<string, number>(), said = new Map<string, number>();
  let now = 0;
  const heard = ({ says, nth = 1 }: { says?: string; nth?: number }) => (says === undefined ? undefined : (said.get(says) ?? 0) >= nth);
  /** Beginn einer Marke, `undefined`, solange sie nicht erreicht ist */
  const fires = (mark: Mark, { state }: Runtime): number | undefined => {
    if (typeof mark === "number") return mark <= now ? mark : undefined;
    const { after = 0, when } = mark;
    if (!when) { const at = startOf(mark.mark) + after; return at <= now ? at : undefined; }
    return heard(when) ?? isVisible(when as Condition, state) ? now + after : undefined;
  };
  const startOf = (mark: string | undefined) => (mark === undefined ? 0 : reached.get(mark) ?? Infinity);
  return {
    count: (who: string) => { const n = (said.get(who) ?? 0) + 1; said.set(who, n); return n; },
    step(rt: Runtime, sec: number) {
      now += sec;
      for (const [name, mark] of Object.entries(scene.marks ?? {})) if (!reached.has(name)) { const at = fires(mark, rt); if (at !== undefined) reached.set(name, at); }
    },
    /** Ansicht eine Sekunde nach jetzt: Dann ist ein Schnitt vorbei, und der Satz ist zu lesen. */
    view(): { name: string; view: RoomCamera } {
      let begin = 0, index = 0;
      scene.shots.forEach((s, i) => { const at = s.mark === undefined && s.after !== undefined ? begin + s.after : startOf(s.mark) + (s.after ?? 0); if (at <= now) { begin = at; index = i; } });
      const { path: keys } = scene.shots[index]!, { cameras } = worlds.get(room)!;
      if (typeof keys === "string") return { name: `Einstellung ${index + 1}`, view: cameras[keys]! };
      const u = now + 1 - begin, next = keys.findIndex((k) => k.t >= u), b = keys.at(next)!, a = keys[Math.max(0, next - 1)] ?? b, k = next < 1 ? 1 : (u - a.t) / (b.t - a.t);
      const mix = (p: readonly number[], q: readonly number[]) => p.map((v, i) => lerp(v, q[i]!, k)) as RoomCamera["position"];
      return { name: `Einstellung ${index + 1}`, view: { position: mix(a.position, b.position), target: mix(a.target, b.target), fov: lerp(a.fov, b.fov, k) } };
    },
    /** Wo eine geführte Figur gerade ist */
    led(who: string): [number, number] | undefined {
      const own = (scene.plays ?? []).filter((p) => p.do === "figure" && p.who === who), run = own.filter((p) => startOf(p.mark) + p.go![0]![0] <= now).at(-1);
      if (!own.length) return undefined;
      if (!run) return own[0]!.points![0];
      const [from, to] = run.go!.at(-1)!, at = lerp(0, run.points!.length - 1, (now - startOf(run.mark) - from) / (to - from)), i = Math.min(run.points!.length - 2, Math.floor(at)), [p, q] = [run.points![Math.max(0, i)]!, run.points![i + 1] ?? run.points![0]!];
      return [lerp(p[0], q[0], at - i), lerp(p[1], q[1], at - i)];
    },
    room, id,
  };
}

/** Wer im Raum steht, geführte Figuren dort, wo die Szene sie gerade hat */
function peopleIn(state: Runtime["state"], clock: ReturnType<typeof createClock> | undefined): Who[] {
  const spot = (id: string, x: number, z: number, rest?: string): Who => { const led = clock?.led(id), [lx, lz] = led ?? [x * U, z * U]; return { id, x: lx, z: lz, low: rest === undefined || led ? 0 : SEATED }; };
  return [spot(PLAYER_SPEAKER, state.player.x, state.player.y), ...placementsOf(roomOf(state.room), state).map((c) => spot(c.character, c.x, c.y, c.rest))];
}
/** Ansicht eines Satzes im Gespräch. `undefined`, wenn eine Szene das Gespräch führt oder das Bild des Raums bleibt */
function talkCamera(room: string, dialog: string, node: string, speaker: string): string | undefined {
  const { cameras, scenes } = worlds.get(room)!;
  return (scenes as Record<string, unknown> | undefined)?.[dialog] ? undefined : [nodeShotName(dialog, node), shotName(dialog, speaker)].find((n) => cameras[n]);
}

/** Jeder Satz auf allen Wegen, je Stand der Figuren einmal. Ein offenes Buch schließt `settle`. Hängt ein Weg, gibt es einen Fehler. */
export function everythingSaid(): Said[] {
  const seen = new Map<string, Said>(), runs = readWays(path.join(ROOT, "kapitel1/wege")).map(({ way }) => way as unknown as { from?: object; steps: object[] });
  for (const { from, steps } of runs) {
    const rt = createRuntime(content, { room: content.game!.startRoom, spawn: content.game!.startSpawn }), { state } = rt;
    let clock: ReturnType<typeof createClock> | undefined, heard: { actor: string; character?: string }[] = [];
    rt.events.on("cutsceneStarted", ({ cutscene }: { cutscene: string }) => { const scene = (worlds.get(state.room)?.scenes as Record<string, Scene> | undefined)?.[cutscene]; if (state.cutscenes.length <= 1) clock = scene && createClock(state.room, cutscene, scene); });
    rt.events.on("cutsceneEnded", () => { if (!state.cutscenes.length) clock = undefined; });
    // Auch ein Gespräch darf seine Szene haben: Dann gilt deren Bild, nicht die Ansichten `gespraech-*`.
    const led = () => { const { dialog, room, cutscenes } = state, id = dialog?.dialog; if (!id || cutscenes.length) return clock; const scene = (worlds.get(room)?.scenes as Record<string, Scene> | undefined)?.[id]; return scene?.on === "dialog" && clock?.id !== id ? createClock(room, id, scene) : clock; };
    const leave = () => { if (!state.cutscenes.length && clock && clock.id !== state.dialog?.dialog) clock = undefined; };
    rt.events.on("say", () => { if (state.speech) heard.push({ ...state.speech }); });
    const note = (speaker: string) => {
      const { room, dialog } = state, live = (clock = led()), nth = live?.count(speaker) ?? 0;
      live?.step(rt, 0);
      const people = peopleIn(state, live), dialogId = dialog?.dialog, put = (said: Omit<Said, "room" | "speaker" | "people">) => {
        const key = JSON.stringify([said.id, speaker, said.nth, said.camera, people.map((w) => [w.id, w.x.toFixed(1), w.z.toFixed(1)])]);
        seen.set(key, { ...said, room, speaker, people });
      };
      if (live?.room === room) { const { name, view } = live.view(); return put({ id: live.id, scene: true, talk: dialogId, nth, camera: name, view }); }
      const name = dialog && talkCamera(room, dialog.dialog, dialog.node, speaker);
      if (name) put({ id: dialogId!, scene: false, nth: 0, camera: name, view: worlds.get(room)!.cameras[name]! });
    };
    const tick = (ms: number) => { rt.tick(ms); leave(); clock?.step(rt, ms / 1000); const now = heard; heard = []; for (const h of now) note(h.actor === PLAYER_SPEAKER ? PLAYER_SPEAKER : h.character ?? h.actor); };
    const watched = Object.create(rt, { tick: { value: tick } }) as Runtime;
    const rest = (after: string) => { if (!settle(watched, DEFAULTS)) throw new Error(`Nach ${after} hängt der Weg in „${state.room}“, die Sätze danach blieben ungeprüft`); };
    rt.start(); rest("dem Start");
    if (from) applySavedState(rt, { schemaVersion: 1, flags: [], inventory: [], ...from } as never);
    for (const step of steps) { const mapped = toCommand(step); if (mapped.ok) rt.dispatch(mapped.command as never); rest(JSON.stringify(step)); }
  }
  return [...seen.values()];
}

const HEAD = 0.15, FACE = 0.2;
const headOf = ({ id, low = 0 }: Who) => topOf(id) - low;
/** Der Kopf im Bild (−1 bis 1), `undefined` hinter der Kamera */
function lookAt({ room, view }: Said) {
  const frame = createRoomFrame(worlds.get(room)!.frame), camera = new PerspectiveCamera(34, 16 / 9, 0.1, 60), at = ([x, y, z]: RoomCamera["position"]) => frame.toWorld([x / U, z / U], y);
  applyFov(camera, view.fov); camera.position.copy(at(view.position)); camera.lookAt(at(view.target)); camera.updateMatrixWorld(true);
  const point = ({ x, z }: Who, h: number) => frame.toWorld([x / U, z / U], h), see = (p: Vector3) => { const v = p.clone().applyMatrix4(camera.matrixWorldInverse); return v.z > -0.1 ? undefined : p.clone().project(camera); };
  return { from: camera.position, point, see };
}

/** Steht eine Figur mit Fuß `foot` und Höhe `top` in der Linie zum Gesicht? Je näher am Sprecher, desto breiter zählt sie. */
function inTheWay(from: Vector3, face: Vector3, foot: Vector3, top: number): boolean {
  const line = face.clone().sub(from), to = foot.clone().sub(from), reach = Math.hypot(line.x, line.z), k = (to.x * line.x + to.z * line.z) / reach ** 2, off = Math.abs(to.x * line.z - to.z * line.x) / reach;
  return k > 0.02 && k < 1 && off < HEAD + 0.06 * k && from.y + line.y * k < foot.y + top;
}

/** Was am Bild eines Satzes nicht stimmt. Steht der Sprecher nicht im Raum (Creta hinter der Tür), zählt der Blickpunkt. */
export function hiddenSpeaker(said: Said): string[] {
  const { from, point, see } = lookAt(said), { people, speaker, view: { target: [x, y, z] } } = said, who = people.find((p) => p.id === speaker && p.z > 0);
  const face = who ? point(who, headOf(who) - FACE) : point({ id: "", x, z }, y), seen = see(face), away = !seen || Math.max(Math.abs(seen.x), Math.abs(seen.y)) > 0.95;
  const others = people.filter((o) => o !== who && o.z > 0 && inTheWay(from, face, point(o, 0), headOf(o)));
  return [...(away ? [`${speaker} nicht im Bild`] : []), ...others.map((o) => `${o.id} steht vor ${speaker}`)];
}

/** Gesichter, die halb hinter dem Kopf des Sprechers hervorsehen. Wer ganz verdeckt ist oder frei danebensteht, zählt nicht. */
export function peeping(said: Said): string[] {
  const { from, point } = lookAt(said), { people, speaker } = said, who = people.find((p) => p.id === speaker && p.z > 0);
  if (!who) return [];
  /** Richtung und halbe Breite des Kopfs, von der Kamera aus (rad) */
  const seen = (p: Who) => { const to = point(p, 0).sub(from), reach = Math.hypot(to.x, to.z); return { at: Math.atan2(to.x, -to.z), half: Math.atan(HEAD / reach), reach }; }, own = seen(who);
  return people.filter((p) => p !== who && p.z > 0).flatMap((p) => { const { at, half, reach } = seen(p), off = Math.abs(at - own.at); return reach > own.reach && off > own.half - half && off < own.half + half ? [`${p.id} sieht hinter ${speaker} hervor`] : []; });
}

/** Köpfe, die oben aus dem Bild ragen, obwohl das Gesicht darunter zu sehen ist. Wer am Rand angeschnitten ist, zählt nicht. */
export function cutHeads(said: Said): string[] {
  const { point, see } = lookAt(said);
  return said.people.filter((p) => p.z > 0).flatMap((p) => {
    const top = see(point(p, headOf(p))), chin = see(point(p, headOf(p) - 0.3));
    return top && chin && Math.abs(top.x) < 0.85 && top.y > 1 && chin.y > -1 && chin.y < 1.6 ? [`${p.id} oben abgeschnitten`] : [];
  });
}
