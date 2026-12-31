import assert from "node:assert/strict";
import test from "node:test";
import { QUALITY, UPSCALE, type QualityName } from "../render/quality.ts";
import { COLUMNS } from "../ui/grafik/rows.ts";
import { changeGraphics, FULL_MACHINE, GRADED, OUTPUTS, outputSize, presetSettings, qualityOf, type Machine, type OutputName } from "./graphics.ts";
import { createGraphicsStore, GRAPHICS_STORE, readGraphicsAddress, readSaved } from "./graphicsStore.ts";

const hoch = presetSettings("hoch"), WEBGL: Machine = { webgpu: false, gpu: "unbekannt" };
const memory = (text: string | null = null) => { let value = text; return { getItem: () => value, setItem: (_: string, v: string) => { value = v; }, get text() { return value; } }; };
const readSavedGraphics = (text: string | null, start: "niedrig" | "hoch") => readSaved(text, start === "hoch" ? FULL_MACHINE : WEBGL).values;
const read = (search: string) => readGraphicsAddress(new URLSearchParams(search));

test("FA-E-33: Niedrig, Mittel, Hoch und Ultra zeichnen mit genau diesen Zahlen", () => {
  const on = { dof: true, contact: true, motion: true, normals: true, antialias: "fsr", bloom: { scale: 0.5 }, ssr: { scale: 0.5, quality: 0.3 }, floor: { scale: 0.5 }, sunShadow: { size: 2048, hz: 0 } };
  assert.deepEqual(qualityOf(presetSettings("niedrig")), {
    name: "niedrig", renderScale: 0.57, normals: false, antialias: "fsr", sunShadow: { size: 1024, hz: 30 }, shadowSpots: 0, particles: 0.4,
    ao: null, godrays: null, bloom: { scale: 0.5 }, dof: false, ssr: null, floor: null, contact: false, motion: false,
  });
  assert.deepEqual(qualityOf(presetSettings("mittel")), {
    ...on, name: "mittel", renderScale: 0.57, shadowSpots: 1, particles: 1, ao: { scale: 0.5, samples: 6 }, godrays: { scale: 0.5, steps: 16 },
    bloom: { scale: 0.35 }, ssr: { scale: 0.5, quality: 0.2 }, floor: { scale: 0.35 },
  });
  assert.deepEqual((["niedrig", "mittel", "hoch", "ultra"] as const).map((name) => [presetSettings(name).surface, presetSettings(name).output, presetSettings(name).fps]), [["hoch", "1440p", 60], ["mittel", "1080p", 60], ["hoch", "1440p", 60], ["hoch", "1440p", 30]]);
  assert.deepEqual(qualityOf(hoch), { ...on, name: "hoch", renderScale: 0.57, shadowSpots: 1, particles: 1, ao: { scale: 0.5, samples: 8 }, godrays: { scale: 0.5, steps: 24 } });
  assert.deepEqual(qualityOf(presetSettings("ultra")), { ...on, name: "ultra", renderScale: 1, shadowSpots: 2, particles: 1.5, ao: { scale: 1, samples: 16 }, godrays: { scale: 0.5, steps: 48 } });
});

test("FA-E-98: Jede Güte, die das Menü anbietet, ergibt in jeder Stufe ihre Werte und ändert sonst nichts", () => {
  const want = {
    indirect: ["ao", { aus: null, mittel: { scale: 0.5, samples: 6 }, hoch: { scale: 0.5, samples: 8 }, ultra: { scale: 1, samples: 16 } }],
    godrays: ["godrays", { aus: null, mittel: { scale: 0.5, steps: 16 }, hoch: { scale: 0.5, steps: 24 }, ultra: { scale: 0.5, steps: 48 } }],
    ssr: ["ssr", { aus: null, mittel: { scale: 0.5, quality: 0.2 }, hoch: { scale: 0.5, quality: 0.3 } }],
    floor: ["floor", { aus: null, mittel: { scale: 0.35 }, hoch: { scale: 0.5 } }],
    bloom: ["bloom", { aus: null, mittel: { scale: 0.35 }, hoch: { scale: 0.5 } }],
  } as const;
  for (const key of GRADED) {
    const [part, grades] = want[key], offered = COLUMNS.flat().flatMap((g) => g.rows).find((r) => r.key === key)!.choices.map(([value]) => value);
    assert.deepEqual(offered, Object.keys(grades), key);
    for (const name of Object.keys(QUALITY) as QualityName[]) for (const [grade, value] of Object.entries(grades))
      assert.deepEqual(qualityOf(changeGraphics(presetSettings(name), { [key]: grade })), { ...QUALITY[name], [part]: value }, `${name}, ${key} ${grade}`);
  }
});

test("FA-E-33: Jede Voreinstellung ergibt genau ihre Stufe der Bildkette", () => {
  for (const name of Object.keys(QUALITY) as QualityName[]) assert.deepEqual(qualityOf(presetSettings(name)), QUALITY[name], name);
  assert.deepEqual([hoch.preset, hoch.output, hoch.fps, hoch.upscale], ["hoch", "1440p", 60, "balanced"]);
  assert.deepEqual([presetSettings("niedrig").upscale, presetSettings("ultra").upscale], ["balanced", "native"]);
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
  const own = changeGraphics(presetSettings("ultra"), { bloom: "aus" });
  assert.deepEqual([own.preset, own.base, qualityOf(own).ao], ["eigene", "ultra", QUALITY.ultra.ao]);
  assert.equal(changeGraphics(own, { bloom: "hoch" }).preset, "ultra");
  assert.equal(changeGraphics(hoch, { output: "720p", fps: 30 }).preset, "hoch");
});

test("FA-E-33: Handwahl der Hochskalierung schaltet die Anpassung aus, auch bei gleicher Stufe. Eine Voreinstellung schaltet sie wieder ein", () => {
  const niedrig = presetSettings("niedrig");
  assert.deepEqual([niedrig.adaptive, hoch.adaptive, presetSettings("ultra").adaptive], [true, false, false], "Hoch und Ultra ohne Anpassung, sonst kämen die Schlieren unter Last zurück");
  const same = changeGraphics(niedrig, { upscale: "balanced" });
  assert.deepEqual([same.adaptive, same.preset], [false, "niedrig"]);
  assert.equal(changeGraphics(same, { bloom: "aus" }).adaptive, false);
  const back = changeGraphics(changeGraphics(same, { output: "900p" }), { preset: "niedrig" });
  assert.deepEqual([back.adaptive, back.output, back.preset], [true, "900p", "niedrig"]);
});

test("FA-E-33: Kaputter Speicher ergibt die Vorgaben, ein einzelner falscher Wert nur dessen Vorgabe", () => {
  for (const text of [null, "{", "7", "null", "[]", JSON.stringify({ ...hoch, version: 99, preset: "ultra" })]) assert.deepEqual(readSavedGraphics(text, "hoch"), hoch, String(text));
  const mixed = readSavedGraphics(JSON.stringify({ version: 1, ...changeGraphics(hoch, { bloom: "aus" }), upscale: "riesig", fps: 45, fremd: 1 }), "hoch");
  assert.deepEqual(mixed, { ...hoch, preset: "eigene", bloom: "aus" });
  assert.equal(readSavedGraphics(null, "niedrig").preset, "niedrig");
});

test("FA-E-33: Anisotrope Filterung ist in jeder Voreinstellung voll an. Ein Speicher von früher kennt sie nicht und bekommt sie", () => {
  for (const name of Object.keys(QUALITY) as QualityName[]) assert.equal(presetSettings(name).anisotropy, 8, name);
  assert.equal(changeGraphics(hoch, { anisotropy: 1 }).preset, "eigene");
  const now = changeGraphics(hoch, { bloom: "aus" }), early = JSON.stringify({ version: 1, ...now, anisotropy: undefined });
  assert.ok(!early.includes("anisotropy"));
  assert.deepEqual(readSavedGraphics(early, "hoch"), now);
});

test("FA-E-43: Nur Ultra nimmt die feinen Figuren. Einzeln gewählt sind sie „eigene“, die Bildkette bleibt dieselbe", () => {
  assert.deepEqual((["niedrig", "hoch", "ultra"] as const).map((name) => presetSettings(name).models), ["hoch", "hoch", "ultra"]);
  const own = changeGraphics(hoch, { models: "ultra" });
  assert.deepEqual([own.preset, own.base, qualityOf(own)], ["eigene", "hoch", qualityOf(hoch)]);
  assert.deepEqual([changeGraphics(own, { models: "hoch" }).preset, changeGraphics(own, { preset: "niedrig" }).models], ["hoch", "hoch"]);
  assert.deepEqual([read("gfx=models:ultra"), read("gfx=models:hoch")], [{ models: "ultra" }, { models: "hoch" }]);
  assert.throws(() => read("gfx=models:1"));
});

test("FA-E-43: Ein Speicher von früher kennt die Wahl nicht und bekommt sie aus seiner Voreinstellung", () => {
  for (const name of ["hoch", "ultra"] as const) {
    const now = changeGraphics(presetSettings(name), { bloom: "aus" }), early = JSON.stringify({ version: 3, ...now, models: undefined });
    assert.ok(!early.includes("models"));
    assert.deepEqual(readSavedGraphics(early, "hoch"), now, name);
  }
  const storage = memory();
  createGraphicsStore({ storage }).change({ models: "ultra" });
  assert.equal(createGraphicsStore({ storage }).values.models, "ultra");
});

test("FA-E-33: Ein Speicher der ersten Fassung hatte die Anpassung immer an. Sie gilt nicht als gewählt, der Rest bleibt", () => {
  const early = (s: object) => readSavedGraphics(JSON.stringify({ ...s, version: 1, adaptive: true }), "hoch");
  assert.deepEqual(early({ ...hoch, output: "900p" }), { ...hoch, output: "900p" });
  assert.deepEqual(early(changeGraphics(hoch, { bloom: "aus" })), changeGraphics(hoch, { bloom: "aus" }));
  assert.equal(readSavedGraphics(JSON.stringify({ ...hoch, version: 2, adaptive: true }), "hoch").adaptive, true, "In der neuen Fassung ist sie eine Wahl");
});

test("FA-E-33: Alte Speicher hielten auch nie gewählte Vorgaben fest. 1080p und 0,67 weichen den neuen, echte Wahl bleibt", () => {
  const old = (s: object) => readSavedGraphics(JSON.stringify({ ...hoch, output: "1080p", upscale: "quality", ...s, version: 2 }), "hoch");
  assert.deepEqual(old({}), hoch);
  assert.deepEqual(old({ preset: "eigene", ssr: "aus" }), changeGraphics(hoch, { ssr: "aus" }));
  assert.deepEqual(old({ preset: "eigene", output: "900p", upscale: "native" }), changeGraphics(hoch, { output: "900p", upscale: "native" }));
  assert.deepEqual(old({ ...presetSettings("ultra"), output: "720p" }), { ...presetSettings("ultra"), output: "720p" });
});

test("FA-E-33: Im Speicher steht nur, was gewählt wurde. Auch eine gewählte Vorgabe bleibt als Wahl der Ausgabe stehen", () => {
  const storage = memory(), saved = () => JSON.parse(storage.text!) as Record<string, unknown>;
  createGraphicsStore({ storage }).change({ ssr: "aus" });
  assert.deepEqual(saved(), { version: 4, preset: "eigene", base: "hoch", ssr: "aus" });
  createGraphicsStore({ storage }).change({ output: "1440p" });
  createGraphicsStore({ storage }).change({ bloom: "aus" });
  assert.deepEqual(saved(), { version: 4, preset: "eigene", base: "hoch", output: "1440p", ssr: "aus", bloom: "aus" });
  assert.equal(createGraphicsStore({ storage, machine: WEBGL }).values.output, "1440p");
});

test("FA-E-33: Ohne WebGPU beginnt das Spiel mit 1080p, auch wenn eine andere Voreinstellung gespeichert ist", () => {
  const storage = memory();
  assert.equal(createGraphicsStore({ storage, machine: WEBGL }).values.output, "1080p");
  createGraphicsStore({ storage, machine: WEBGL }).change({ preset: "ultra" });
  assert.deepEqual([createGraphicsStore({ storage, machine: WEBGL }).values.output, createGraphicsStore({ storage }).values.output], ["1080p", "1440p"]);
});

test("FA-E-33: Jede Hochskalierung nimmt `fsr`, der Wechsel baut die Kette nicht um. Ein Vergleich kann einen anderen Filter erzwingen", () => {
  for (const name of Object.keys(QUALITY) as QualityName[]) for (const upscale of Object.keys(UPSCALE) as (keyof typeof UPSCALE)[])
    assert.equal(qualityOf(changeGraphics(presetSettings(name), { upscale })).antialias, "fsr", `${name} ${upscale}`);
  assert.deepEqual([qualityOf(hoch, "traa").antialias, qualityOf(hoch, "aus").antialias], ["traa", "fsr"]);
});

test("FA-E-33: Speichern und Lesen ergibt dasselbe, auch mit abgeschalteter Anpassung", () => {
  for (const change of [{ preset: "ultra" as const }, { upscale: "quality" as const }, { upscale: "native" as const, output: "1440p" as const }, { ssr: "aus" as const, fps: 30 as const }, { anisotropy: 4 as const }]) {
    const storage = memory();
    createGraphicsStore({ storage }).change(change);
    assert.deepEqual(createGraphicsStore({ storage }).values, changeGraphics(hoch, change), JSON.stringify(change));
  }
});

test("FA-E-33: Die Adresse geht vor und landet auch bei einer späteren Änderung nicht im Speicher", () => {
  const storage = memory(JSON.stringify({ version: 1, ...hoch })), store = createGraphicsStore({ storage, address: read("quality=niedrig&gfx=dof:1") });
  assert.deepEqual([store.values.base, store.values.dof], ["niedrig", true]);
  let calls = 0;
  store.subscribe(() => { calls++; });
  store.change({ bloom: "aus" });
  store.change({ bloom: "aus" });
  assert.deepEqual([calls, store.values.bloom, store.values.base], [1, "aus", "niedrig"]);
  assert.deepEqual(createGraphicsStore({ storage }).values, changeGraphics(hoch, { bloom: "aus" }));
  assert.equal(GRAPHICS_STORE, "kabinett3d.grafik");
});

test("FA-E-33: gfx liest Schalter, Namen und Zahlen, Tippfehler brechen ab", () => {
  assert.deepEqual(read("gfx=ssr:0,contact:1,upscale:native,output:720p,fps:30,indirect:aus,anisotropy:1"), { anisotropy: 1, ssr: false, contact: true, upscale: "native", output: "720p", fps: 30, indirect: "aus" });
  assert.deepEqual(read(""), {});
  for (const bad of ["gfx=glanz:1", "gfx=ssr:an", "gfx=upscale:1", "gfx=fps:45", "gfx=anisotropy:3", "gfx=base:hoch", "quality=super"]) assert.throws(() => read(bad), bad);
});
