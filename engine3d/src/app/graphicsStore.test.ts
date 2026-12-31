// Speicher der Grafikeinstellungen: was frühere Fassungen des Spiels hineingeschrieben haben und was als gewählt gilt.
import assert from "node:assert/strict";
import test from "node:test";
import { changeGraphics, GRADED, presetSettings, startPreset, type GraphicsSettings, type Machine } from "./graphics.ts";
import { applyChange, createGraphicsStore, readGraphicsAddress, readSaved } from "./graphicsStore.ts";

const WEBGPU: Machine = { webgpu: true, gpu: "eigen" }, LAPTOP: Machine = { webgpu: true, gpu: "eingebaut" }, WEBGL: Machine = { webgpu: false, gpu: "unbekannt" };
const memory = (text: string | null = null) => { let value = text; return { getItem: () => value, setItem: (_: string, v: string) => { value = v; }, get text() { return value; } }; };
const read = (text: string, machine = WEBGPU) => readSaved(text, machine).values;
const address = (search: string) => readGraphicsAddress(new URLSearchParams(search));
const graded = (s: GraphicsSettings) => GRADED.map((k) => s[k]).join();

// Wörtlich, was die Fassungen geschrieben haben. 1 und 2 hielten alles fest, 3 nur Abweichungen. Die Texte nie an neuen Code anpassen.
const FULL = (version: 1 | 2, base: string, indirect: string, on: boolean) => `{"version":${version},"preset":"eigene","base":"${base}","output":"900p","fps":60,"adaptive":false,"upscale":"native","indirect":"${indirect}","shadows":"mittel","ssr":${on},"floor":${on},"contact":true,"glass":false,"sheen":true,"heat":false,"motion":true,"godrays":${on},"bloom":${on},"dof":false,"anisotropy":4}`;
const SHORT = (base: string, indirect: string, on: boolean) => `{"version":3,"preset":"eigene","base":"${base}","output":"900p","upscale":"native","indirect":"${indirect}","shadows":"mittel","ssr":${on},"floor":${on},"contact":true,"glass":false,"sheen":true,"heat":false,"motion":true,"godrays":${on},"bloom":${on},"dof":false,"anisotropy":4}`;

test("FA-E-99: „An“ aus den Fassungen 1 bis 3 wird die Güte der Stufe dahinter, „Aus“ bleibt aus. Alles andere bleibt, wie es gewählt war", () => {
  // Reihenfolge wie GRADED: Verdeckung, Lichtbahnen, Spiegelung, Boden, Leuchten
  const on = { mittel: "hoch,hoch,hoch,hoch,hoch", hoch: "hoch,hoch,hoch,hoch,hoch", ultra: "ultra,ultra,hoch,hoch,hoch" };
  for (const base of ["mittel", "hoch", "ultra"] as const) for (const text of [FULL(1, base, "gtao", true), FULL(2, base, "gtao", true), SHORT(base, "gtao", true), FULL(1, base, "aus", false), FULL(2, base, "aus", false), SHORT(base, "aus", false)]) {
    const now = read(text), rest = { output: "900p", upscale: "native", shadows: "niedrig", contact: true, glass: false, sheen: true, heat: false, motion: true, dof: false, anisotropy: 4, base: base === "mittel" ? "niedrig" : base, preset: "eigene" };
    assert.equal(graded(now), text.includes("gtao") ? on[base] : "aus,aus,aus,aus,aus", text);
    assert.deepEqual(Object.fromEntries(Object.keys(rest).map((k) => [k, now[k as keyof GraphicsSettings]])), rest, text);
  }
});

test("FA-E-99: Umbenannte Stufen werden übersetzt, in Fassung 4 heißt „mittel“ nicht mehr „niedrig“", () => {
  for (const version of [1, 2, 3]) assert.deepEqual(read(`{"version":${version},"preset":"mittel","base":"mittel"}`), { ...presetSettings("niedrig"), output: "1440p" }, String(version));
  assert.deepEqual(read(`{"version":3,"preset":"eigene","base":"ultra","shadows":"mittel","models":"normal"}`), changeGraphics(presetSettings("ultra"), { shadows: "niedrig", models: "hoch" }));
  assert.equal(read(`{"version":3,"preset":"eigene","base":"hoch","models":"fein"}`).models, "ultra");
  assert.deepEqual(read(`{"version":4,"preset":"eigene","base":"hoch","shadows":"mittel","bloom":"mittel"}`), changeGraphics(presetSettings("hoch"), { bloom: "mittel" }));
});

test("FA-E-99: Eine gespeicherte Voreinstellung bleibt sie selbst, eine einzelne Abweichung bleibt die einzige", () => {
  assert.deepEqual(read(`{"version":3,"preset":"ultra","base":"ultra"}`), presetSettings("ultra"));
  assert.deepEqual(read(`{"version":3,"preset":"eigene","base":"hoch","ssr":false}`), changeGraphics(presetSettings("hoch"), { ssr: "aus" }));
  assert.deepEqual(read(`{"version":3,"preset":"eigene","base":"mittel","godrays":true}`), changeGraphics(presetSettings("niedrig"), { godrays: "hoch", output: "1440p" }));
  assert.equal(read(`{"version":3,"preset":"eigene","base":"hoch","ssr":true,"dof":false}`).ssr, "hoch");
});

test("FA-E-99: Alt gelesen und neu geschrieben geht nichts verloren", () => {
  for (const base of ["mittel", "hoch", "ultra"]) for (const on of [true, false]) {
    const storage = memory(SHORT(base, on ? "gtao" : "aus", on)), before = createGraphicsStore({ storage }).values;
    createGraphicsStore({ storage }).change({ heat: true });
    assert.deepEqual(createGraphicsStore({ storage }).values, { ...before, heat: true }, `${base} ${on}`);
  }
  const storage = memory();
  createGraphicsStore({ storage }).change({ indirect: "aus", godrays: "aus", ssr: "aus", floor: "aus", bloom: "aus" });
  assert.deepEqual(JSON.parse(storage.text!), {"version":4,"preset":"eigene","base":"hoch","indirect":"aus","godrays":"aus","ssr":"aus","floor":"aus","bloom":"aus"});
  createGraphicsStore({ storage }).change({ indirect: "ultra", godrays: "mittel", ssr: "hoch", floor: "mittel", bloom: "hoch" });
  assert.equal(graded(createGraphicsStore({ storage }).values), "ultra,mittel,hoch,mittel,hoch");
});

test("FA-E-99: Ein altes „Hoch“ ohne gewählte Ausgabe bleibt mit WebGPU bei 1440p, auch mit eingebauter Grafik. Eine gewählte bleibt überall", () => {
  const old = `{"version":3,"preset":"hoch","base":"hoch"}`, chosen = `{"version":3,"preset":"hoch","base":"hoch","output":"900p"}`;
  assert.deepEqual(read(old, LAPTOP), presetSettings("hoch"));
  assert.deepEqual([WEBGPU, LAPTOP, WEBGL].map((m) => [read(old, m).output, read(chosen, m).output]), [["1440p", "900p"], ["1440p", "900p"], ["1080p", "900p"]]);
});

test("FA-E-99: Niedrig zeichnet 1080p. Ein altes „Mittel“ ohne gewählte Ausgabe behält mit WebGPU seine 1440p, auch nach der nächsten Änderung", () => {
  const at = (text: string | null, machine = WEBGPU, search = "") => createGraphicsStore({ storage: memory(text), machine, address: address(search) }).values.output;
  assert.deepEqual([at(`{"version":4,"preset":"niedrig","base":"niedrig"}`), at(null, WEBGPU, "quality=niedrig")], ["1080p", "1080p"]);
  for (const version of [1, 2, 3]) for (const preset of ["mittel", "eigene"]) {
    const old = `{"version":${version},"preset":"${preset}","base":"mittel","bloom":false}`, chosen = old.replace("}", ',"output":"900p"}');
    assert.deepEqual([at(old), at(old, LAPTOP), at(old, WEBGL), at(chosen)], ["1440p", "1440p", "1080p", "900p"], old);
    const storage = memory(old);
    createGraphicsStore({ storage }).change({ dof: true });
    assert.equal(createGraphicsStore({ storage }).values.output, "1440p", old);
  }
});

test("FA-E-99: Die Bildgrenze der Stufe gilt in den Fassungen 1 und 2 nicht als gewählt, jede andere schon", () => {
  const picked = (version: number, base: string, fps: number | string) => readSaved(JSON.stringify({ version, preset: base, base, fps }), WEBGPU);
  for (const version of [1, 2]) {
    assert.deepEqual([picked(version, "ultra", 30).picked.fps, picked(version, "hoch", 60).picked.fps], [false, false]);
    for (const [base, fps] of [["ultra", 60], ["hoch", 30], ["mittel", "unbegrenzt"]] as const) assert.deepEqual([picked(version, base, fps).picked.fps, picked(version, base, fps).values.fps], [true, fps]);
  }
  assert.equal(picked(3, "ultra", 30).picked.fps, true, "In Fassung 3 steht nur, was gewählt ist");
});

test("FA-E-33: Die Bildgrenze steht erst im Speicher, wenn sie jemand gewählt hat, auch wenn es die der Stufe ist", () => {
  const storage = memory(), saved = () => (JSON.parse(storage.text!) as { fps?: unknown }).fps;
  createGraphicsStore({ storage }).change({ preset: "ultra" });
  assert.equal(saved(), undefined);
  createGraphicsStore({ storage }).change({ fps: 30 });
  assert.equal(saved(), 30);
  createGraphicsStore({ storage }).change({ dof: false });
  assert.equal(saved(), 30);
  createGraphicsStore({ storage }).change({ preset: "hoch" });
  assert.deepEqual([saved(), createGraphicsStore({ storage }).values.fps], [undefined, 60], "Eine neue Stufe bringt ihre eigene mit");
});

test("FA-E-33: Die Ausgabe folgt der Stufe nur, solange sie nie gewählt wurde", () => {
  const other = { ...presetSettings("niedrig"), output: "720p" as const }, turn = (output: boolean, machine = WEBGPU) => applyChange({ values: other, picked: { output, fps: false } }, { preset: "hoch" }, machine).values.output;
  assert.deepEqual([turn(false), turn(false, WEBGL), turn(true)], ["1440p", "1080p", "720p"]);
  assert.equal(applyChange({ values: other, picked: { output: false, fps: false } }, { bloom: "aus" }, WEBGPU).values.output, "720p", "Eine Einzeländerung lässt sie stehen");
});

test("FA-E-33: Mittel rechnet 1080p und Hoch 1440p, auch gespeichert, aus der Adresse und beim Wechsel im Menü. Eine gewählte Ausgabe bleibt", () => {
  const storage = memory(), at = (search = "") => { const { preset, output } = createGraphicsStore({ storage, address: address(search) }).values; return `${preset} ${output}`; };
  createGraphicsStore({ storage }).change({ preset: "mittel" });
  assert.deepEqual(JSON.parse(storage.text!), { version: 4, preset: "mittel", base: "mittel" });
  assert.deepEqual([at(), at("quality=hoch"), at("quality=mittel")], ["mittel 1080p", "hoch 1440p", "mittel 1080p"]);
  createGraphicsStore({ storage }).change({ preset: "hoch" });
  assert.deepEqual([at(), at("quality=mittel"), at("quality=mittel&gfx=output:1440p")], ["hoch 1440p", "mittel 1080p", "mittel 1440p"]);
  createGraphicsStore({ storage }).change({ output: "900p" });
  assert.deepEqual([at(), at("quality=mittel")], ["hoch 900p", "mittel 900p"]);
});

test("FA-E-33: Eine Ausgabe aus der Adresse bleibt beim Wechsel der Stufe, gilt aber nur für diese Sitzung. Eine gespeicherte geht der Stufe aus der Adresse vor", () => {
  const storage = memory(), store = createGraphicsStore({ storage, address: address("gfx=output:720p") });
  store.change({ preset: "ultra" });
  assert.deepEqual([store.values.output, createGraphicsStore({ storage }).values.output], ["720p", "1440p"]);
  store.change({ output: "900p" });
  assert.equal(createGraphicsStore({ storage, address: address("quality=niedrig") }).values.output, "900p");
});

test("FA-E-99: gfx=godrays:1 und gfx=indirect:0 gelten weiter: Güte der Stufe aus der Adresse, sonst der gespeicherten", () => {
  const ultra = `{"version":3,"preset":"ultra","base":"ultra"}`, at = (search: string, text: string | null = null) => { const { indirect, godrays } = createGraphicsStore({ storage: memory(text), address: address(search) }).values; return [indirect, godrays].join(); };
  assert.equal(at("gfx=godrays:1,indirect:1"), "hoch,hoch");
  assert.equal(at("gfx=godrays:1,indirect:1", ultra), "ultra,ultra");
  assert.equal(at("quality=hoch&gfx=godrays:1,indirect:1", ultra), "hoch,hoch");
  assert.equal(at("quality=niedrig&gfx=godrays:1,indirect:1", ultra), "hoch,hoch", "In Niedrig ist beides aus, „an“ heißt dann hoch");
  assert.equal(at("gfx=godrays:0,indirect:0", ultra), "aus,aus");
  assert.equal(at("gfx=godrays:mittel,indirect:ultra"), "ultra,mittel");
  for (const bad of ["gfx=godrays:sparsam", "gfx=indirect:gtao", "gfx=ssr:normal", "gfx=models:fein"]) assert.throws(() => address(bad), /Diesen Wert gibt es nicht\. Es gibt: .*hoch/, bad);
  assert.throws(() => address("quality=ausgewogen"), /Es gibt: niedrig, mittel, hoch, ultra/);
});

test("FA-E-97: Ohne gespeicherte Wahl folgt die Stufe der Grafik, ihre Ausgabe kommt mit. Speicher und Adresse gehen vor", () => {
  const start = (machine: Machine, text: string | null = null, search = "") => { const { preset, output } = createGraphicsStore({ storage: memory(text), address: address(search), machine }).values; return `${preset} ${output}`; };
  const other: Machine = { webgpu: true, gpu: "unbekannt" };
  assert.deepEqual([WEBGPU, LAPTOP, other, WEBGL].map((m) => start(m)), ["hoch 1440p", "mittel 1080p", "mittel 1080p", "niedrig 1080p"]);
  assert.equal(startPreset({ webgpu: false, gpu: "eigen" }), "niedrig", "Ohne WebGPU hilft auch eine eigene Karte nicht");
  assert.equal(start(LAPTOP, `{"version":4,"preset":"ultra","base":"ultra"}`), "ultra 1440p");
  assert.equal(start(LAPTOP, `{"version":4,"preset":"hoch","base":"hoch"}`, "quality=mittel"), "mittel 1080p");
  assert.equal(start(LAPTOP, null, "quality=hoch"), "hoch 1440p");
});

test("FA-E-97: Nach der Grafik fragt der Start nur, wenn weder Speicher noch Adresse eine Stufe nennen", () => {
  let asked = 0;
  const machine: Machine = { webgpu: true, get gpu() { asked++; return "eingebaut" as const; } }, start = (text: string | null, search = "") => { asked = 0; const store = createGraphicsStore({ storage: memory(text), address: address(search), machine }); return { store, asked }; };
  for (const [text, search] of [[`{"version":4,"preset":"hoch","base":"hoch"}`, ""], [SHORT("mittel", "gtao", true), ""], [FULL(1, "ultra", "aus", false), ""], [null, "quality=hoch"]] as const) assert.equal(start(text, search).asked, 0, `${text} ${search}`);
  assert.ok(start(null).asked > 0 && start(null, "gfx=dof:0").asked > 0);
  // Gespeichert wird auch dann die Startstufe des Rechners, nicht die Stufe aus der Adresse.
  const storage = memory();
  createGraphicsStore({ storage, address: address("quality=ultra"), machine }).change({ dof: false });
  assert.deepEqual(JSON.parse(storage.text!), { version: 4, preset: "eigene", base: "mittel", dof: false });
});

test("FA-E-97: Der Speicher nennt nie, welche Grafik erkannt wurde, und auf einem anderen Rechner gilt die gewählte Stufe weiter", () => {
  const storage = memory();
  createGraphicsStore({ storage, machine: LAPTOP }).change({ bloom: "aus" });
  assert.deepEqual(JSON.parse(storage.text!), { version: 4, preset: "eigene", base: "mittel", bloom: "aus" });
  assert.equal(createGraphicsStore({ storage, machine: WEBGPU }).values.base, "mittel");
});
