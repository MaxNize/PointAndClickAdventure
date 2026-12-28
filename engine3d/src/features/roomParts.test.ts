// Je Paket: Raum kommt, geht, kommt wieder. Danach gibt es so viele Lampen, Zuhörer, Stimmen und Rechenfäden wie davor.
import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { setFlagsFromString } from "node:v8";
import { runInNewContext } from "node:vm";
import { float } from "three/tsl";
import { BoxGeometry, Group, InstancedMesh, MeshBasicMaterial, type Object3D } from "three/webgpu";
import { createEventBus } from "@engine/core/runtime/events.ts";
import { createFakeGpu } from "../../tools/lib/fakeGpu.ts";
import type { Feature, SceneEvents, WorldContext } from "../world/context.ts";
import { deviceLoss } from "../render/deviceLoss.ts";
import { noCanvas } from "../world/noCanvas.ts";
import { runFeatures } from "../world/runFeatures.ts";
import { createStage } from "../world/stage.ts";
import { assetsOf } from "../world/testAssets.ts";
import { content, newRuntime, worlds } from "../world/testWorld.ts";
import effects from "./effects/index.ts";
import { EFFECTS } from "./effects/registry.ts";
import physics from "./physics/index.ts";
import sound from "./sound/index.ts";

const FIRST = "foyer", ROOM = "werkstatt";

/** Browser zum Zählen: Rechenfäden, Klangquellen, die noch laufen, und Knoten des Mischpults, die noch verbunden sind */
/** `search`: Adresse der Seite. Ohne Titel beginnt das Spiel sofort, mit ihm bleiben die Räume dahinter still (src/app/behindTitle.ts). */
function fakeBrowser(t: TestContext, search: string) {
  const counts = { workers: 0, playing: 0, wired: 0 }, audio = { state: "suspended" }, keep = new Map<string, PropertyDescriptor | undefined>();
  class FakeWorker { onmessage?: (e: { data: unknown }) => void; constructor() { counts.workers++; } terminate() { counts.workers--; } postMessage(m: { id?: number }) { if (m.id !== undefined) queueMicrotask(() => this.onmessage?.({ data: { id: m.id, clip: { rate: 8000, channels: [new Float32Array(8)] } } })); } }
  const param = () => ({ value: 0, cancelScheduledValues() {}, setTargetAtTime() {} });
  const node = () => { let on = false; return { gain: param(), frequency: param(), playbackRate: param(), connect<T>(to: T) { if (!on) counts.wired++; on = true; return to; }, disconnect() { if (on) counts.wired--; on = false; } }; };
  const source = () => { const s = { ...node(), buffer: { duration: 1 }, onended: undefined as (() => void) | undefined, start() { counts.playing++; }, stop() { counts.playing--; s.onended?.(); } }; return s; };
  class FakeAudio { currentTime = 0; destination = {}; listener = { setPosition() {}, setOrientation() {} }; createGain = node; createBiquadFilter = node; createWaveShaper = node; createConvolver = node; createBufferSource = source; createBuffer = () => ({ duration: 1, copyToChannel() {} }); resume = async () => { audio.state = "running"; }; suspend = async () => { audio.state = "suspended"; }; close = async () => {}; }
  const window = new EventTarget(), stub = { Worker: FakeWorker, AudioContext: FakeAudio, PannerNode: function () { return node(); }, window, document: Object.assign(new EventTarget(), { hidden: false }), location: { search }, localStorage: { getItem: () => null, setItem() {} } };
  for (const [name, value] of Object.entries(stub)) { keep.set(name, Object.getOwnPropertyDescriptor(globalThis, name)); Object.defineProperty(globalThis, name, { value, configurable: true, writable: true }); }
  t.after(() => { for (const [name, before] of keep) if (before) Object.defineProperty(globalThis, name, before); else Reflect.deleteProperty(globalThis, name); });
  return { counts, audio, show: () => document.dispatchEvent(new Event("visibilitychange")), click: () => window.dispatchEvent(new Event("pointerdown")) };
}

async function setup(t: TestContext, modules: Record<string, Feature>, first = FIRST, search = "?title=0") {
  noCanvas(t);
  const errors = t.mock.method(console, "error", () => {}).mock;
  t.mock.method(console, "warn", () => {});
  const browser = fakeBrowser(t, search), gpu = await createFakeGpu(), { scene, renderer, camera } = gpu, heard = { on: 0 }, events = createEventBus<SceneEvents>();
  const on = events.on.bind(events) as (type: string, listener: unknown) => () => void;
  Object.assign(events, { on: (type: string, listener: unknown) => { heard.on++; const off = on(type, listener); return () => { heard.on--; off(); }; } });
  const stage = createStage({ scene, content, worlds, assets: assetsOf(first), rooms: [first], onHit() {} }), graphics = { values: { base: "hoch", heat: false, upscale: "native" }, listeners: new Set<() => void>(), subscribe(f: () => void) { graphics.listeners.add(f); return () => graphics.listeners.delete(f); } };
  const runtime = newRuntime(first), settings = { values: { volume: 1, muted: false, music: true }, graphics, subscribe: () => () => {}, set() {} };
  const ctx = { stage, scene, renderer, camera, events, settings, host: { runtime }, view: { exposure: 1, light: 1 }, actor: () => undefined, pipeline: { sceneDepth: float(1), addOverlay: () => () => {}, setFloorEffects() {}, controls: { blur: { value: 0 } } } } as unknown as WorldContext;
  stage.show([first]);
  const all = runFeatures(ctx, modules), tick = () => all.update({ dt: 0.1, time: 1 });
  const come = (room: string, assets = assetsOf(room)) => { stage.add(room, assets); all.enter(room); stage.show([first, room], { all: true }); tick(); };
  const go = (room: string) => { stage.show([first]); all.leave(room); stage.remove(room); tick(); };
  const problems = () => errors.calls.map((c) => String(c.arguments[0])).filter((m) => m.startsWith("feature."));
  return { ...browser, gpu, stage, runtime, events, come, go, tick, heard, problems, graphics, /** Node merkt sich zu jeder Meldung den Aufrufstapel, und der hält den Raum. */ forget: () => errors.resetCalls() };
}
/** Werkstatt mit einer Kette, an der die Physik etwas zu tun hat */
function workshop() {
  const all = assetsOf(ROOM), chain = all.get("kette")!, links = Object.assign(new Group(), { name: "part:kette-glieder" }), hook = new Group();
  links.add(new InstancedMesh(new BoxGeometry(), new MeshBasicMaterial(), 2));
  chain.root.add(links, hook);
  return all.set("kette", { ...chain, node: (name) => ({ "part:kette-glieder": links, "pivot:haken": hook })[name] ?? chain.node(name) });
}
const settle = () => new Promise((next) => setTimeout(next, 20));

test("FA-E-36: Effekte je Raum: Kommt der Raum wieder, sind sie da, geht er, zeichnet und leuchtet keiner mehr", async (t) => {
  const { stage, come, go, problems, forget, graphics, tick } = await setup(t, { effects });
  const flash = () => stage.seat(ROOM).lights.find((l) => l.name === "blitz");
  come(ROOM);
  const seen = new WeakRef<Object3D>(stage.room(ROOM).group), lamp = flash();
  assert.ok(lamp, "Die Werkstatt hat Funken, also eine Lampe für den Blitz");
  graphics.values.base = "mittel";
  for (const f of graphics.listeners) f();
  tick();
  assert.equal(flash(), lamp, "Eine andere Stufe baut die Effekte neu, die Lampe bleibt");
  go(ROOM);
  assert.deepEqual(problems(), []);
  forget();
  setFlagsFromString("--expose-gc");
  const collect = runInNewContext("gc") as () => void;
  for (let i = 0; i < 8 && seen.deref(); i++) { await settle(); collect(); }
  assert.ok(!seen.deref(), "Die Effekte halten den Raum fest");
  come(ROOM);
  assert.ok(flash());
  go(ROOM);
  assert.deepEqual(problems(), []);
});

test("FA-E-36: Scheitern die Effekte nach dem Blitz, läuft das Spiel weiter, auch wenn der Raum danach geht", async (t) => {
  const { stage, come, go, problems, tick } = await setup(t, { effects });
  // Die Funken haben ihren Blitz schon angemeldet, dann wirft der nächste Effekt.
  t.mock.method(EFFECTS as Required<typeof EFFECTS>, "squeak", () => { throw new Error("kaputt"); });
  come(ROOM);
  assert.match(problems().join(), /^feature\.room-failed.*kaputt/);
  const { lights } = stage.seat(ROOM);
  assert.ok(lights.every((l) => l.name !== "blitz" || l.intensity === 0));
  assert.doesNotThrow(() => { go(ROOM); tick(); });
});

test("FA-E-40: Hinter einem stehenden Titel bleibt der Raum still", async (t) => {
  const { counts, click, tick } = await setup(t, { sound }, FIRST, "");
  await settle(); click(); tick(); await settle(); tick();
  assert.equal(counts.playing, 0);
});

test("FA-E-36: Klang je Raum: Stimmen und Knoten des Raums gehen mit ihm, die der anderen bleiben", async (t) => {
  const { counts, click, stage, come, go, problems, tick } = await setup(t, { sound });
  await settle(); click(); tick(); await settle(); tick();
  const before = { ...counts };
  assert.ok(before.playing > 0, "In der Rotunde klingt etwas");
  for (let i = 0; i < 2; i++) {
    come(ROOM);
    stage.setActive(ROOM);
    await settle(); tick(); tick();
    assert.ok(counts.playing > 0 && counts.wired > before.wired, "Jetzt klingt die Werkstatt");
    // Ihre Stimmen laufen noch, wenn sie geht.
    stage.setActive(FIRST);
    go(ROOM);
    assert.deepEqual(counts, before, `Besuch ${i + 1}`);
  }
  assert.deepEqual(problems(), []);
});

test("FA-E-41: Nach dem Überspringen endet das Geräusch der Sequenz, und was am Ziel steht, schaltet nicht mehr hörbar", async (t) => {
  const { counts, click, stage, runtime, events, tick } = await setup(t, { sound }), { state } = runtime;
  await settle(); click();
  for (let i = 0; i < 4; i++) { tick(); await settle(); }
  const turn = (flag: string) => { state.flags.add(flag); stage.sync(state); tick(); return counts.playing; }, rest = counts.playing;
  state.cutscenes.push("probe"); runtime.events.emit("cutsceneStarted", { cutscene: "probe" });
  const open = turn("foyer.tor-offen");
  assert.ok(open > rest, "Das Tor schwingt auf");
  state.cutscenes.pop(); runtime.events.emit("cutsceneEnded", { cutscene: "probe", skipped: true });
  assert.equal(turn("ohne-schnitt"), open, "Ohne Schnitt klingt es weiter");
  events.emit("caughtUp", {});
  assert.equal(turn("foyer.feuerwerk-gross"), open - 1, "Es verstummt, und das Feuerwerk beginnt nicht nach");
  tick();
  assert.equal(counts.playing, open - 1);
});

test("FA-E-36: Scheitert die Physik nach dem Start des Rechenfadens, endet er", async (t) => {
  const { counts, heard, come, problems } = await setup(t, { physics }), before = { ...counts, ...heard }, all = workshop();
  t.mock.method(Worker.prototype, "postMessage", () => { throw new Error("kaputt"); });
  come(ROOM, all);
  assert.match(problems().join(), /^feature\.room-failed.*kaputt/);
  assert.deepEqual({ ...counts, ...heard }, before);
});

test("FA-E-36: Physik je Raum: Der Rechenfaden läuft nur, solange die Werkstatt steht", async (t) => {
  const { counts, heard, come, go, problems } = await setup(t, { physics }), before = { ...counts, ...heard };
  for (let i = 0; i < 2; i++) {
    come(ROOM, workshop());
    assert.deepEqual([counts.workers, heard.on], [before.workers + 1, before.on + 3]);
    go(ROOM);
    assert.deepEqual({ ...counts, ...heard }, before);
  }
  assert.deepEqual(problems(), []);
});

// Steht zuletzt: Der Verlust gilt für die ganze Datei und geht nicht zurück.
test("FA-E-33: Ist die Grafikkarte weg, verstummt der Ton und kommt weder mit einem Klick noch mit dem Tab zurück", async (t) => {
  const { audio, click, show } = await setup(t, { sound });
  await settle(); click();
  assert.equal(audio.state, "running");
  deviceLoss.report();
  assert.equal(audio.state, "suspended");
  click(); show();
  assert.equal(audio.state, "suspended");
});
