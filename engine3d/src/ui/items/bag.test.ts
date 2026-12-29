import "../../../tools/lib/fakeGpuGlobals.ts";
import assert from "node:assert/strict";
import fs from "node:fs";
import { test, type TestContext } from "node:test";
import { Texture } from "three";
import type { loadGlb } from "../../world/assets.ts";
import type { Opening } from "../../world/layer.ts";
import type { createShowcase } from "./showcase.ts";

const { createBag } = await import("./bag.ts"), { fillBag } = await import("./fill.ts");
const ITEMS = ["brief", "leim", "buch", "stein"];
/** Kantenlänge eines Fachs, wenn noch keins auf der Seite steht */
const CELL = 96;
const wait = async () => {}, never = () => new Promise<void>(() => {});

/** Tasche mit nachgebauter Vitrine, die nur mitschreibt */
function setup(t: TestContext, carried: string[], { glb = async () => {}, opening }: { glb?: (item: string) => Promise<void>; opening?: Opening } = {}) {
  const globals = globalThis as Record<string, unknown>;
  Object.assign(globals, { document: { querySelectorAll: () => [] }, devicePixelRatio: 1, ImageData: function (this: object, data: Uint8ClampedArray, width: number, height: number) { Object.assign(this, { data, width, height }); } });
  t.after(() => { for (const name of ["document", "devicePixelRatio", "ImageData"]) delete globals[name]; });
  const log: string[] = [], read: number[][] = [], names = (slots: Iterable<number>) => [...slots].map((i) => ITEMS[i]).join("+"), row = { width: ITEMS.length * CELL, height: CELL, texture: new Texture() };
  const showcase = {
    row, light: () => log.push("Licht"), add: (slot: number) => log.push(`Modell ${ITEMS[slot]}`), compileRow: async (slots: Set<number>) => void log.push(`Programme ${names(slots)}`),
    compile: async (slot: number, where: string) => void log.push(`${where} ${ITEMS[slot]}`), drawRow: (slots: Set<number>) => log.push(`Bild ${names(slots)}`), drawLarge: (slot: number) => log.push(`groß ${ITEMS[slot]}`),
  } as unknown as ReturnType<typeof createShowcase>;
  const renderer = { backend: { isWebGPUBackend: true }, getRenderTarget: () => null, setRenderTarget() {}, render() {}, readRenderTargetPixelsAsync: async (_: unknown, x: number, y: number, w: number, h: number) => { read.push([x, y, w, h]); return new Uint8Array(w * h * 4); } };
  const runtime = { content: { items: new Map(ITEMS.map((id) => [id, {}])) }, state: { room: "hof", flags: new Set<string>(), inventory: new Map(carried.map((id) => [id, 1])) } };
  const load = (async (url: string) => { await glb(url.slice(1, -4)); return {}; }) as unknown as typeof loadGlb;
  return { log, read, bag: createBag({ renderer, host: { runtime } } as never, { built: ITEMS, opening, glb: load, make: () => showcase }) };
}

test("FA-G-10: Was beim Laden in der Tasche liegt, hat sein Bildchen, bevor der Titel kommt, und sonst lädt nichts", async (t) => {
  const { log, bag } = setup(t, ["leim", "stein"]);
  await bag.packed(never());
  assert.deepEqual([...bag.stills.keys()], [1, 3]);
  assert.deepEqual([...bag.done.row], [1, 3]);
  assert.deepEqual(log.filter((l) => l !== "Licht").sort(), ["Bild leim", "Bild stein", "Modell leim", "Modell stein", "Programme leim", "Programme stein"]);
});

test("FA-G-10: Ein Bildchen behält nur sein eigenes Fach, nicht die ganze Reihe", async (t) => {
  const { read, bag } = setup(t, ["leim", "stein"]);
  await bag.packed(never());
  assert.deepEqual(read, [[CELL, 0, CELL, CELL], [3 * CELL, 0, CELL, CELL]]);
  assert.deepEqual([...bag.stills.values()].map(({ width, height }) => [width, height]), [[CELL, CELL], [CELL, CELL]]);
  const whole = await bag.picture(new Set([1, 3]), CELL, () => 0);
  assert.equal(whole.width, ITEMS.length * CELL);
});

test("FA-G-10: Beginnt ein Kapitel von vorn, zählt schon, was sein Startraum gleich in die Tasche legt", async (t) => {
  const opening: Opening = { schemaVersion: 1, since: "kapitel", startRoom: "hof", start: { flags: [], inventory: [{ item: "brief", count: 1 }, { item: "buch", count: 1 }] } } as Opening;
  const { bag } = setup(t, [], { opening });
  await bag.packed(never());
  assert.deepEqual([...bag.stills.keys()], [0, 2]);
});

test("FA-G-10: Eine leere Tasche kostet beim Laden nichts", async (t) => {
  const { log, bag } = setup(t, []);
  await bag.packed(never());
  assert.deepEqual(log, []);
});

test("FA-G-10: Lädt eins von drei Modellen nicht, haben die anderen ihr Bildchen, und der zweite Versuch gelingt", async (t) => {
  let tries = 0;
  const { bag } = setup(t, ["brief", "leim", "stein"], { glb: async (item) => { if (item === "leim" && ++tries === 1) throw new Error("fehlt"); } });
  await bag.packed(never());
  assert.deepEqual([...bag.stills.keys()], [0, 3]);
  assert.deepEqual([...await fillBag(bag, wait, wait)], []);
  assert.equal(tries, 2);
  assert.deepEqual([...bag.done.row].sort(), [0, 1, 2, 3]);
  assert.deepEqual([...bag.done.large].sort(), [0, 1, 2, 3]);
});

test("FA-G-10: Fehlt ein Modell ganz, bleibt nur dieser Gegenstand gezeichnet, und der Fehler nennt ihn", async (t) => {
  const { bag } = setup(t, ["leim"], { glb: async (item) => { if (item === "leim") throw new Error("fehlt"); } });
  await bag.packed(never());
  const failed = await fillBag(bag, wait, wait);
  assert.deepEqual([...failed.keys()], [1]);
  assert.match(String(failed.get(1)), /fehlt/);
  assert.deepEqual([...bag.stills.keys()], [0, 2, 3]);
});

test("FA-G-10: Scheitert ein Gegenstand erst beim Zeichnen, geht es mit den anderen weiter", async (t) => {
  const { bag } = setup(t, []), { prepare } = bag;
  bag.prepare = async (job, ...pauses) => { if (job.slot === 0) throw new Error("leer"); await prepare(job, ...pauses); };
  assert.deepEqual([...(await fillBag(bag, wait, wait)).keys()], [0]);
  assert.deepEqual([...bag.done.large], [1, 2, 3]);
});

test("FA-G-10: Eine Datei, die hängt, hält den Titel nicht auf. Kommt sie später, füllt sich ihr Fach mit Pausen", async (t) => {
  let arrive = () => {}, patience = () => {};
  const { log, bag } = setup(t, ["leim", "stein"], { glb: (item) => (item === "stein" ? new Promise((go) => { arrive = go; }) : wait()) });
  const title = bag.packed(new Promise<void>((go) => { patience = go; }));
  await new Promise(setImmediate);
  assert.deepEqual([...bag.stills.keys()], [1], "leim wartet nicht auf stein");
  patience();
  await title;
  const filled = fillBag(bag, wait, wait);
  await new Promise(setImmediate);
  assert.deepEqual([...bag.done.large].sort(), [0, 1, 2], "Alle anderen sind fertig, bevor stein da ist");
  arrive();
  assert.equal((await filled).size, 0);
  assert.ok(bag.stills.has(3));
  assert.ok(log.includes("row stein") && !log.includes("Programme stein"), "Im Spiel übersetzt niemand mehr ohne Pausen");
});

test("FA-G-10: Der Titel wartet auf die Tasche, und zwar erst, wenn der Startraum steht", () => {
  const start = fs.readFileSync(new URL("../../app/startGame.ts", import.meta.url), "utf8");
  assert.ok(start.indexOf("await createWarmup(") > 0 && start.indexOf("await bag?.packed()") > start.indexOf("await createWarmup("));
});

test("FA-G-10: Ein neuer Gegenstand hat sein Bildchen gleich nach den eigenen Programmen", async (t) => {
  const { log, bag } = setup(t, []);
  await bag.load(2);
  await bag.prepare({ slot: 2, where: "row" }, wait, wait);
  assert.ok(bag.stills.has(2));
  assert.equal(bag.done.large.has(2), false);
  await bag.prepare({ slot: 2, where: "large" }, wait, wait);
  assert.deepEqual(log, ["Modell buch", "row buch", "Bild buch", "large buch", "groß buch"]);
  assert.ok(bag.done.large.has(2));
});
