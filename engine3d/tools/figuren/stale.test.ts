// Handarbeit und Import: Der Prüfschritt merkt, wenn `inhalt/` und die Angaben nicht mehr zu Quelle und anpassung.json passen.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test, type TestContext } from "node:test";
import { deliveryFiles } from "../../assets-src/kit/import/delivery.ts";
import step from "../check/steps/figuren.mjs";
import { ROOT } from "../lib/alias.mjs";
import { adopt, write } from "./adopt.ts";
import { mergeFigure } from "./derive.ts";
import { specFile } from "./specFile.ts";
import { staleImport } from "./stale.ts";

const ID = "unbekannte-person", OWN = `assets-src/${ID}`, SPEC = `world3d/figuren/${ID}.json`;
const files = Object.fromEntries(deliveryFiles(ID).map((n) => [n, fs.readFileSync(path.join(ROOT, OWN, "quelle", n))]));

type Json = Record<string, unknown>;
/** Leeres Projekt auf Zeit mit der übernommenen Figur, ohne gebaute GLB */
async function project(t: TestContext) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "stand-")), full = (name: string) => path.join(root, name);
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const put = (name: string, data: object) => { fs.mkdirSync(path.dirname(full(name)), { recursive: true }); fs.writeFileSync(full(name), JSON.stringify(data)); };
  const edit = (name: string, change: (json: Json) => void) => { const json = JSON.parse(fs.readFileSync(full(name), "utf8")) as Json; change(json); put(name, json); };
  put("world3d/figurenlook/stufen.json", JSON.parse(fs.readFileSync(path.join(ROOT, "world3d/figurenlook/stufen.json"), "utf8")) as object);
  const again = async () => { const result = await adopt(root, ID, files, "01.01.2027"); write(root, result); return result; };
  await again();
  return { root, full, put, edit, again, errors: async () => (await step.run({ root })).errors };
}

test("FA-E-35: Von Hand geändertes inhalt/ ist ein Fehler mit Lösung, der Import nennt, was er überschreibt", async (t) => {
  const { full, edit, again, errors } = await project(t);
  assert.deepEqual(await errors(), []);
  edit(`${OWN}/inhalt/character.json`, (c) => { c.name = "Fremde"; });
  edit(`${OWN}/inhalt/animations.json`, (a) => { (a.winken as Json).loop = true; });
  const [character, animations, ...more] = await errors();
  assert.match(character, /figure\.import-stale: .*character\.json: name "Fremde" statt "Unbekannte Person"\. .*anpassung\.json\. Danach: npm run figur -- assets-src\/unbekannte-person$/);
  assert.match(animations, /figure\.import-stale: .*animations\.json: winken\.loop true statt false\./);
  assert.deepEqual(more, []);
  assert.deepEqual((await again()).replaced, ['inhalt/character.json: name "Fremde" statt "Unbekannte Person"', "inhalt/animations.json: winken.loop true statt false"]);
  assert.deepEqual(await errors(), []);
  fs.rmSync(full(`${OWN}/inhalt/animations.json`));
  assert.match((await errors()).join("\n"), /figure\.import-stale: .*animations\.json: nichts statt/);
});

test("FA-E-35: character und reach in anpassung.json ohne neuen Import sind ein Fehler", async (t) => {
  const { put, again, errors } = await project(t);
  put(`${OWN}/anpassung.json`, { schemaVersion: 1, reach: "l", character: { textColor: "#ffffff", why: "Probe" } });
  const found = await errors();
  assert.equal(found.length, 2);
  assert.match(found[0], /figure\.import-stale: .*character\.json: textColor "#ffcf6b" statt "#ffffff"/);
  assert.match(found[1], /figure\.import-stale: world3d\/figuren\/unbekannte-person\.json: reach "r" statt "l" aus anpassung\.json\. Nachziehen: npm run figur -- /);
  await again();
  assert.deepEqual(await errors(), []);
});

test("FA-E-35: Eine unlesbare Quelle meldet der Schritt mit Code, statt abzubrechen", async (t) => {
  const { full, errors } = await project(t);
  fs.rmSync(full(`${OWN}/quelle/figur.json`));
  assert.match((await errors()).join("\n"), /figure\.source-missing: .*figur\.json/);
});

test("FA-E-35: Die Figuren im Projekt entsprechen ihrer Quelle", async () => {
  const ids = fs.readdirSync(path.join(ROOT, "assets-src")).filter((id) => fs.existsSync(path.join(ROOT, "assets-src", id, "quelle/steckbrief.json")));
  assert.ok(ids.length >= 6);
  for (const id of ids) {
    const { reach } = JSON.parse(fs.readFileSync(path.join(ROOT, specFile(ROOT, id)), "utf8")) as { reach?: string };
    assert.deepEqual(await staleImport(ROOT, id, reach), [], id);
  }
});

test("FA-E-35: Fehlt quelle/, nennt der Import jede Angabe, die er überschreibt", async (t) => {
  const { full, edit, again } = await project(t);
  edit(SPEC, (f) => { (f.look as Json).yaw = 40; });
  fs.rmSync(full(`${OWN}/quelle`), { recursive: true });
  const { state, kept, replaced } = await again();
  assert.deepEqual([state, kept, replaced], ["neu", [], ["look"]]);
});

test("FA-E-35: Ein Feld, das die neue Lieferung streicht, entfällt. Von Hand geändert bleibt es und wird genannt", () => {
  const base = JSON.parse(fs.readFileSync(path.join(ROOT, SPEC), "utf8")) as Json, before = { ...base, clips: { huepfen: 1 } };
  const struck = mergeFigure(base, before, before), own = mergeFigure(base, { ...before, clips: { huepfen: 2 } }, before);
  assert.deepEqual([struck.figure.clips, struck.kept, struck.replaced], [undefined, [], ["clips (entfällt)"]]);
  assert.deepEqual([own.figure.clips, own.kept, own.replaced], [{ huepfen: 2 }, ["clips"], []]);
});
