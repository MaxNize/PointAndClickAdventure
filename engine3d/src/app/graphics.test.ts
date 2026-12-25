import assert from "node:assert/strict";
import test from "node:test";
import { QUALITY, UPSCALE, type QualityName } from "../render/quality.ts";
import { changeGraphics, OUTPUTS, outputSize, presetSettings, qualityOf, type OutputName } from "./graphics.ts";
import { createGraphicsStore, GRAPHICS_STORE, readGraphicsAddress, readSavedGraphics } from "./graphicsStore.ts";

const hoch = presetSettings("hoch");
const memory = (text: string | null = null) => { let value = text; return { getItem: () => value, setItem: (_: string, v: string) => { value = v; }, get text() { return value; } }; };
const read = (search: string) => readGraphicsAddress(new URLSearchParams(search));

test("FA-E-33: Jede Voreinstellung ergibt genau ihre Stufe der Bildkette", () => {
  for (const name of Object.keys(QUALITY) as QualityName[]) assert.deepEqual(qualityOf(presetSettings(name)), QUALITY[name], name);
  assert.deepEqual([hoch.preset, hoch.output, hoch.fps, hoch.upscale], ["hoch", "1440p", 60, "balanced"]);
  assert.deepEqual([presetSettings("mittel").upscale, presetSettings("ultra").upscale], ["balanced", "native"]);
});

// 1600 · 0,57 ist als Kommazahl knapp unter 912, three rundet ab.
test("FA-E-33: Jede Hochskalierung ergibt bei jeder Ausgabe die richtige Innenauflösung", () => {
  const inside = Object.fromEntries((Object.keys(OUTPUTS) as OutputName[]).map((o) => [o, (Object.keys(UPSCALE) as (keyof typeof UPSCALE)[]).map((u) => {
    const s = changeGraphics(hoch, { output: o, upscale: u }), [w, h] = outputSize([2560, 1440], s.output), { renderScale } = qualityOf(s);
    return `${Math.floor(w * renderScale)}x${Math.floor(h * renderScale)}`;
  })]));
  assert.deepEqual(inside, {
    "720p": ["640x360", "729x410", "857x482", "960x540", "1280x720"], "900p": ["800x450", "911x513", "1072x603", "1200x675", "1600x900"],
    "1080p": ["960x540", "1094x615", "1286x723", "1440x810", "1920x1080"], "1440p": ["1280x720", "1459x820", "1715x964", "1920x1080", "2560x1440"],
    nativ: ["1280x720", "1459x820", "1715x964", "1920x1080", "2560x1440"],
  });
});

test("FA-E-33: Die Ausgabe rechnet nie mehr Bildpunkte, als das Fenster hat. „Nativ“ rechnet genau diese, ohne Obergrenze", () => {
  assert.deepEqual(outputSize([1280, 720], "1080p"), [1280, 720]);
  assert.deepEqual(outputSize([2560, 1440], "1080p"), [1920, 1080]);
  assert.deepEqual(outputSize([3840, 2160], "1440p"), [2560, 1440]);
  for (const size of [[3840, 2160], [1367, 771], [5120, 1440]] as const) assert.deepEqual(outputSize(size, "nativ"), [...size]);
});

test("FA-E-33: Eine Einzeländerung macht „eigene“, zurück zum alten Wert wieder die Voreinstellung. Ausgabe und Bildrate zählen nicht", () => {
  const own = changeGraphics(presetSettings("ultra"), { bloom: false });
  assert.deepEqual([own.preset, own.base, qualityOf(own).ao], ["eigene", "ultra", QUALITY.ultra.ao]);
  assert.equal(changeGraphics(own, { bloom: true }).preset, "ultra");
  assert.equal(changeGraphics(hoch, { output: "720p", fps: 30 }).preset, "hoch");
});

test("FA-E-33: Handwahl der Hochskalierung schaltet die Anpassung aus, auch bei gleicher Stufe. Eine Voreinstellung schaltet sie wieder ein", () => {
  const mittel = presetSettings("mittel");
  assert.deepEqual([mittel.adaptive, hoch.adaptive, presetSettings("ultra").adaptive], [true, false, false], "Hoch und Ultra ohne Anpassung, sonst kämen die Schlieren unter Last zurück");
  const same = changeGraphics(mittel, { upscale: "balanced" });
  assert.deepEqual([same.adaptive, same.preset], [false, "mittel"]);
  assert.equal(changeGraphics(same, { bloom: false }).adaptive, false);
  const back = changeGraphics(changeGraphics(same, { output: "900p" }), { preset: "mittel" });
  assert.deepEqual([back.adaptive, back.output, back.preset], [true, "900p", "mittel"]);
});

test("FA-E-33: Kaputter Speicher ergibt die Vorgaben, ein einzelner falscher Wert nur dessen Vorgabe", () => {
  for (const text of [null, "{", "7", "null", "[]", JSON.stringify({ ...hoch, version: 99, preset: "ultra" })]) assert.deepEqual(readSavedGraphics(text, "hoch"), hoch, String(text));
  const mixed = readSavedGraphics(JSON.stringify({ version: 1, ...changeGraphics(hoch, { bloom: false }), upscale: "riesig", fps: 45, fremd: 1 }), "hoch");
  assert.deepEqual(mixed, { ...hoch, preset: "eigene", bloom: false });
  assert.equal(readSavedGraphics(null, "mittel").preset, "mittel");
});

test("FA-E-33: Anisotrope Filterung ist in jeder Voreinstellung voll an. Ein Speicher von früher kennt sie nicht und bekommt sie", () => {
  for (const name of Object.keys(QUALITY) as QualityName[]) assert.equal(presetSettings(name).anisotropy, 8, name);
  assert.equal(changeGraphics(hoch, { anisotropy: 1 }).preset, "eigene");
  const now = changeGraphics(hoch, { bloom: false }), early = JSON.stringify({ version: 1, ...now, anisotropy: undefined });
  assert.ok(!early.includes("anisotropy"));
  assert.deepEqual(readSavedGraphics(early, "hoch"), now);
});

test("FA-E-43: Nur Ultra nimmt die feinen Figuren. Einzeln gewählt sind sie „eigene“, die Bildkette bleibt dieselbe", () => {
  assert.deepEqual((["mittel", "hoch", "ultra"] as const).map((name) => presetSettings(name).models), ["normal", "normal", "fein"]);
  const own = changeGraphics(hoch, { models: "fein" });
  assert.deepEqual([own.preset, own.base, qualityOf(own)], ["eigene", "hoch", qualityOf(hoch)]);
  assert.deepEqual([changeGraphics(own, { models: "normal" }).preset, changeGraphics(own, { preset: "mittel" }).models], ["hoch", "normal"]);
  assert.deepEqual([read("gfx=models:fein"), read("gfx=models:normal")], [{ models: "fein" }, { models: "normal" }]);
  assert.throws(() => read("gfx=models:1"));
});

test("FA-E-43: Ein Speicher von früher kennt die Wahl nicht und bekommt sie aus seiner Voreinstellung", () => {
  for (const name of ["hoch", "ultra"] as const) {
    const now = changeGraphics(presetSettings(name), { bloom: false }), early = JSON.stringify({ version: 3, ...now, models: undefined });
    assert.ok(!early.includes("models"));
    assert.deepEqual(readSavedGraphics(early, "hoch"), now, name);
  }
  const storage = memory();
  createGraphicsStore({ storage }).change({ models: "fein" });
  assert.equal(createGraphicsStore({ storage }).values.models, "fein");
});

test("FA-E-33: Ein Speicher der ersten Fassung hatte die Anpassung immer an. Sie gilt nicht als gewählt, der Rest bleibt", () => {
  const early = (s: object) => readSavedGraphics(JSON.stringify({ ...s, version: 1, adaptive: true }), "hoch");
  assert.deepEqual(early({ ...hoch, output: "900p" }), { ...hoch, output: "900p" });
  assert.deepEqual(early(changeGraphics(hoch, { bloom: false })), changeGraphics(hoch, { bloom: false }));
  assert.equal(readSavedGraphics(JSON.stringify({ ...hoch, version: 2, adaptive: true }), "hoch").adaptive, true, "In der neuen Fassung ist sie eine Wahl");
});

test("FA-E-33: Alte Speicher hielten auch nie gewählte Vorgaben fest. 1080p und 0,67 weichen den neuen, echte Wahl bleibt", () => {
  const old = (s: object) => readSavedGraphics(JSON.stringify({ ...hoch, output: "1080p", upscale: "quality", ...s, version: 2 }), "hoch");
  assert.deepEqual(old({}), hoch);
  assert.deepEqual(old({ preset: "eigene", ssr: false }), changeGraphics(hoch, { ssr: false }));
  assert.deepEqual(old({ preset: "eigene", output: "900p", upscale: "native" }), changeGraphics(hoch, { output: "900p", upscale: "native" }));
  assert.deepEqual(old({ ...presetSettings("ultra"), output: "720p" }), { ...presetSettings("ultra"), output: "720p" });
});

test("FA-E-33: Im Speicher steht nur, was gewählt wurde. Auch eine gewählte Vorgabe bleibt als Wahl der Ausgabe stehen", () => {
  const storage = memory(), saved = () => JSON.parse(storage.text!) as Record<string, unknown>;
  createGraphicsStore({ storage }).change({ ssr: false });
  assert.deepEqual(saved(), { version: 3, preset: "eigene", base: "hoch", ssr: false });
  createGraphicsStore({ storage }).change({ output: "1440p" });
  createGraphicsStore({ storage }).change({ bloom: false });
  assert.deepEqual(saved(), { version: 3, preset: "eigene", base: "hoch", output: "1440p", ssr: false, bloom: false });
  assert.equal(createGraphicsStore({ storage, fallback: "mittel" }).values.output, "1440p");
});

test("FA-E-33: Ohne WebGPU beginnt das Spiel mit 1080p, auch wenn eine andere Voreinstellung gespeichert ist", () => {
  const storage = memory();
  assert.equal(createGraphicsStore({ storage, fallback: "mittel" }).values.output, "1080p");
  createGraphicsStore({ storage, fallback: "mittel" }).change({ preset: "ultra" });
  assert.deepEqual([createGraphicsStore({ storage, fallback: "mittel" }).values.output, createGraphicsStore({ storage }).values.output], ["1080p", "1440p"]);
});

test("FA-E-33: Jede Hochskalierung nimmt `fsr`, der Wechsel baut die Kette nicht um. Ein Vergleich kann einen anderen Filter erzwingen", () => {
  for (const name of Object.keys(QUALITY) as QualityName[]) for (const upscale of Object.keys(UPSCALE) as (keyof typeof UPSCALE)[])
    assert.equal(qualityOf(changeGraphics(presetSettings(name), { upscale })).antialias, "fsr", `${name} ${upscale}`);
  assert.deepEqual([qualityOf(hoch, "traa").antialias, qualityOf(hoch, "aus").antialias], ["traa", "fsr"]);
});

test("FA-E-33: Speichern und Lesen ergibt dasselbe, auch mit abgeschalteter Anpassung", () => {
  for (const change of [{ preset: "ultra" as const }, { upscale: "quality" as const }, { upscale: "native" as const, output: "1440p" as const }, { ssr: false, fps: 30 as const }, { anisotropy: 4 as const }]) {
    const storage = memory();
    createGraphicsStore({ storage }).change(change);
    assert.deepEqual(createGraphicsStore({ storage }).values, changeGraphics(hoch, change), JSON.stringify(change));
  }
});

test("FA-E-33: Die Adresse geht vor und landet auch bei einer späteren Änderung nicht im Speicher", () => {
  const storage = memory(JSON.stringify({ version: 1, ...hoch })), store = createGraphicsStore({ storage, address: read("quality=mittel&gfx=dof:1") });
  assert.deepEqual([store.values.base, store.values.dof], ["mittel", true]);
  let calls = 0;
  store.subscribe(() => { calls++; });
  store.change({ bloom: false });
  store.change({ bloom: false });
  assert.deepEqual([calls, store.values.bloom, store.values.base], [1, false, "mittel"]);
  assert.deepEqual(createGraphicsStore({ storage }).values, changeGraphics(hoch, { bloom: false }));
  assert.equal(GRAPHICS_STORE, "kabinett3d.grafik");
});

test("FA-E-33: gfx liest Schalter, Namen und Zahlen, Tippfehler brechen ab", () => {
  assert.deepEqual(read("gfx=ssr:0,contact:1,upscale:native,output:720p,fps:30,indirect:aus,anisotropy:1"), { anisotropy: 1, ssr: false, contact: true, upscale: "native", output: "720p", fps: 30, indirect: "aus" });
  assert.deepEqual(read(""), {});
  for (const bad of ["gfx=glanz:1", "gfx=ssr:an", "gfx=upscale:1", "gfx=fps:45", "gfx=anisotropy:3", "gfx=base:hoch", "quality=super"]) assert.throws(() => read(bad), bad);
});
