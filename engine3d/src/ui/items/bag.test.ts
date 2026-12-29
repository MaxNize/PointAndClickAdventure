import "../../../tools/lib/fakeGpuGlobals.ts";
import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { Texture } from "three";
import type { loadGlb } from "../../world/assets.ts";
import type { Opening } from "../../world/layer.ts";
import type { createShowcase } from "./showcase.ts";

const { createBag } = await import("./bag.ts");
const ITEMS = ["brief", "leim", "buch", "stein"];

/** Tasche mit nachgebauter Vitrine, die nur mitschreibt */
function setup(t: TestContext, carried: string[], { broken, opening }: { broken?: string; opening?: Opening } = {}) {
  const globals = globalThis as Record<string, unknown>;
  Object.assign(globals, { document: { querySelectorAll: () => [] }, devicePixelRatio: 1, ImageData: class {} });
  t.after(() => { for (const name of ["document", "devicePixelRatio", "ImageData"]) delete globals[name]; });
  const log: string[] = [], names = (slots: Iterable<number>) => [...slots].map((i) => ITEMS[i]).join("+"), row = { width: 4, height: 1, texture: new Texture() };
  const showcase = {
    row, light: () => log.push("Licht"), add: (slot: number) => log.push(`Modell ${ITEMS[slot]}`), compileRow: async (slots: Set<number>) => void log.push(`Programme ${names(slots)}`),
    compile: async (slot: number, where: string) => void log.push(`${where} ${ITEMS[slot]}`), drawRow: (slots: Set<number>) => log.push(`Bild ${names(slots)}`), drawLarge: (slot: number) => log.push(`groß ${ITEMS[slot]}`),
  } as unknown as ReturnType<typeof createShowcase>;
  const renderer = { backend: { isWebGPUBackend: true }, getRenderTarget: () => null, setRenderTarget() {}, render() {}, readRenderTargetPixelsAsync: async () => new Uint8Array(16) };
  const runtime = { content: { items: new Map(ITEMS.map((id) => [id, {}])) }, state: { room: "hof", flags: new Set<string>(), inventory: new Map(carried.map((id) => [id, 1])) } };
  const glb = (async (url: string) => { if (url === `/${broken}.glb`) throw new Error("fehlt"); return {}; }) as unknown as typeof loadGlb;
  return { log, bag: createBag({ renderer, host: { runtime } } as never, { built: ITEMS, opening, glb, make: () => showcase }) };
}

test("FA-G-10: Was beim Laden in der Tasche liegt, hat sein Bildchen, bevor der Titel kommt, und sonst lädt nichts", async (t) => {
  const { log, bag } = setup(t, ["leim", "stein"]);
  await bag.packed;
  assert.deepEqual([...bag.stills.keys()], [1, 3]);
  assert.deepEqual([...bag.done.row], [1, 3]);
  assert.deepEqual(log, ["Modell leim", "Modell stein", "Licht", "Programme leim+stein", "Bild leim+stein"]);
});

test("FA-G-10: Beginnt ein Kapitel von vorn, zählt schon, was sein Startraum gleich in die Tasche legt", async (t) => {
  const opening: Opening = { schemaVersion: 1, since: "kapitel", startRoom: "hof", start: { flags: [], inventory: [{ item: "brief", count: 1 }, { item: "buch", count: 1 }] } } as Opening;
  const { log, bag } = setup(t, [], { opening });
  await bag.packed;
  assert.deepEqual([...bag.stills.keys()], [0, 2]);
  assert.equal(log.at(-1), "Bild brief+buch");
});

test("FA-G-10: Eine leere Tasche kostet beim Laden nichts", async (t) => {
  const { log, bag } = setup(t, []);
  await bag.packed;
  assert.deepEqual(log, []);
});

test("FA-G-10: Ein Modell, das nicht lädt, hält das Spiel nicht auf, der zweite Versuch meldet es", async (t) => {
  const { bag } = setup(t, ["leim", "stein"], { broken: "stein" });
  await bag.packed;
  assert.equal(bag.stills.size, 0);
  await assert.rejects(() => bag.load(3), /fehlt/);
});

test("FA-G-10: Ein neuer Gegenstand hat sein Bildchen gleich nach den eigenen Programmen", async (t) => {
  const { log, bag } = setup(t, []), wait = async () => {};
  await bag.load(2);
  await bag.prepare({ slot: 2, where: "row" }, wait, wait);
  assert.ok(bag.stills.has(2));
  assert.equal(bag.done.large.has(2), false);
  await bag.prepare({ slot: 2, where: "large" }, wait, wait);
  assert.deepEqual(log, ["Modell buch", "row buch", "Bild buch", "large buch", "groß buch"]);
  assert.ok(bag.done.large.has(2));
});
