// Regeln für gelieferte Figuren, jede an einem absichtlichen Fehler: die Lieferung, wie sie kam, ohne den Umbau des Imports.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { promisedClips, readChanges, readProfile } from "../../assets-src/kit/import/delivery.ts";
import { figureSchema, type FigureSpec } from "../../src/world/characterRig.ts";
import { ROOT } from "../lib/alias.mjs";
import { checkFigure } from "./figureRules.ts";
import step from "./steps/figuren.mjs";

const file = (name: string) => fs.readFileSync(path.join(ROOT, name)), json = (name: string) => JSON.parse(file(name).toString()) as unknown;
const read = (id: string) => ({
  glb: file(`assets-src/${id}/quelle/${id}.glb`), spec: figureSchema.parse(json(`world3d/figuren/${id}.json`)), changes: readChanges(fs.existsSync(path.join(ROOT, `assets-src/${id}/anpassung.json`)) ? file(`assets-src/${id}/anpassung.json`) : undefined),
  animations: json(`assets-src/${id}/inhalt/animations.json`) as Record<string, { duration: number }>,
});
/** GLB, in der ein Name gegen einen gleich langen getauscht ist. */
const renamed = (glb: Uint8Array, from: string, to: string): Uint8Array => Buffer.from(Buffer.from(glb).toString("latin1").replace(`"${from}"`, `"${to}"`), "latin1");
/** GLB mit geändertem JSON-Teil. */
function edited(glb: Uint8Array, change: (json: { animations: { name: string; extras?: object }[] }) => void): Uint8Array {
  const bytes = Buffer.from(glb), length = bytes.readUInt32LE(12), json = JSON.parse(bytes.subarray(20, 20 + length).toString()) as Parameters<typeof change>[0];
  change(json);
  const text = Buffer.from(JSON.stringify(json)), head = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, " ")]), out = Buffer.concat([bytes.subarray(0, 20), head, bytes.subarray(20 + length)]);
  out.writeUInt32LE(out.length, 8); out.writeUInt32LE(head.length, 12);
  return out;
}
const without = <T,>(list: Record<string, T>, ...names: string[]): Record<string, T> => Object.fromEntries(Object.entries(list).filter(([name]) => !names.includes(name)));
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

test("FA-E-35: Hingenommener Stoff gilt je Art und genau einen Clip, höchstens 2,5 cm, und ein Eintrag ohne Wirkung ist ein Fehler", async () => {
  const { glb, spec, changes, animations } = read("regina-aurum-zimmerpartnerin"), [entry] = changes.cloth!, leg = { ...entry, what: "under" as const }, prefix = { ...entry, clip: "bruder" };
  const run = async (cloth: (typeof entry)[]) => (await checkFigure(glb, spec, animations, { delivered: true, changes: { cloth } })).errors.filter((t) => /^figure\.(cloth-accept|override-unused|cloth: Clip „bruder-frage“)/.test(t)).map((t) => t.split(":", 2).join(":"));
  const unused = ["figure.override-unused: anpassung.json, cloth, rock under in „bruder-frage“", "figure.override-unused: anpassung.json, cloth, rock over in „bruder“"];
  assert.deepEqual(await run([leg, prefix]), ["figure.cloth: Clip „bruder-frage“, rock", ...unused]);
  assert.deepEqual(await run([entry, { ...entry, accept: 0.03 }]), ["figure.cloth-accept: anpassung.json, cloth, rock over in „bruder-frage“"]);
  const file = (cloth: object) => () => readChanges(Buffer.from(JSON.stringify({ schemaVersion: 1, cloth: [cloth] })));
  assert.throws(file({ ...entry, clip: "" }), /figure\.source-invalid: .*cloth\.0\.clip/);
  assert.throws(file({ ...entry, what: undefined }), /figure\.source-invalid: .*cloth\.0\.what/);
});

test("FA-E-35: Fehlt der GLB ein Clip, fällt es auf, auch wenn animations.json ihn nicht nennt. Andere Länge als im Steckbrief ist eine Warnung", async () => {
  const { glb, spec, animations } = read("domus-lignum-hausmeister"), promised = promisedClips(readProfile(file("assets-src/domus-lignum-hausmeister/quelle/steckbrief.json")));
  const run = async (bytes: Uint8Array, clips = promised) => { const { errors, warnings } = await checkFigure(bytes, bare(spec), animations, { delivered: true, promised: clips }); return [errors, warnings].map((list) => list.filter((t) => /^figure\.clip-/.test(t))); };
  assert.deepEqual(await run(glb), [[], []]);
  const less = renamed(renamed(glb, "talk", "tolk"), "umdrehen", "umdrohen");
  const { errors } = await checkFigure(less, bare(spec), without(animations, "talk", "umdrehen"), { delivered: true, promised: { umdrehen: 5.6 } });
  assert.ok(errors.includes("figure.clip-missing: Der GLB fehlt talk, umdrehen"), errors.join("\n"));
  assert.deepEqual(await run(glb, { ...promised, winken: 3 }), [[], ["figure.clip-length: Anders als im Steckbrief dauert winken 2.800 s statt 3"]]);
});

test("FA-E-35: clips in den Angaben überstimmt animations.json nicht", async () => {
  const { glb, spec, animations } = read("domus-lignum-hausmeister"), run = async (clips: Record<string, number>, list: Record<string, { duration: number }>) => (await checkFigure(glb, { ...bare(spec), clips }, list, { delivered: true })).errors.filter((t) => /clip-twice/.test(t));
  assert.deepEqual(await run({ winken: 2.8 }, animations), ["figure.clip-twice: winken steht in animations.json und unter clips in world3d/figuren, dort streichen"]);
  assert.deepEqual(await run({ winken: 2.8 }, without(animations, "winken")), []);
});

test("FA-E-35: gait.accept nimmt den rutschenden Gang nur bei gelieferten Figuren hin", async () => {
  const { glb, spec, animations } = read("domus-lignum-hausmeister"), changes = { gait: { accept: 0.05, why: "Probe" } }, slips = (list: string[]) => list.filter((t) => /„walk“: Fuß rutscht/.test(t)).length;
  for (const [delivered, expected] of [[true, [0, 1]], [false, [1, 0]]] as const) {
    const { errors, warnings } = await checkFigure(glb, bare(spec), animations, { delivered, changes });
    assert.deepEqual([slips(errors), slips(warnings)], expected, `geliefert: ${delivered}`);
  }
});

test("FA-E-35: gait.accept über 5 cm ist ein Fehler, ebenso ein Eintrag, obwohl der Fuß gar nicht rutscht", async () => {
  const { glb, spec, animations } = read("domus-lignum-hausmeister"), built = file("assets-out/domus-lignum-hausmeister.glb");
  const run = async (bytes: Uint8Array, accept: number) => (await checkFigure(bytes, bare(spec), animations, { delivered: true, changes: { gait: { accept, why: "Probe" } } })).errors.filter((t) => /gait/.test(t)).map((t) => t.split(":")[0]);
  assert.deepEqual([await run(glb, 0.05), await run(glb, 0.051), await run(built, 0.02)], [[], ["figure.gait-accept"], ["figure.override-unused"]]);
});

test("FA-E-35: Wo die Regel schon 2,5 cm erlaubt, sagt die Prüfung, dass sich mehr nicht hinnehmen lässt", async () => {
  const { glb, spec, animations } = read("unbekannte-person"), cloth = [{ chain: "schoss", what: "under" as const, clip: "walk", accept: 0.025, why: "Probe" }];
  const { errors } = await checkFigure(glb, spec, animations, { delivered: true, changes: { cloth } });
  assert.match(errors.join("\n"), /figure\.cloth-accept: .*schoss under in „walk“: Erlaubt sind hier schon 25 mm/);
});

test("FA-E-35: Was im Stand läuft, nennt keine Schrittlänge, und eine falsche Angabe nennt den richtigen Clip", async () => {
  const { glb, spec, animations } = read("domus-lignum-hausmeister");
  const run = async (name: string, stride: unknown) => (await checkFigure(edited(glb, (json) => { json.animations.find((a) => a.name === name)!.extras = { stride }; }), bare(spec), animations, { delivered: true })).errors.filter((t) => /stride/.test(t));
  assert.deepEqual([await run("idle", 0.5), await run("talk", 0.001), await run("winken", "weit"), await run("walk", undefined)], [["Clip „idle“ nennt extras.stride, läuft aber im Stand"], ["Clip „talk“ nennt extras.stride, läuft aber im Stand"], ["Clip „winken“: extras.stride ist keine Zahl"], ["walk ohne extras.stride"]]);
});

test("FA-E-35: Zeiten einer Spur, die nicht aufsteigen, sind eine Warnung", async () => {
  const run = async (id: string) => { const { glb, spec, animations } = read(id); return (await checkFigure(glb, bare(spec), animations, { delivered: true })).warnings.filter((t) => /clip-times/.test(t)); };
  const [found, ...more] = await run("statist-pruefer");
  assert.match(found, /^figure\.clip-times: .*benoten eye_l\.scale \(nach 4\.535 s kommt 4\.000 s\)/);
  assert.deepEqual([more, await run("domus-lignum-hausmeister")], [[], []]);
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
    put(`assets-src/${id}/quelle/steckbrief.json`, file(`assets-src/${id}/quelle/steckbrief.json`));
    const delivered = (await step.run({ root })).errors.join("\n");
    assert.match(delivered, /figure\.anchor-missing/);
    assert.doesNotMatch(delivered, /Gelenke/);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test("FA-E-35: Eine Stofffamilie, die es nicht gibt, fällt schon in der Prüfung auf, mit Netz und Namen", async () => {
  const { glb, spec, animations } = read("regina-aurum-zimmerpartnerin");
  const wearing = async (stoff: string) => { const own = edited(glb, (json) => { const { nodes } = json as unknown as { nodes: { name: string; mesh?: number; extras?: object }[] }; nodes.find((n) => n.mesh !== undefined)!.extras = { stoff }; }); return (await checkFigure(own, bare(spec), animations, { delivered: true })).errors.filter((e) => e.startsWith("fabric.unknown")); };
  assert.deepEqual(await wearing("haar-silber"), []);
  const [message, ...more] = await wearing("har-silber");
  assert.match(message!, /Netz „.+“ nennt die Stofffamilie „har-silber“.*Bekannt: .*haar-silber/);
  assert.equal(more.length, 0);
});

test("FA-E-35: Wer lächelnde Augen hat, braucht beide Gelenke und in jedem Clip Spuren dafür, sonst blinzelt die Figur dort nie (figure.smile-tracks)", async () => {
  const id = "regina-aurum-zimmerpartnerin", { spec, animations } = read(id), built = file(`assets-out/${id}.glb`);
  type Json = { nodes: { name: string }[]; animations: { name: string; channels: { target: { node: number; path: string } }[] }[] };
  const run = async (change: (json: Json) => void) => (await checkFigure(edited(built, (json) => change(json as unknown as Json)), bare(spec), animations, { delivered: true })).errors.filter((e) => e.startsWith("figure.smile-tracks"));
  assert.deepEqual(await run(() => {}), []);
  assert.deepEqual(await run(({ nodes, animations: list }) => { const clip = list.find((a) => a.name === "idle")!; clip.channels = clip.channels.filter(({ target }) => nodes[target.node]!.name !== "smile_r" || target.path !== "scale"); }), ["figure.smile-tracks: Ohne Spur für das Lid bliebe das Auge offen: idle (smile_r.scale)"]);
  assert.deepEqual(await run(({ nodes }) => { nodes.find((n) => n.name === "smile_l")!.name = "anders_l"; }), ["figure.smile-tracks: Es fehlt das Gelenk smile_l, lächelnde Augen brauchen beide"]);
  assert.deepEqual((await checkFigure(read(id).glb, bare(spec), animations, { delivered: true })).errors.filter((e) => /smile/.test(e)), [], "ohne die Gelenke gilt nichts davon");
});
