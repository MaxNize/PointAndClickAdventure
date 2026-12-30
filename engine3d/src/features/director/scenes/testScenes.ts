// Nur für Tests: Szenen in der echten Regie, ohne Browser, im Testspiel mit zwei Räumen (world/testPassages.ts).
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import type { Feature, WorldContext } from "../../../world/context.ts";
import type { GameBlocks } from "../../../world/gameExtras.ts";
import { createHeldPlaces } from "../../../world/held.ts";
import { METERS_PER_UNIT } from "../../../world/roomFrame.ts";
import type { Give, Scene } from "../../../world/sceneSchema.ts";
import { finish } from "../../../world/steps.ts";
import { HOF, playPassages, STUBE, type playWorld } from "../../../world/testPassages.ts";
import { calmOf, type Pose } from "./calm.ts";

registerHooks({ resolve: (name, context, next) => next(name === "@game" ? new URL("../../../world/noExtras.ts", import.meta.url).href : name, context) });
const { default: extras } = await import("@game"), { default: director } = await import("../index.ts");

export { HOF, STUBE };
type V3 = [number, number, number];
export type Point = { t: number; position: V3; target: V3; fov: number };
export const point = (t: number, position: V3, target: V3 = [6, 1.2, 2], fov = 28): Point => ({ t, position, target, fov });
export const say = (text = "Ein Satz.") => ({ type: "say", text });
export const wait = (sec: number) => ({ type: "wait", ms: sec * 1000 });
export const run = (cutscene: string) => ({ type: "startCutscene", cutscene });

/** Partnerin der Gespräche, eine Figur mit Graukasten. Lio steht am Anfang schon dort, wo man mit ihr spricht. */
export const PARTNER = "vita";
const HERE = { x: 900, y: 700 };
/** Der Hof mit der Partnerin, die jedes dieser Gespräche beginnt */
function hofWith(dialogs: readonly string[]) {
  const read = (file: string) => readFileSync(new URL(`../../../../e2e/fixtures/durchgaenge/content/${file}`, import.meta.url), "utf8");
  const room = JSON.parse(read(`rooms/${HOF}/room.json`)) as object, figure = { id: PARTNER, name: "Vita", height: 340, speed: 300, textColor: "#ffffff", pivots: { side: {}, front: {}, back: {} } };
  const partner = { character: PARTNER, x: 1200, y: 700, facing: "left", walkTo: HERE, verbs: { look: [say()], talk: dialogs.map((dialog) => ({ type: "startDialog", dialog })) } };
  return { [`rooms/${HOF}/room.json`]: { ...room, characters: [partner] }, [`characters/${PARTNER}/character.json`]: figure, [`characters/${PARTNER}/character.svg`]: read("characters/lio/character.svg") };
}

type FakeElement = { tag: string; textContent: string; style: Record<string, string> & { setProperty(k: string, v: string): void }; children: FakeElement[]; all(tag: string): FakeElement[]; append(...more: FakeElement[]): void; remove(): void };
/** So viel Seite, wie die Schrift im Bild braucht */
function fakeElement(tag: string): FakeElement {
  let parent: FakeElement | undefined;
  const e = {
    tag, textContent: "", dataset: {}, children: [] as FakeElement[], style: { setProperty(k: string, v: string) { (this as unknown as Record<string, string>)[k] = v; } }, setAttribute() {},
    all: (wanted: string): FakeElement[] => e.children.flatMap((c) => [...(c.tag === wanted ? [c] : []), ...c.all(wanted)]),
    append(...more: (FakeElement & { into(p: FakeElement): void })[]) { for (const c of more) c.into(e as unknown as FakeElement); e.children.push(...more); },
    into(p: FakeElement) { parent = p; }, remove() { parent?.children.splice(parent.children.indexOf(e as unknown as FakeElement), 1); },
  };
  return e as unknown as FakeElement;
}

type Edit = NonNullable<Parameters<typeof playPassages>[1]>["edit"];
/** Verbindet Hof und Stube mit einer Tür statt mit Blende und Schnitt */
export const withDoor: NonNullable<Edit> = (hof, stube) => {
  const door = { asset: "probe-tor", leaf: 90 };
  delete hof.passages; delete stube.passages;
  Object.assign(stube.frame, { position: [0, 0, -4.5] });
  hof.doors = { "hotspot-gefaehrt": door }; hof.assets.push({ id: door.asset, at: [600, 0] });
  stube.doors = { "hotspot-klingel": door }; stube.assets.push({ id: door.asset, at: [600, 900] });
};

type Setup = { /** Weitere Dateien des Inhalts, Pfad ab `content/` */ files?: Readonly<Record<string, object | string>>; /** Modelle der Figuren */ bodies?: NonNullable<Parameters<typeof playPassages>[1]>["bodies"]; /** effekte.json je Raum */ effects?: Record<string, object>; hof?: Record<string, Scene>; /** Übergaben im Hof und in der Stube */ gives?: Record<string, Give>; stubeGives?: Record<string, Give>; stube?: Record<string, Scene>; cutscenes?: Record<string, object[]>; dialogs?: Record<string, { sentences?: number; /** Sprecher je Satz, statt `sentences` */ speakers?: string[]; effects?: object[]; options?: object[] }>; /** Ansichten `gespraech-*` des Hofs. Mit ihnen steht dort die Partnerin. */ views?: Record<string, object>; ready?: string[]; blocks?: GameBlocks; edit?: Edit };
export function playScenes(t: { after(fn: () => void): void }, { hof = {}, gives, stubeGives, stube = {}, cutscenes = {}, dialogs = {}, views, ready, blocks, edit, effects, bodies, files = {} }: Setup) {
  const lines = (speakers: string[]) => speakers.map((speaker, i) => ({ speaker, text: `Satz ${i + 1}` }));
  const more = { ...files, ...Object.fromEntries([
    ...Object.entries(views ? hofWith(Object.keys(dialogs)) : {}),
    ...Object.entries(cutscenes).map(([id, steps]) => [`cutscenes/${id}.json`, { id, steps }]),
    ...Object.entries(dialogs).map(([id, { sentences = 0, speakers = Array<string>(sentences).fill("player"), effects, options }]) => [`dialogs/${id}.json`, { id, start: "a", nodes: { a: { lines: lines(speakers), ...(effects && { effects }), ...(options && { options }) } } }]),
  ]) };
  const game = playPassages(t, { more, edit: (own, other) => { Object.assign(own.cameras, views); edit?.(own, other); }, scenes: { [HOF]: { scenes: hof, gives }, [STUBE]: { scenes: stube, gives: stubeGives } }, ...(ready && { ready }), ...(effects && { effects }), ...(bodies && { bodies }) });
  return direct(t, game, blocks);
}
const whole = (part: ReturnType<NonNullable<ReturnType<Feature>["room"]>>) => (part && "next" in part ? finish(part) : part);
/** Die echte Regie über einer Welt aus testPassages.ts */
export function direct(t: { after(fn: () => void): void }, game: ReturnType<typeof playWorld>, blocks?: GameBlocks) {
  const { window, location } = globalThis, { host, stage, camera, events, look, actors, runtime } = game;
  Object.assign(globalThis, { window: new EventTarget(), location: { search: "?title=0" } });
  let ui = true, stays = false;
  const held = createHeldPlaces();
  const body = fakeElement("body"), canvas = document.createElement;
  Object.assign(document, { body, createElement: (tag: string) => (tag === "canvas" ? canvas.call(document, tag) : fakeElement(tag)), documentElement: { toggleAttribute: (name: string, on: boolean) => { if (name === "data-scene-no-ui") ui = !on; if (name === "data-scene-stays") stays = on; } } });
  look.sway = { roll: 0, drift: 0, zoom: 0, sec: 4 };
  const ctx = { host, stage, camera, events, view: look, actor: actors.view, held, renderer: { domElement: new EventTarget() }, settings: { values: { compare: 0 } } } as unknown as WorldContext;
  if (blocks) extras.blocks = blocks;
  const feature = director(ctx), parts = new Map([...stage.rooms.values()].map((room) => [room.id, whole(feature.room?.(room))]));
  for (const id of stage.rooms.keys()) feature.warmed?.(id);
  const leave = (id: string) => { parts.get(id)?.dispose(); parts.delete(id); }, all = () => { for (const id of [...parts.keys()]) leave(id); };
  t.after(() => { all(); delete extras.blocks; feature.dispose(); Object.assign(globalThis, { window, location }); });
  /** Kamera in Metern des Raums, das Ziel 5 m voraus */
  const pose = (): Pose => {
    const { frame, world } = stage.active, local = (v: typeof camera.position): V3 => { const [x, y] = frame.toPlan(v); return [x * METERS_PER_UNIT, v.y - world.frame.position[1], y * METERS_PER_UNIT]; };
    return { position: local(camera.position), target: local(camera.getWorldDirection(camera.position.clone()).multiplyScalar(5).add(camera.position)) };
  };
  const step = (sec = 1 / 60) => { game.frame(sec); for (const part of parts.values()) part?.update?.({ dt: sec, time: 0 }); feature.update!({ dt: sec, time: 0 }); };
  return {
    ...game, step, pose, marks: () => [...stage.marks.names].map((n) => n.replace("szene.", "")),
    /** `each` nach jedem Bild */
    wait(sec: number, each: () => void = () => {}) { for (let i = 0; i < Math.round(sec * 60); i++) { step(); each(); } },
    begin: (...effects: object[]) => runtime.runEffects(effects as Parameters<typeof runtime.runEffects>[0]),
    skip: () => runtime.dispatch({ type: "skip" }),
    /** Schrift im Bild: ihre Zeilen und wie weit sie da sind */
    texts: () => body.children.map((e) => ({ share: Number(e.style.opacity), lines: e.all("p").map((p) => ({ text: p.textContent, share: Number(p.style.opacity) })) })),
    dispose: all, leave,
    /** Ein Raum kommt dazu. Bis `warmed` ist alles an ihm zu sehen, damit es übersetzt wird. */
    enter(id: string) { parts.set(id, whole(feature.room?.(stage.room(id)))); }, warmed: (id: string) => feature.warmed?.(id),
    /** Sind Knöpfe und Inventar zu sehen? */
    ui: () => ui,
    /** Bleibt von der Endkarte nur der Knopf? */
    stays: () => stays,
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
