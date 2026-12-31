import assert from "node:assert/strict";
import test from "node:test";
import { NoToneMapping, PerspectiveCamera, Scene, SRGBColorSpace, Texture, type Node, type PassNode, type WebGPURenderer } from "three/webgpu";
import { vec4 } from "three/tsl";
import { fineness } from "../materials/filter.ts";
import { createCloseUp } from "../ui/items/closeUp.ts";
import { chainKey, type buildChain } from "./chain.ts";
import { createHighlight } from "./highlight.ts";
import { createPipeline, type PipelineOptions } from "./pipeline.ts";
import { QUALITY, type Quality } from "./quality.ts";

const settle = () => new Promise((r) => setTimeout(r, 0));

/** Genug vom Renderer, um Ketten aufzubauen und zu tauschen. Gezeichnet wird nichts, `log` nennt jedes Bild. */
function fixture(options: Partial<PipelineOptions> = {}) {
  const log: string[] = [], state = { fail: false, compiles: 0, freed: 0, cuts: 0, ready: (_filter: string): boolean => true };
  let target: unknown = null;
  const renderer = {
    backend: { isWebGPUBackend: true }, toneMapping: NoToneMapping, outputColorSpace: SRGBColorSpace, dithering: false, xr: { enabled: false },
    getRenderTarget: () => target, setRenderTarget: (t: unknown) => { target = t; }, getMRT: () => null, setMRT() {}, setOpaqueSort() {}, samples: 0, getOutputBufferType: () => 1016,
    getDrawingBufferSize: (v: { set(x: number, y: number): void }) => { v.set(1920, 1080); return v; },
    compileAsync: async () => { state.compiles++; },
    render() { log.push(target ? "Probe" : "Bild"); if (target && state.fail) throw new Error("Programm kaputt"); },
  } as unknown as WebGPURenderer;
  const tuned: Quality[] = [], passes: unknown[] = [], filters: string[] = [], camera = new PerspectiveCamera();
  const blurs: number[] = [];
  const build: typeof buildChain = ({ scenePass, controls, quality }) => { passes.push(scenePass); filters.push(quality.antialias); return { output: vec4(0, 0, 0, 1), tune: (q) => void tuned.push(q), beforeRender() { blurs.push(controls.blur.value); }, cut() { state.cuts++; }, ready: () => state.ready(quality.antialias), dispose() { state.freed++; } }; };
  const pipeline = createPipeline({ renderer, scene: new Scene(), camera, quality: QUALITY.hoch, build, ...options });
  return { pipeline, renderer, log, state, tuned, passes, blurs, filters, camera };
}

test("FA-E-33: Die Tiefe für Saum und Effekte hängt nicht am Hauptpass, sonst zeichnen sie ihn vorab und ohne Kantenglättung", () => {
  const { sceneDepth } = fixture().pipeline;
  assert.equal((sceneDepth as { passNode?: unknown }).passNode, undefined);
  assert.equal((sceneDepth.value as { isDepthTexture?: boolean }).isDepthTexture, true);
});

test("FA-E-33: Innenauflösung und Probenzahl sind nur Werte, die Kette bleibt stehen", async () => {
  const { pipeline, passes, tuned } = fixture(), changed = { ...QUALITY.hoch, renderScale: 0.5, ao: { scale: 1, samples: 16 } };
  assert.equal(await pipeline.apply(changed), true);
  assert.equal(passes.length, 1);
  assert.deepEqual(tuned.at(-1), changed);
});

test("FA-E-33: Die Muster rechnen ihre Feinheit für die Ausgabe, ohne Verlauf für den gerechneten Bildpunkt", async () => {
  const { pipeline } = fixture();
  pipeline.render();
  assert.equal(fineness.value, QUALITY.hoch.renderScale);
  await pipeline.apply({ ...QUALITY.hoch, renderScale: 0.5 });
  pipeline.render();
  assert.equal(fineness.value, 0.5);
  fixture({ noTemporal: true }).pipeline.render();
  assert.equal(fineness.value, 1);
});

test("FA-E-33: Ein Effekt weniger baut die Kette neu, aber der Hauptpass bleibt: Kein Material wird übersetzt", async () => {
  const { pipeline, passes, state, log } = fixture(), { controls, sceneDepth } = pipeline, depth = sceneDepth.value, done = pipeline.apply({ ...QUALITY.hoch, ao: null });
  pipeline.render();
  assert.deepEqual(log, ["Bild", "Probe"], "Die Probe kommt nach dem Bild und geht ins Leere");
  await settle();
  pipeline.render();
  assert.equal(state.freed, 0, "Bis die neue steht, bleibt die alte");
  await settle();
  pipeline.render();
  assert.equal(await done, true);
  assert.equal(passes[0], passes[1]);
  assert.deepEqual([state.compiles, state.freed], [0, 1]);
  assert.equal(pipeline.controls, controls);
  assert.equal(pipeline.sceneDepth, sceneDepth);
  assert.equal(sceneDepth.value, depth);
});

test("FA-E-33: Niedrig hat andere Ziele im Hauptpass. Die Materialien werden vorher übersetzt, die Tiefe wechselt am selben Knoten", async () => {
  const { pipeline, passes, state, log } = fixture(), { sceneDepth } = pipeline, depth = sceneDepth.value, done = pipeline.apply(QUALITY.niedrig);
  pipeline.render();
  assert.deepEqual(log, ["Bild"], "Ohne übersetzte Materialien noch keine Probe");
  for (let i = 0; i < 2; i++) { await settle(); pipeline.render(); }
  await settle();
  pipeline.render();
  assert.equal(await done, true);
  assert.notEqual(passes[0], passes[1]);
  assert.equal(state.compiles, 1);
  assert.equal(pipeline.sceneDepth, sceneDepth);
  assert.notEqual(sceneDepth.value, depth);
});

test("FA-E-33: Scheitert der Umbau, bleibt die alte Kette und der Fehler hat seinen Code", async (t) => {
  const { pipeline, state, log } = fixture(), told = t.mock.method(console, "error", () => {});
  state.fail = true;
  const done = pipeline.apply({ ...QUALITY.hoch, bloom: null });
  pipeline.render();
  assert.equal(await done, false);
  assert.match(String(told.mock.calls[0]!.arguments[0]), /^gfx\.switch-failed: .*Programm kaputt/);
  assert.equal(state.freed, 1, "Freigegeben ist nur die neue");
  pipeline.render();
  assert.deepEqual(log, ["Bild", "Probe", "Bild"]);
});

test("FA-E-33: Die ersten zwei Bilder und jede Probe laufen mit voller Tiefenschärfe, danach gilt wieder der Wunsch der Kamera", () => {
  const { pipeline, blurs } = fixture();
  for (let i = 0; i < 3; i++) pipeline.render();
  void pipeline.apply({ ...QUALITY.hoch, bloom: null });
  pipeline.render();
  assert.deepEqual(blurs, [1, 1, 0, 0, 1]);
  assert.equal(pipeline.controls.blur.value, 0);
});

test("FA-E-40: Hinter dem Titel läuft die volle Kette mit", () => {
  const { pipeline, blurs } = fixture();
  for (let i = 0; i < 3; i++) pipeline.render();
  pipeline.render(true); pipeline.render();
  assert.deepEqual(blurs, [1, 1, 0, 1, 0]);
});

test("FA-E-33: Während einer Fahrt wartet der Umbau, und ein neuer Wunsch überholt den alten", async () => {
  let calm = false;
  const { pipeline, log, state } = fixture({ calm: () => calm }), first = pipeline.apply({ ...QUALITY.hoch, bloom: null }), second = pipeline.apply({ ...QUALITY.hoch, ao: null });
  assert.equal(await first, false);
  pipeline.render();
  pipeline.render();
  assert.deepEqual(log, ["Bild", "Bild"]);
  calm = true;
  for (let i = 0; i < 2; i++) { pipeline.render(); await settle(); }
  pipeline.render();
  assert.equal(await second, true);
  assert.equal(state.freed, 2);
});

test("FA-E-33: Jeder Teil der Kette steht im Schlüssel", () => {
  const { hoch } = QUALITY, keys = [hoch, { ...hoch, ao: null }, { ...hoch, godrays: null }, { ...hoch, bloom: null }, { ...hoch, dof: false }, { ...hoch, ssr: null }, { ...hoch, floor: null }, { ...hoch, contact: false }].map(chainKey);
  assert.equal(new Set(keys).size, keys.length);
  assert.equal(chainKey({ ...hoch, renderScale: 0.5 }), chainKey(hoch));
});

test("FA-E-33: Die echte Kette lässt sich in jeder Stufe aufbauen, umstellen und freigeben", () => {
  for (const quality of Object.values(QUALITY)) {
    const pipeline = createPipeline({ renderer: { toneMapping: NoToneMapping, outputColorSpace: SRGBColorSpace, setOpaqueSort() {} } as unknown as WebGPURenderer, scene: new Scene(), camera: new PerspectiveCamera(), quality });
    void pipeline.apply({ ...quality, renderScale: 1 });
    pipeline.dispose();
  }
});

test("FA-E-33: Der Hauptpass ist von außen zu erreichen, damit die Räume dahinter vorab übersetzen, auch nach einem Umbau immer der gültige", async () => {
  const { pipeline, passes } = fixture();
  const matches = (n: number) => { assert.equal(pipeline.scenePass, passes[n]); assert.equal(pipeline.scenePass.getTexture("depth"), pipeline.sceneDepth.value); };
  matches(0);
  const done = pipeline.apply(QUALITY.niedrig);
  for (let i = 0; i < 6; i++) { await settle(); pipeline.render(); }
  assert.equal(await done, true);
  assert.notEqual(passes[0], passes[1]);
  matches(1);
});

test("FA-E-33: Bis der Kantenfilter übersetzt ist, wartet das Laden, und ein Umbau lässt die alte Kette stehen", async () => {
  const { pipeline, state, log } = fixture();
  state.ready = () => false;
  for (let i = 0; i < 4; i++) pipeline.render();
  assert.equal(pipeline.smoothed, false);
  state.ready = () => true;
  pipeline.render();
  assert.equal(pipeline.smoothed, true);
  state.ready = () => false;
  let done = false;
  void pipeline.apply({ ...QUALITY.hoch, bloom: null }).then(() => { done = true; });
  for (let i = 0; i < 6; i++) { pipeline.render(); await settle(); }
  assert.deepEqual([done, state.freed, log.filter((l) => l === "Probe").length], [false, 0, 6]);
  state.ready = () => true;
  for (let i = 0; i < 2; i++) { pipeline.render(); await settle(); }
  assert.deepEqual([done, state.freed], [true, 1]);
});

test("FA-E-33: Scheitert der Kantenfilter beim Laden, baut die Kette mit dem anderen neu auf und das Laden endet", async (t) => {
  const { pipeline, renderer, state, filters, tuned } = fixture({ quality: { ...QUALITY.hoch, antialias: "fsr" } }), told = t.mock.method(console, "error", () => {});
  state.ready = (filter) => {
    if (filter !== "fsr") return true;
    (renderer.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend = false; // steht für „hier geht fsr nicht mehr“, siehe `usableFilter`
    throw new Error("WGSL kaputt");
  };
  for (let i = 0; i < 6 && !pipeline.smoothed; i++) { pipeline.render(); await settle(); }
  assert.match(String(told.mock.calls[0]!.arguments[0]), /^gfx\.filter-failed: .*WGSL kaputt/);
  assert.deepEqual([filters, pipeline.smoothed, state.freed, told.mock.callCount(), tuned.at(-1)!.renderScale], [["fsr", "traa"], true, 1, 1, 1]);
});

test("FA-E-33: Springt die Kamera, vergisst die Kette ihren Verlauf, genau einmal. Bei einer Fahrt behält sie ihn", () => {
  const { pipeline, state, camera } = fixture(), cutsAfter = (move: () => void) => { move(); pipeline.render(); return state.cuts; };
  assert.equal(cutsAfter(() => {}), 0);
  assert.equal(cutsAfter(() => camera.position.set(0, 0, 0.1)), 0);
  assert.equal(cutsAfter(() => camera.position.set(4, 0, 0)), 1);
  assert.equal(cutsAfter(() => {}), 1);
  assert.equal(cutsAfter(() => camera.lookAt(9, 0, 0)), 2);
});

test("FA-E-33: Springt das Bild, verwischt darin nichts: Was mit dem Schnitt woanders steht, hat sich nicht bewegt", () => {
  const { pipeline, camera } = fixture(), { shutter } = pipeline.controls, after = (move: () => void) => { shutter.value = 1; move(); pipeline.render(); return shutter.value; };
  assert.deepEqual([after(() => {}), after(() => { camera.userData.cut = true; }), after(() => {}), after(() => camera.position.set(4, 0, 0))], [1, 0, 1, 0]);
});

test("FA-E-40: Das erste gesehene Bild nach ungesehenen beginnt ohne deren unscharfen Verlauf, danach läuft er weiter", () => {
  const { pipeline, state } = fixture(), cutsAfter = (all?: boolean) => { pipeline.render(all); return state.cuts; };
  assert.deepEqual([cutsAfter(), cutsAfter(true), cutsAfter(true), cutsAfter(), cutsAfter(false)], [0, 0, 0, 1, 1]);
});

test("FA-E-33: Niedrig baut mit WebGPU `fsr` ein, mit WebGL2 `traa` in voller Auflösung, denn hochrechnen kann es nicht", async () => {
  assert.deepEqual(fixture({ quality: QUALITY.niedrig }).filters, ["fsr"]);
  const renderer = { backend: { isWebGLBackend: true }, toneMapping: NoToneMapping, outputColorSpace: SRGBColorSpace, setOpaqueSort() {} } as unknown as WebGPURenderer;
  const { filters, tuned, pipeline } = fixture({ quality: QUALITY.niedrig, renderer });
  assert.deepEqual([filters, tuned.at(-1)!.renderScale], [["traa"], 1]);
  assert.equal(await pipeline.apply({ ...QUALITY.niedrig, renderScale: 0.5 }), true);
  assert.equal(tuned.at(-1)!.renderScale, 1);
});

test("FA-E-33: Stimmung: Effekte bekommen sie, Saum und Nahansicht laufen daran vorbei", (t) => {
  const graded: Node[] = [], { pipeline } = fixture({ grade: { node(image) { graded.push(image); return image; }, set() {} } });
  const inside = (node: Node) => { let found = false; graded.at(-1)!.traverse((n) => { found ||= n === node; }); return found; };
  const layers: Node<"vec4">[] = [], add = pipeline.addOverlay;
  pipeline.addOverlay = (node, options) => { layers.push(node); return add(node, options); };
  const effect = vec4(1, 0, 0, 0.5), off = pipeline.addOverlay(effect);
  assert.ok(inside(effect));
  createHighlight({ renderer: {} as WebGPURenderer, camera: new PerspectiveCamera(), pipeline });
  Object.assign(globalThis, { matchMedia: () => ({ matches: false }) });
  t.after(() => { delete (globalThis as { matchMedia?: unknown }).matchMedia; });
  createCloseUp({ ctx: { pipeline }, onFrame() {} } as never, { large: { texture: new Texture() } } as never);
  assert.equal(layers.length, 3);
  assert.deepEqual(layers.map(inside), [true, false, false]);
  off();
  assert.ok(!inside(effect));
});

test("FA-E-33: Stufenwechsel: Ein Hauptpass wird erst freigegeben, wenn nichts mehr übersetzt, auch nicht für einen anderen", async () => {
  const { pipeline, renderer, passes } = fixture(), open: (() => void)[] = [], gone: number[] = [];
  renderer.compileAsync = () => new Promise<void>((done) => open.push(done));
  const watch = () => { const n = passes.length - 1; (passes[n] as PassNode).renderTarget.addEventListener("dispose", () => gone.push(n)); };
  const superseded = pipeline.apply(QUALITY.niedrig);
  watch();
  const warming = pipeline.scenePass.compileAsync(renderer);
  assert.equal(await pipeline.apply(QUALITY.hoch), true);
  assert.equal(await superseded, false);
  assert.deepEqual(gone, [], "Für das überholte Ziel stehen noch Programme aus");
  open[0]!();
  await settle();
  assert.deepEqual(gone, [], "Ein anderer Pass übersetzt noch");
  open[1]!();
  await warming;
  assert.deepEqual(gone, [1]);
  const last = pipeline.apply(QUALITY.niedrig);
  watch();
  pipeline.dispose();
  open[2]!();
  await settle();
  assert.equal(await last, false);
  assert.deepEqual(gone, [1, 2]);
});
