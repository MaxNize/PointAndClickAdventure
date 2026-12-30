// Der 3D-Vertrag (docs/vertrag) und der Quelltext sagen dasselbe: Fehlercodes, Materialtabelle, Beispiele, Verweise.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { pathToFileURL } from "node:url";
import { buildAsset } from "../../assets-src/kit/export.ts";
import { readChanges, readProfile } from "../../assets-src/kit/import/delivery.ts";
import { readRecord } from "../../src/app/saving/record.ts";
import { figureSchema } from "../../src/world/characterRig.ts";
import { composeEffects } from "../../src/world/effects.ts";
import { composePalettes, PALETTE_FILE } from "../../src/world/palettes.ts";
import { joinContent, parseLayer } from "../../src/world/layer.ts";
import { joinWorld } from "../../src/world/layerWorld.ts";
import { passages } from "../../src/world/passageSchema.ts";
import { misplaced } from "../../src/world/fileRules.ts";
import { baseSchema, fragmentSchema, frame } from "../../src/world/schema.ts";
import { readContent } from "../../../tools/content/readContent.mjs";
import { ROOT } from "../lib/alias.mjs";
import { GAMES } from "../lib/games.mjs";
import { checkGlb } from "../check/glb.mjs";
import { codesIn, CORE, sources } from "./codes.mjs";
import { glowRows, surfaceRows } from "./materials.ts";

const DIR = path.join(ROOT, "docs/vertrag"), docs = new Map(fs.readdirSync(DIR).map((f) => [f, fs.readFileSync(path.join(DIR, f), "utf8").replaceAll("\r\n", "\n")]));
const CODE = /`([a-z][a-z0-9]*\.[a-z][a-z0-9]*(?:-[a-z0-9]+)*)`/g, list = ["fehlercodes.md", "fehlercodes-licht.md", "fehlercodes-betrieb.md"].flatMap((f) => docs.get(f)!.split(/^## /m).slice(1));
/** Codes aus der ersten Spalte je Abschnitt der drei Listen */
const listed = list.map((part) => ({
  title: part.split("\n")[0]!, codes: part.split("\n").filter((l) => l.startsWith("| `")).flatMap((l) => [...l.split("|")[1]!.matchAll(CODE)].map((m) => m[1]!)),
}));
const LATER = "Kommt noch", now = listed.filter((s) => s.title !== LATER).flatMap((s) => s.codes), later = listed.find((s) => s.title === LATER)!.codes;
const areas = new Set([...now, ...later].map((c) => c.split(".")[0]!));
const minus = (a: Iterable<string>, b: Iterable<string>) => { const not = new Set(b); return [...new Set(a)].filter((x) => !not.has(x)).sort(); };

test("FA-E-31, FA-E-32, FA-E-34: jeder Code im Quelltext steht in den Fehlercodes und umgekehrt", () => {
  const used = sources(ROOT).flatMap((f) => [...codesIn(fs.readFileSync(f, "utf8"), areas)]);
  assert.deepEqual(minus(used, now), [], "nicht in fehlercodes.md, fehlercodes-licht.md oder fehlercodes-betrieb.md, oder noch unter „Kommt noch“");
  assert.deepEqual(minus(now, used), [], "steht in den Fehlercodes, aber nirgends im Quelltext");
});

test("FA-E-31, FA-E-32, FA-E-34: kein Code steht zweimal in der Liste", () => {
  const all = [...now, ...later];
  assert.deepEqual(all.filter((c, i) => all.indexOf(c) !== i), []);
});

test("FA-E-31, FA-E-32, FA-E-34: die Suche findet Codes in jeder Schreibweise und hält Flags und Spuren nicht dafür", () => {
  const text = 'say("asset.texture", x); { code: "neu.bereich" }; throw new Error(`light.look-missing: weg`); warn("Warnung bake.asset-missing: ohne"); `${r}: baut nicht (asset.build-failed)\\n${e}`; flag("foyer.tor-offen"); track("liquid.quaternion"); fail("content.invalid: Kern")';
  assert.deepEqual([...codesIn(text, new Set(["asset", "liquid"]))].sort(), ["asset.build-failed", "asset.texture", "bake.asset-missing", "light.look-missing", "neu.bereich"]);
});

test("FA-E-31, FA-E-32, FA-E-34: zu jedem Code unter „Prüfung“ gibt es einen Test, der ihn nennt", () => {
  const own = import.meta.filename, tests = sources(ROOT, true).filter((f) => path.resolve(f) !== own).map((f) => fs.readFileSync(f, "utf8").replaceAll("\\", "")).join("\n");
  const checked = listed.filter((s) => s.title.startsWith("Prüfung")).flatMap((s) => s.codes);
  assert.ok(checked.length > 60);
  assert.deepEqual(checked.filter((c) => !new RegExp(`${c.replace(".", "\\.")}(?![a-z-])`).test(tests)), []);
});

test("FA-E-31, FA-E-32, FA-E-34: jeder Code, den der Vertrag nennt, steht in der Liste", () => {
  for (const [file, text] of docs) {
    // Dateien und Flags sehen aus wie Codes, deshalb zählen nur bekannte Bereiche.
    const named = [...text.matchAll(CODE)].map((m) => m[1]!).filter((c) => areas.has(c.split(".")[0]!) && !/\.(json|ts|mjs|md|glb|svg)$/.test(c) && !CORE.includes(c.split(".")[0]!));
    assert.deepEqual(minus(named, [...now, ...later]), [], file);
  }
});

test("FA-E-32: die Materialtabellen stimmen mit names.ts überein", () => {
  const rows = docs.get("material.md")!.split("\n").filter((l) => l.startsWith("| `")), expected = [...surfaceRows(), ...glowRows()];
  assert.equal(rows.length, expected.length, "Zahl der Zeilen");
  expected.forEach((row, i) => {
    assert.ok(rows[i]!.startsWith(row), `erwartet: ${row} …\ngefunden: ${rows[i]}`);
    assert.match(rows[i]!.slice(row.length), /^ \S.* \|$/, `„Wofür“ fehlt: ${row}`);
  });
});

test("FA-E-31: die Beispiele bestehen ihr Schema", () => {
  const checks: Record<string, (json: never) => unknown> = {
    base: (json) => baseSchema.parse(json), fragment: (json) => fragmentSchema.parse(json), frame: (json) => frame.parse(json), passages: ({ passages: json }) => passages.parse(json), figur: (json) => figureSchema.parse(json),
    szenen: (json) => assert.deepEqual(misplaced("world3d/r/szenen.json", fragmentSchema.parse(json)), []),
    anpassung: (json) => readChanges(Buffer.from(JSON.stringify(json))),
    steckbrief: (json) => readProfile(Buffer.from(JSON.stringify(json))),
    stimmungen: (json) => assert.deepEqual(composeEffects({ "world3d/effekte/stimmungen.json": json }).issues, []), aufloesungen: (json) => assert.deepEqual(composeEffects({ "world3d/effekte/aufloesungen.json": json }).issues, []), "kommt-noch": () => {}, farbwelten: (json) => assert.deepEqual(composePalettes({ [PALETTE_FILE]: json }).issues, []),
    schicht: (json) => assert.deepEqual(parseLayer(JSON.stringify(json)).errors, []),
    // Ein kaputtes Feld der Anzeige duldet das Lesen, im Beispiel soll es trotzdem stimmen.
    spielstand: (json) => assert.deepEqual(readRecord(JSON.stringify(json), "hauptspiel"), { ok: true, record: json }),
    ergaenzung: (json) => assert.deepEqual(joinContent(readContent(`${ROOT}${GAMES.hauptspiel.content}`).files, { "content/rooms/zimmer/room.json": json }, { since: "kapitel", start: { flags: [], inventory: [] } }).errors, []),
    geerbt: (json: { inheritedSignals: object }) => {
      const signals = Object.fromEntries(Object.keys(json.inheritedSignals).map((name) => [name, { when: { flag: "alt" }, drives: [{ do: "sound", sound: "wind" }] }]));
      assert.deepEqual(joinWorld({ "world3d/r/base.json": {}, "world3d/r/sounds.json": { schemaVersion: 1, signals } }, { "world3d/r/effekte.json": json }, { since: "kapitel.begonnen" }).issues, []);
    },
    beigabe: (json) => assert.deepEqual(joinWorld({ "world3d/r/base.json": { assets: [] } }, { "world3d/r/beigabe.json": json }).issues, []),
  };
  let count = 0;
  for (const [file, text] of docs) for (const [, kind, json] of text.matchAll(/^ *```json ?(\S*)\n([^]*?)^ *```/gm)) {
    assert.ok(Object.hasOwn(checks, kind!), `${file}: Beispiel ohne bekannte Art „${kind}“, erwartet ${Object.keys(checks).join(", ")}`);
    checks[kind!]!(JSON.parse(json!) as never);
    count++;
  }
  assert.ok(count >= 10);
});

test("FA-E-35: figur.md nennt genau die Felder, die der Steckbrief einer Lieferung haben muss", () => {
  const [, text] = /^```json steckbrief\n([^]*?)^```/m.exec(docs.get("figur.md")!)!, example = JSON.parse(text!) as Record<string, unknown> & { clips: Record<string, object> };
  const read = (json: object) => () => readProfile(Buffer.from(JSON.stringify(json)));
  assert.deepEqual(Object.keys(example), ["id", "name", "leuchtfarbe", "clips"]);
  for (const field of Object.keys(example)) assert.throws(read({ ...example, [field]: undefined }), new RegExp(`figure\\.source-invalid: steckbrief\\.json: ${field}`));
  assert.throws(read({ ...example, clips: { ...example.clips, idle: {} } }), /figure\.source-invalid: steckbrief\.json: clips\.idle\.sekunden/);
});

test("FA-E-32: das Beispiel in asset.md baut und besteht die Prüfung der GLB", async (t) => {
  const [, code] = /^```ts\n([^]*?)^```/m.exec(docs.get("asset.md")!)!, kit = '"../kit/index.ts"', dir = fs.mkdtempSync(path.join(os.tmpdir(), "beispiel-"));
  t.after(() => fs.rmSync(dir, { recursive: true }));
  assert.ok(code!.includes(kit));
  const file = pathToFileURL(path.join(dir, "index.mts"));
  fs.writeFileSync(file, code!.replace(kit, JSON.stringify(pathToFileURL(path.join(ROOT, "assets-src/kit/index.ts")).href)));
  const def = (await import(file.href) as { default: Parameters<typeof buildAsset>[0] }).default;
  assert.deepEqual(checkGlb((await buildAsset(def)).glb, def.budget).errors, []);
});

/** Sprungmarke wie auf GitHub */
const slug = (title: string) => title.trim().toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, "").replaceAll(" ", "-");
test("FA-E-31, FA-E-32, FA-E-34: Verweise führen zu einer Datei und einer Überschrift, jede Datei bleibt unter 200 Zeilen", () => {
  for (const [file, text] of docs) {
    assert.ok(text.split("\n").length < 200, `${file} ist zu lang`);
    for (const [, target, anchor] of text.matchAll(/\]\((?!https?:)([^)#]*)(?:#([^)]+))?\)/g)) {
      const full = target ? path.resolve(DIR, target) : path.join(DIR, file);
      assert.ok(fs.existsSync(full), `${file}: ${target} gibt es nicht`);
      if (anchor) assert.ok([...fs.readFileSync(full, "utf8").matchAll(/^#+ (.+)$/gm)].some((m) => slug(m[1]!) === anchor), `${file}: Überschrift #${anchor} fehlt in ${target || file}`);
    }
  }
});
