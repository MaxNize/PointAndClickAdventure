// Aufbau für Tests ganzer Pakete in Node: Räume kommen und gehen, der Browser und die Grafikkarte sind nachgebaut und zählen mit.
import type { TestContext } from "node:test";
import { float } from "three/tsl";
import { Vector3 } from "three/webgpu";
import { createEventBus } from "@engine/core/runtime/events.ts";
import { PLAYER } from "@engine/core/runtime/runtime.ts";
import { createFakeGpu } from "../../tools/lib/fakeGpu.ts";
import type { Feature, SceneEvents, WorldContext } from "../world/context.ts";
import { noCanvas } from "../world/noCanvas.ts";
import { runFeatures } from "../world/runFeatures.ts";
import { createStage } from "../world/stage.ts";
import { assetsOf } from "../world/testAssets.ts";
import { content, newRuntime, worlds } from "../world/testWorld.ts";

export const FIRST = "foyer";
export const settle = () => new Promise((next) => setTimeout(next, 20));

/**
 * Browser zum Zählen: Rechenfäden, Klangquellen, die noch laufen, und Knoten des Mischpults, die noch verbunden sind.
 * `ear`: Ort des Hörers, `spots`: Orte aller Klänge in der Reihenfolge ihres Beginns.
 * `search`: Adresse der Seite. Ohne Titel beginnt das Spiel sofort, mit ihm bleiben die Räume dahinter still (src/app/behindTitle.ts).
 */
function fakeBrowser(t: TestContext, search: string) {
  const counts = { workers: 0, playing: 0, wired: 0 }, audio = { state: "suspended" }, ear = new Vector3(), spots: Vector3[] = [], keep = new Map<string, PropertyDescriptor | undefined>();
  class FakeWorker { onmessage?: (e: { data: unknown }) => void; constructor() { counts.workers++; } terminate() { counts.workers--; } postMessage(m: { id?: number }) { if (m.id !== undefined) queueMicrotask(() => this.onmessage?.({ data: { id: m.id, clip: { rate: 8000, channels: [new Float32Array(8)] } } })); } }
  const param = () => ({ value: 0, cancelScheduledValues() {}, setTargetAtTime() {} });
  const node = () => { let on = false; return { gain: param(), frequency: param(), playbackRate: param(), connect<T>(to: T) { if (!on) counts.wired++; on = true; return to; }, disconnect() { if (on) counts.wired--; on = false; } }; };
  const source = () => { const s = { ...node(), buffer: { duration: 1 }, onended: undefined as (() => void) | undefined, start() { counts.playing++; }, stop() { counts.playing--; s.onended?.(); } }; return s; };
  class FakeAudio { currentTime = 0; destination = {}; listener = { setPosition: (x: number, y: number, z: number) => { ear.set(x, y, z); }, setOrientation() {} }; createGain = node; createBiquadFilter = node; createWaveShaper = node; createConvolver = node; createBufferSource = source; createBuffer = () => ({ duration: 1, copyToChannel() {} }); resume = async () => { audio.state = "running"; }; suspend = async () => { audio.state = "suspended"; }; close = async () => {}; }
  const window = new EventTarget(), stub = { Worker: FakeWorker, AudioContext: FakeAudio, PannerNode: function (_: unknown, o: Record<"positionX" | "positionY" | "positionZ", number>) { spots.push(new Vector3(o.positionX, o.positionY, o.positionZ)); return node(); }, window, document: Object.assign(new EventTarget(), { hidden: false }), location: { search }, localStorage: { getItem: () => null, setItem() {} } };
  for (const [name, value] of Object.entries(stub)) { keep.set(name, Object.getOwnPropertyDescriptor(globalThis, name)); Object.defineProperty(globalThis, name, { value, configurable: true, writable: true }); }
  t.after(() => { for (const [name, before] of keep) if (before) Object.defineProperty(globalThis, name, before); else Reflect.deleteProperty(globalThis, name); });
  return { counts, audio, ear, spots, show: () => document.dispatchEvent(new Event("visibilitychange")), click: () => window.dispatchEvent(new Event("pointerdown")) };
}

/** `rooms`: Räume, wie sie in world3d stehen. `player`: Ort der Spielfigur, ohne ihn gibt es keine. `muted`: Ton in den Einstellungen aus */
type Options = { rooms?: typeof worlds; player?: Vector3; muted?: boolean };
/** Bühne, Laufzeit und Pakete wie im Spiel, ohne Grafikkarte und ohne Browser */
export async function setup(t: TestContext, modules: Record<string, Feature>, first = FIRST, search = "?title=0", { rooms = worlds, player, muted = false }: Options = {}) {
  noCanvas(t);
  const errors = t.mock.method(console, "error", () => {}).mock;
  t.mock.method(console, "warn", () => {});
  const browser = fakeBrowser(t, search), gpu = await createFakeGpu(), { scene, renderer, camera } = gpu, heard = { on: 0 }, events = createEventBus<SceneEvents>();
  const on = events.on.bind(events) as (type: string, listener: unknown) => () => void;
  Object.assign(events, { on: (type: string, listener: unknown) => { heard.on++; const off = on(type, listener); return () => { heard.on--; off(); }; } });
  const stage = createStage({ scene, content, worlds: rooms, assets: assetsOf(first), rooms: [first], onHit() {} }), graphics = { values: { base: "hoch", heat: false, upscale: "native" }, listeners: new Set<() => void>(), subscribe(f: () => void) { graphics.listeners.add(f); return () => graphics.listeners.delete(f); } };
  const runtime = newRuntime(first), settings = { values: { volume: 1, muted, music: true }, graphics, subscribe: () => () => {}, set() {} }, host = { runtime, held: false };
  const ctx = { stage, scene, renderer, camera, events, settings, host, view: { exposure: 1, light: 1 }, actor: (key: string) => (player && key === PLAYER ? { root: { position: player } } : undefined), pipeline: { sceneDepth: float(1), addOverlay: () => () => {}, setFloorEffects() {}, controls: { blur: { value: 0 } } } } as unknown as WorldContext;
  stage.show([first]);
  const all = runFeatures(ctx, modules), tick = () => all.update({ dt: 0.1, time: 1 });
  const come = (room: string, assets = assetsOf(room)) => { stage.add(room, assets); all.enter(room); stage.show([first, room], { all: true }); tick(); };
  const go = (room: string) => { stage.show([first]); all.leave(room); stage.remove(room); tick(); };
  const problems = () => errors.calls.map((c) => String(c.arguments[0])).filter((m) => m.startsWith("feature."));
  return { ...browser, gpu, camera, host, stage, runtime, events, come, go, tick, heard, problems, graphics, /** Node merkt sich zu jeder Meldung den Aufrufstapel, und der hält den Raum. */ forget: () => errors.resetCalls() };
}
