// Eine Figur in zwei Fassungen: beide bestehen dieselben Regeln, eine Ausnahme gilt für beide, und eine Fassung genügt.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { readChanges } from "../../assets-src/kit/import/delivery.ts";
import { figureSchema, type FigureSpec } from "../../src/world/characterRig.ts";
import { ROOT } from "../lib/alias.mjs";
import { checkVersions } from "./figureVersions.ts";
import step from "./steps/figuren.mjs";
import { denser, edited } from "./testGlb.ts";

const file = (name: string) => fs.readFileSync(path.join(ROOT, name)), json = (name: string) => JSON.parse(file(name).toString()) as never;
const read = (id: string) => ({ glb: file(`assets-src/${id}/quelle/${id}.glb`), spec: figureSchema.parse(json(`world3d/figuren/${id}.json`)), animations: json(`assets-src/${id}/inhalt/animations.json`) });
const bare = (spec: FigureSpec): FigureSpec => ({ ...spec, chains: [], capsules: [] });

test("FA-DEV-29, FA-E-44: Die feine Fassung hält ihre eigene Grenze, und jede Meldung zu ihr sagt, dass sie gemeint ist", async () => {
  // Ohne Rolle gilt die Grenze einer Nebenfigur, und die Meldung nennt das. Im Projekt hat er eine, hier fehlt sie mit Absicht
  const { glb, spec: known, animations } = read("statist-pruefer"), spec = { ...known, role: undefined }, run = async (triangles: number) => (await checkVersions({ normal: glb, fine: denser(glb, "statist-pruefer_haar", triangles) }, bare(spec), animations, { delivered: true })).errors;
  const alone = (await checkVersions({ normal: glb }, bare(spec), animations, { delivered: true })).errors;
  assert.ok(alone.length > 0 && alone.every((e) => !/feine Fassung/.test(e)));
  const good = await run(80_000);
  assert.deepEqual(good.slice(0, alone.length), alone);
  assert.deepEqual(good.slice(alone.length).filter((e) => !/^(figure\.[a-z-]+: )?feine Fassung: /.test(e)), []);
  assert.ok(good.includes(alone.find((e) => e.startsWith("figure.anchor-missing"))!.replace(": ", ": feine Fassung: ")), good.join("\n"));
  assert.match((await run(160_000)).join("\n"), /^figure\.triangles: feine Fassung: [\d.]+ Dreiecke, als Nebenfigur sind 150\.000 erlaubt\. In world3d\/figuren\/<id>\.json steht keine role/m);
});

test("FA-DEV-29, FA-E-44: Passt die feine Fassung nicht, steht nur das da, und ihre Grenze gilt trotzdem", async () => {
  const { glb, spec, animations } = read("statist-pruefer"), fine = edited(denser(glb, "statist-pruefer_haar", 160_000), ({ nodes }) => { nodes.find((n) => n.name === "jaw")!.name = "kiefer"; });
  const found = (await checkVersions({ normal: glb, fine }, bare(spec), animations, { delivered: true })).errors.filter((e) => /feine Fassung/.test(e));
  assert.deepEqual(found.map((e) => e.replace(/\d+\.\d{3} Dreiecke/, "N Dreiecke").replace(/ erlaubt\. In .*/, " erlaubt")), ["figure.fine-mismatch: feine Fassung: Gelenk jaw fehlt", "figure.fine-mismatch: feine Fassung: Gelenk kiefer gibt es nur hier", "figure.triangles: feine Fassung: N Dreiecke, als Nebenfigur sind 150.000 erlaubt"]);
});

test("FA-DEV-29: Eine Ausnahme beim Stoff ist erst überflüssig, wenn keine der beiden Fassungen sie braucht", async () => {
  const { glb, spec, animations } = read("regina-aurum-zimmerpartnerin"), { cloth } = readChanges(file("assets-src/regina-aurum-zimmerpartnerin/anpassung.json"));
  const [skirt, hair] = ["rock", "haar"].map((n) => `regina-aurum-zimmerpartnerin_${n}`) as [string, string];
  const rock = { ...spec, chains: spec.chains.filter((c) => c.name === "rock") };
  // Ohne Fläche liegt nichts im Stoff: Diese Fassung braucht die Ausnahme nicht
  const few = denser(glb, skirt, 1), many = denser(glb, skirt, 60_000), more = denser(glb, hair, 60_000);
  const unused = async (normal: Uint8Array, fine?: Uint8Array) => (await checkVersions({ normal, fine }, rock, animations, { delivered: true, changes: { cloth: cloth! } })).errors.filter((e) => /override-unused|fine-mismatch/.test(e));
  assert.deepEqual(await unused(glb, more), [], "beide brauchen sie");
  assert.deepEqual(await unused(glb, many), [], "nur die normale braucht sie");
  assert.deepEqual(await unused(few, glb), [], "nur die feine braucht sie");
  assert.equal((await unused(few, many)).length, cloth!.length, "keine braucht sie, einmal gemeldet");
  assert.equal((await unused(few)).length, cloth!.length, "ohne feine Fassung bleibt es wie bisher");
});

test("FA-DEV-29: Prüfschritt: ohne feine Fassung nur ein Satz in den Werten, ohne Figur dazu ein Fehler, ungebaut eine Warnung", async () => {
  const id = "statist-pruefer", { glb, spec, animations } = read(id), root = fs.mkdtempSync(path.join(os.tmpdir(), "fassung-"));
  const put = (name: string, data: string | Uint8Array) => { const full = path.join(root, name); fs.mkdirSync(path.dirname(full), { recursive: true }); fs.writeFileSync(full, data); };
  const run = async () => { const { errors, warnings, info } = await step.run({ root }); return { fine: errors.filter((e: string) => /fein/.test(e)), warnings: warnings.filter((w: string) => /fein/.test(w)), info }; };
  try {
    put("world3d/figurenlook/stufen.json", file("world3d/figurenlook/stufen.json"));
    put(`world3d/figuren/${id}.json`, JSON.stringify(bare(spec))); put(`assets-out/${id}.glb`, glb); put(`content3d/characters/${id}/animations.json`, JSON.stringify(animations));
    // Eine übrig gebliebene GLB ohne Quelle zählt nicht
    put(`assets-out/${id}-fein.glb`, "alt");
    const single = await run();
    assert.deepEqual([single.fine, single.warnings], [[], []]);
    assert.match(single.info, /figure\.fine-missing: ohne feine Fassung: statist-pruefer$/);
    put(`assets-src/${id}-fein/index.ts`, ""); fs.rmSync(path.join(root, `assets-out/${id}-fein.glb`));
    const unbuilt = await run();
    assert.deepEqual([unbuilt.fine, unbuilt.warnings], [[], [`${id}: feine Fassung ist noch nicht gebaut`]]);
    assert.doesNotMatch(unbuilt.info, /fine-missing/);
    put("assets-src/niemand-fein/index.ts", ""); put(`assets-out/${id}-fein.glb`, edited(glb, ({ nodes }) => { nodes.find((n) => n.name === "jaw")!.name = "kiefer"; }));
    const wrong = (await run()).fine.join("\n");
    assert.match(wrong, /figure\.fine-mismatch: assets-src\/niemand-fein: Eine Figur „niemand“ gibt es nicht/);
    assert.match(wrong, /statist-pruefer: figure\.fine-mismatch: feine Fassung: Gelenk jaw fehlt/);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test("FA-DEV-29: Keine Figur heißt wie eine feine Fassung", () => {
  const { spec } = read("statist-pruefer"), found = figureSchema.safeParse({ ...spec, id: "gaertnerin-fein" });
  assert.match(found.error!.issues[0]!.message, /„-fein“ gehört der feinen Fassung/);
});
