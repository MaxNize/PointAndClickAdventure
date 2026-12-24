// Regeln für gelieferte Figuren, jede an einem absichtlichen Fehler: die Lieferung, wie sie kam, ohne den Umbau des Imports.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { readChanges } from "../../assets-src/kit/import/delivery.ts";
import { figureSchema, type FigureSpec } from "../../src/world/characterRig.ts";
import { ROOT } from "../lib/alias.mjs";
import { checkFigure } from "./figureRules.ts";
import step from "./steps/figuren.mjs";

const file = (name: string) => fs.readFileSync(path.join(ROOT, name)), json = (name: string) => JSON.parse(file(name).toString()) as unknown;
const read = (id: string) => ({
  glb: file(`assets-src/${id}/quelle/${id}.glb`), spec: figureSchema.parse(json(`world3d/figuren/${id}.json`)), changes: readChanges(file(`assets-src/${id}/anpassung.json`)),
  animations: json(`assets-src/${id}/inhalt/animations.json`) as Record<string, { duration: number }>,
});
/** Ohne Schwungketten: Die Stoffprüfung dauert Sekunden und zählt hier nicht. */
const bare = (spec: FigureSpec): FigureSpec => ({ ...spec, chains: [], capsules: [] });

test("FA-E-35: Lieferung ohne Umbau: Anker fehlen, zu viele Netze, der Besen steckt im Boden", async () => {
  const { glb, spec, animations } = read("domus-lignum-hausmeister"), { errors, warnings } = await checkFigure(glb, bare(spec), animations, { delivered: true });
  assert.match(errors.join("\n"), /figure\.anchor-missing: es fehlt anchor:griff-l, anchor:griff-r, anchor:sprechblase/);
  assert.match(errors.join("\n"), /figure\.meshes: 26 Netze, erlaubt sind 20/);
  assert.match(warnings.join("\n"), /figure\.prop-sink: .*idle \d+ mm/);
});

test("FA-E-35: Unsere Figuren behalten ihre Grenzen: 60 Gelenke, Vita 90, nur gelieferte 140, und jeder Punkt am Boden zählt als Sohle", async () => {
  const { glb, spec, animations } = read("regina-aurum-zimmerpartnerin"), domus = read("domus-lignum-hausmeister");
  const run = async (id: string, delivered: boolean) => (await checkFigure(glb, { ...bare(spec), id }, animations, { delivered })).errors.filter((e) => /Gelenke/.test(e));
  assert.deepEqual(await run("lio", false), ["111 Gelenke, erlaubt sind 60"]);
  assert.deepEqual(await run("vita", false), ["111 Gelenke, erlaubt sind 90"]);
  assert.deepEqual(await run("regina", true), []);
  const broom = async (delivered: boolean) => (await checkFigure(domus.glb, bare(domus.spec), domus.animations, { delivered })).errors.filter((e) => /„idle“: Sohle steckt/.test(e)).length;
  assert.deepEqual([await broom(false), await broom(true)], [1, 0]);
});

test("FA-E-35: Hand im Rock ist ein Fehler, hingenommen in anpassung.json nur für diesen Clip und bis zur genannten Tiefe", async () => {
  const { glb, spec, changes, animations } = read("regina-aurum-zimmerpartnerin"), cloth = changes.cloth!, run = async (accepted: typeof cloth) => {
    const { errors, warnings } = await checkFigure(glb, spec, animations, { delivered: true, changes: { cloth: accepted } });
    return [errors, warnings].map((list) => list.filter((t) => /^figure\.cloth: Clip „bruder-frage“, rock: Arm oder Requisite im Stoff/.test(t)).length);
  };
  assert.deepEqual(await run(cloth), [0, 1]);
  assert.deepEqual(await run(cloth.flatMap((c) => [{ ...c, clip: "idle" }, { ...c, accept: 0.012 }])), [1, 0]);
});

test("FA-E-35: gait.accept nimmt den rutschenden Gang nur bei gelieferten Figuren hin", async () => {
  const { glb, spec, animations } = read("domus-lignum-hausmeister"), changes = { gait: { accept: 0.05, why: "Probe" } }, slips = (list: string[]) => list.filter((t) => /„walk“: Fuß rutscht/.test(t)).length;
  for (const [delivered, expected] of [[true, [0, 1]], [false, [1, 0]]] as const) {
    const { errors, warnings } = await checkFigure(glb, bare(spec), animations, { delivered, changes });
    assert.deepEqual([slips(errors), slips(warnings)], expected, `geliefert: ${delivered}`);
  }
});

test("FA-E-35: Geliefert ist eine Figur mit Steckbrief, eine eigene mit inhalt/ behält die strengen Grenzen", async () => {
  const id = "domus-lignum-hausmeister", { glb, spec, animations } = read(id), root = fs.mkdtempSync(path.join(os.tmpdir(), "figur-"));
  const put = (name: string, data: string | Uint8Array) => { const full = path.join(root, name); fs.mkdirSync(path.dirname(full), { recursive: true }); fs.writeFileSync(full, data); };
  try {
    put("world3d/figurenlook/stufen.json", file("world3d/figurenlook/stufen.json"));
    put(`world3d/figuren/${id}.json`, JSON.stringify(bare(spec)));
    put(`assets-out/${id}.glb`, glb);
    for (const place of [`assets-src/${id}/inhalt`, `content3d/characters/${id}`]) put(`${place}/animations.json`, JSON.stringify(animations));
    const own = (await step.run({ root })).errors.join("\n");
    assert.match(own, /72 Gelenke, erlaubt sind 60/);
    assert.doesNotMatch(own, /figure\./);
    put(`assets-src/${id}/quelle/steckbrief.json`, "{}");
    const delivered = (await step.run({ root })).errors.join("\n");
    assert.match(delivered, /figure\.anchor-missing/);
    assert.doesNotMatch(delivered, /Gelenke/);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});
