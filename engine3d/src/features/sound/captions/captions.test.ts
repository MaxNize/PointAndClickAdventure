// Geräusche als Text im Dunkeln (FA-E-73). Der Raum hier ist erfunden: drei Klänge mit Ort, einer ohne.
import assert from "node:assert/strict";
import { test } from "node:test";
import { Group, PerspectiveCamera, Vector3 } from "three/webgpu";
import { createEventBus } from "@engine/core/runtime/events.ts";
import type { SceneEvents } from "../../../world/context.ts";
import type { ComposedRoom } from "../../../world/room3d.ts";
import { fragmentSchema, type Room3D, type SoundDef } from "../../../world/schema.ts";
import type { StageRoom } from "../../../world/stage.ts";
import { content } from "../../../world/testWorld.ts";
import { checkFlags } from "../../director/scenes/checkFlags.ts";
import { planRoom } from "../cues.ts";
import { listenFrom } from "../ear.ts";
import { centerOf, objectOf } from "../place.ts";
import { checkCaptions } from "./check.ts";
import { captionBoard, createCaptions } from "./index.ts";
import { boxOf, lookOf, overlap, type Point } from "./layout.ts";
import { placeOf, type Placed, type Side } from "./project.ts";
import { createAnnouncer } from "./announce.ts";
import { createShow, type Shown, type Wanted } from "./show.ts";

const VIEW = { width: 1920, height: 1080 }, EDGE = { left: 36, top: 36, right: 1884, bottom: 1044 }, SIZE = { width: 200, height: 40 }, DT = 1 / 60;
const PLACES: Record<string, [number, number, number]> = { "part:links": [-3, 1.5, 0], "part:mitte": [0, 1.5, 0], "part:rechts": [3, 1.5, 0] };
const SOUNDS: Record<string, SoundDef> = {
  hall: { sound: "hall-theater", gain: 0.3 },
  tropfen: { sound: "kurbel", node: "part:links", gain: 0.3, caption: { text: "tropf", loud: 1 } },
  atem: { sound: "klappe", node: "part:mitte", gain: 0.3, caption: { text: "huuu", loud: 1 } },
  schlag: { sound: "kurbel", node: "part:rechts", gain: 0.9, caption: { text: "BUMM", loud: 3 } },
};
const worldOf = (sounds = SOUNDS) => ({ id: "keller", sounds, parts: {}, signals: {}, actors: {}, hotspots: {}, assets: [] }) as unknown as Room3D;
function cameraAt(x = 0, turn = 0) {
  const camera = new PerspectiveCamera(40, 16 / 9, 0.1, 60);
  camera.position.set(x, 1.5, 8);
  camera.rotation.y = turn;
  camera.updateMatrixWorld();
  return camera;
}
function dark(sounds = SOUNDS) {
  const world = worldOf(sounds), nodes = new Map(Object.entries(PLACES).map(([name, at]) => { const g = new Group(); g.position.set(...at); return [name, g]; }));
  const room = { id: "keller", world, node: (n: string) => nodes.get(n) } as unknown as StageRoom, cues = [...planRoom(world).named.values()], events = createEventBus<SceneEvents>();
  const host = { held: false, runtime: { state: { flags: new Set<string>(), inventory: new Map(), cutscenes: [] } } }, stage = { active: room, marks: { names: [] } };
  const captions = createCaptions({ host, stage, events } as never);
  const spotOf = (key: string) => centerOf(objectOf(room, cues.find((c) => c.key === key)!)!);
  return { captions, cues, events, host, stage, spotOf, strike: () => { for (const c of cues) captions.hit("keller", c, spotOf(c.key)); captions.update(DT); } };
}
/** Seite, von der ein Klang an `at` kommt: −1 links, 1 rechts, 0 Mitte */
function heardFrom(camera: PerspectiveCamera, at: Vector3, player?: Vector3): number {
  let side = 0;
  listenFrom({ setListener(p, f) { side = Math.sign(Math.round(new Vector3(f.x, f.y, f.z).cross(new Vector3(0, 1, 0)).dot(at.clone().sub(new Vector3(p.x, p.y, p.z))) * 1e6)); } }, camera, player, true);
  return side;
}
const run = (show: ReturnType<typeof createShow>, wanted: Wanted[], seconds: number, blocks: Parameters<typeof show.step>[2] = []) => { let out: Shown[] = []; for (let t = 0; t < seconds; t += DT) out = show.step(DT, wanted, blocks, EDGE); return out; };
const want = (id: string, x: number, y: number, size = SIZE): Wanted => ({ id, at: { x, y }, size, opacity: 1 });

test("FA-E-73: drei Richtungen und zwei Lautstärken: drei Texte an der erwarteten Stelle, kein Geräusch ohne Text, der leise kleiner und blasser, der Ton von derselben Seite", () => {
  const { strike, cues, spotOf } = dark(), camera = cameraAt();
  strike();
  assert.deepEqual(captionBoard.heard.map((h) => h.caption.text), ["tropf", "huuu", "BUMM"]);
  assert.equal(captionBoard.heard.length, cues.length, "ein Klang ohne Text");
  // 3 m seitlich in 8 m Entfernung, Bildwinkel 40° hoch: halbe Breite dort 8 · tan 20° · 16/9 = 5,18 m
  const half = 8 * Math.tan(Math.PI / 9) * (16 / 9), expected = [0.5 - 3 / half / 2, 0.5, 0.5 + 3 / half / 2];
  captionBoard.heard.forEach((h, i) => {
    const { x, y, side } = placeOf(camera, h.at);
    assert.ok(Math.abs(x - expected[i]!) < 1e-6 && Math.abs(y - 0.5) < 1e-6 && side === undefined, `${h.caption.text}: ${x}, ${y}`);
  });
  const quiet = lookOf(1, VIEW), loud = lookOf(3, VIEW);
  assert.ok(quiet.font < loud.font && quiet.opacity < loud.opacity);
  // Auch wenn die Spielfigur weit rechts steht und das Ohr zu ihr rückt.
  for (const player of [undefined, new Vector3(4, 0, 0), new Vector3(-4, 0, 2)]) for (const { key } of cues) {
    const at = spotOf(key);
    assert.equal(heardFrom(camera, at, player), Math.sign(Math.round((placeOf(camera, at).x - 0.5) * 1e6)), key);
  }
});

test("FA-E-73: der Text wandert mit der Kamera und steht außerhalb des Bilds am Rand derselben Seite, auch hinter ihr", () => {
  const spot = new Vector3(3, 1.5, 0), x = (camera: PerspectiveCamera) => placeOf(camera, spot).x;
  assert.ok(x(cameraAt(1)) < x(cameraAt(0)) && x(cameraAt(0, 0.1)) > x(cameraAt(0)));
  // Einmal ganz herum: ohne Sprung bis an den Rand, dort bleibt er bis genau hinter die Kamera, und der Ton kommt von derselben Seite.
  let before = placeOf(cameraAt(), spot), side: Side | undefined, flips = 0;
  /** Genau hinter der Kamera hält der Text seine Seite noch kurz fest, dort sagt auch der Ton keine. */
  const dead = (camera: PerspectiveCamera) => { const { x, z } = spot.clone().applyMatrix4(camera.matrixWorldInverse); return z > 0 && Math.abs(x) < 0.08 * Math.hypot(x, z); };
  const check = (camera: PerspectiveCamera, { x, y, side: edge }: Placed, turn: number) => {
    if (edge !== undefined) assert.equal(x, edge < 0 ? 0 : 1);
    if (Math.abs(x - before.x) > 0.5) flips++; else assert.ok(Math.abs(x - before.x) < 0.03 && Math.abs(y - before.y) < 0.03, `Sprung bei ${turn}`);
    if (!dead(camera)) assert.equal(heardFrom(camera, spot), Math.sign(x - 0.5), `Ton bei ${turn}`);
  };
  for (let turn = 0; turn < 2 * Math.PI; turn += 0.01) {
    const camera = cameraAt(0, turn), now = placeOf(camera, spot, side);
    check(camera, now, turn);
    [before, side] = [now, now.side];
  }
  assert.equal(flips, 1, "wechselt die Seite genau einmal, hinter der Kamera");
  assert.deepEqual([1, -1].map((s) => placeOf(cameraAt(), new Vector3(0.05, 1.5, 12), s as Side).side), [1, -1], "genau dahinter bleibt er auf seiner Seite");
});

test("FA-E-73: nie kleiner als 24 Bildpunkte, und leise bleibt in jedem Fenster kleiner als laut", () => {
  for (const view of [VIEW, { width: 640, height: 480 }, { width: 3440, height: 1440 }]) for (const ratio of [0.5, 1, 1.5]) {
    const fonts = ([1, 2, 3] as const).map((loud) => lookOf(loud, view, ratio).font);
    assert.ok(fonts[0]! * ratio >= 24 && fonts[0]! < fonts[1]! && fonts[1]! < fonts[2]!, `${view.width}, ${ratio}: ${fonts}`);
  }
});

test("FA-E-73: mehrere Texte überlappen nie, auch nicht unterwegs, und bleiben ganz im Bild und frei von Knöpfen", () => {
  const show = createShow(), block = { left: 1500, top: 0, right: 1920, bottom: 120 };
  for (let i = 0; i < 1200; i++) {
    const s = i / 1200, all = [want("a", 1920 * s, 500), want("b", 1920 * (1 - s), 505), want("c", 960, 480 + 60 * s), want("d", 1920, 1080 * (1 - s))], shown = show.step(DT, all, [block], EDGE);
    const boxes = shown.map(({ at }) => boxOf(at, SIZE));
    boxes.forEach((a, n) => {
      for (const b of boxes.slice(n + 1)) assert.ok(!overlap(a, b), `Bild ${i}`);
      assert.ok(a.left >= EDGE.left - 1e-6 && a.right <= EDGE.right + 1e-6 && a.top >= EDGE.top - 1e-6 && a.bottom <= EDGE.bottom + 1e-6, `Rand, Bild ${i}`);
    });
  }
  assert.ok(!overlap(boxOf(run(createShow(), [want("k", 1800, 60)], 1, [block])[0]!.at, SIZE), block));
});

test("FA-E-73: der Text zittert nicht mit der Kamera, blendet weich und springt nach einem Schnitt nur unsichtbar", () => {
  const show = createShow(), at: Point[] = [];
  let before = 0;
  for (let i = 0; i < 240; i++) {
    const [s] = show.step(DT, [want("a", 900 + 5 * Math.sin(i / 9), 500 + 4 * Math.cos(i / 7))], [], EDGE);
    assert.ok(s!.opacity >= before - 1e-9 && s!.opacity - before < 0.1, "Blende");
    before = s!.opacity;
    at.push(s!.at);
  }
  const still = at.slice(60).map((p) => Math.hypot(p.x - at[60]!.x, p.y - at[60]!.y));
  assert.ok(Math.max(...still) < 2, `wandert um ${Math.max(...still)}`);
  let last = at.at(-1)!, out: Shown[] = [];
  for (let i = 0; i < 90; i++) {
    out = show.step(DT, [want("a", 200, 500)], [], EDGE);
    if (Math.hypot(out[0]!.at.x - last.x, out[0]!.at.y - last.y) > 40) assert.ok(out[0]!.opacity < 0.05, "Sprung sichtbar");
    last = out[0]!.at;
  }
  assert.ok(Math.abs(last.x - 200) < 1 && out[0]!.opacity > 0.99);
  assert.deepEqual(run(show, [], 1), [], "verklungen");
});

test("FA-E-73: der Text geht mit dem Klang: Bedingung, Pause, Überspringen, anderer Raum, eigene Schritte", () => {
  const { captions, cues, events, host, stage, strike, spotOf } = dark({ ...SOUNDS, atem: { ...SOUNDS.atem!, caption: { text: "huuu", loud: 1, when: { flag: "dunkel" } } } }), texts = () => captionBoard.heard.map((h) => h.caption.text);
  strike();
  assert.deepEqual(texts(), ["tropf", "BUMM"]);
  host.runtime.state.flags.add("dunkel");
  captions.update(DT);
  assert.deepEqual(texts(), ["tropf", "huuu", "BUMM"]);
  host.held = true;
  captions.update(DT);
  assert.deepEqual(texts(), [], "Pause und Menü");
  host.held = false;
  strike();
  events.emit("caughtUp", {});
  assert.deepEqual(texts(), [], "übersprungen");
  const loop = () => { captions.loop("keller", cues[0]!, () => spotOf("tropfen")); captions.update(DT); };
  for (let i = 0; i < 600; i++) loop();
  assert.deepEqual(texts(), ["tropf"], "Dauerklang steht, solange er klingt");
  captions.update(DT);
  assert.deepEqual(texts(), [], "und geht mit ihm");
  strike();
  for (let i = 0; i < 300; i++) captions.update(DT);
  assert.deepEqual(texts(), [], "Einzelgeräusch verklingt");
  for (const who of ["player", "figur-wache", "figur-wache", "figur-hund"]) captions.hit("keller", cues[0]!, new Vector3(), who);
  captions.update(DT);
  assert.equal(texts().length, 2, "je Figur ein Text, für die eigenen Schritte keiner");
  stage.active = { ...stage.active, id: "flur" };
  captions.loop("keller", cues[0]!, () => assert.fail("nebenan fragt niemand nach dem Ort"));
  captions.update(DT);
  assert.deepEqual(texts(), []);
});

test("FA-E-73: der Screenreader liest ein Geräusch einmal mit seiner Seite vor, nicht jeden Schritt", () => {
  const announcer = createAnnouncer(), said: string[] = [], step = (heard: Parameters<typeof announcer.step>[1]) => { const s = announcer.step(DT, heard); if (s && s !== said.at(-1)) said.push(s); };
  const left = { id: "a", text: "tapp", where: { x: 0.1, y: 0.5, behind: false } }, back = { id: "b", text: "BUMM", where: { x: 1, y: 0.5, side: 1 as const, behind: true } };
  for (let i = 0; i < 60 * 30; i++) step([...(i % 120 < 60 ? [left] : []), ...(i > 5 ? [back] : [])]);
  assert.deepEqual(said, ["tapp, links. BUMM, hinter dir rechts."]);
  for (let i = 0; i < 60 * 21; i++) step([]);
  for (let i = 0; i < 60; i++) step([left]);
  assert.equal(said.at(-1), "tapp, links.");
});

test("FA-E-73: der Screenreader sagt die neue Seite an, wenn ein Geräusch dort bleibt, und plappert nicht bei Hin und Her", () => {
  const announcer = createAnnouncer(), said: string[] = [];
  const hear = (x: number, seconds: number) => { for (let t = 0; t < seconds; t += DT) { const s = announcer.step(DT, [{ id: "a", text: "tapp", where: { x, y: 0.5, behind: false } }]); if (s && s !== said.at(-1)) said.push(s); } };
  hear(0.1, 6);
  for (let i = 0; i < 20; i++) { hear(0.9, 0.7); hear(0.1, 0.7); }
  assert.deepEqual(said, ["tapp, links."], "schnelles Hin und Her");
  hear(0.9, 0.9);
  assert.equal(said.length, 1, "noch keine Sekunde");
  hear(0.9, 0.7);
  assert.deepEqual(said, ["tapp, links.", "tapp, rechts."]);
  hear(0.9, 30);
  assert.equal(said.length, 2, "einmal je Wechsel");
  for (let i = 0; i < 6; i++) { hear(0.1, 1.5); hear(0.9, 1.5); }
  assert.ok(said.length <= 2 + 18 / 4 + 1, `langsames Hin und Her: ${said.length}`);
});

test("FA-E-73: die Prüfung findet Geräusche ohne Text und Texte ohne Ort, Räume ohne Texte bleiben frei", () => {
  const check = (sounds: Record<string, SoundDef>, characters: object[] = []) => checkCaptions({ room: worldOf(sounds), origins: new Map() } as unknown as ComposedRoom, { characters } as never, { characters: new Map([["wache", { animations: { husten: {} } }]]) } as never).map((i) => `${i.code} ${i.path}`);
  const bare = (key: string) => { const rest = { ...SOUNDS[key]! }; delete rest.caption; return rest; }, steps: SoundDef = { sound: "boden-stein", gain: 0.5 };
  assert.deepEqual(check(SOUNDS), []);
  assert.deepEqual(check({ tropfen: bare("tropfen"), schlag: bare("schlag") }), []);
  assert.deepEqual(check({ ...SOUNDS, tropfen: bare("tropfen") }), ["room3d.caption-missing sounds.tropfen"]);
  assert.deepEqual(check({ ...SOUNDS, hall: { ...SOUNDS.hall!, caption: { text: "hall", loud: 1 } } }), ["room3d.caption-place sounds.hall.caption"]);
  // Den Ort eines Zurufs aus einer Szene kennt nur sie. Ein Dauerklang bekommt nie einen von ihr.
  assert.deepEqual(check({ ...SOUNDS, "szene-tuer": { ...bare("schlag"), node: undefined } as never, "szene-ruf": { sound: "kurbel", gain: 1, caption: { text: "he", loud: 2 } } }), []);
  assert.deepEqual(check({ ...SOUNDS, "szene-wind": { sound: "fackel", gain: 1, caption: { text: "hui", loud: 2 } } }), ["room3d.caption-place sounds.szene-wind.caption"]);
  assert.deepEqual(check({ ...SOUNDS, boden: steps, nehmen: { sound: "kurbel", gain: 1 } }), [], "nur eigene Schritte und Griffe");
  assert.deepEqual(check({ ...SOUNDS, boden: steps, husten: { sound: "kurbel", gain: 1 } }, [{ character: "wache" }]), ["room3d.caption-missing sounds.boden", "room3d.caption-missing sounds.husten"]);
  const parse = (caption: object) => fragmentSchema.safeParse({ schemaVersion: 1, sounds: { a: { sound: "kurbel", gain: 1, caption } } }).success;
  assert.deepEqual([{ text: "tropf", loud: 1 }, { text: "tropf", loud: 2, when: { flag: "a.b" } }, { text: "", loud: 1 }, { text: " ", loud: 1 }, { text: "tropf", loud: 4 }, { text: "tropf" }].map(parse), [true, true, false, false, false, false]);
});

test("FA-E-73: ein Flag unter „when“, das nichts setzt, meldet die Prüfung an seiner Stelle", () => {
  const room = { ...worldOf({ atem: { ...SOUNDS.atem!, caption: { text: "huuu", loud: 1, when: { flag: "keller.dunckel" } } } }), cameras: {}, shades: {} };
  assert.deepEqual(checkFlags(new Map([["keller", { room, origins: new Map() }]]), content).map((i) => `${i.code} ${i.path}`), ["room3d.flag-never sounds.atem.caption.when"]);
});
