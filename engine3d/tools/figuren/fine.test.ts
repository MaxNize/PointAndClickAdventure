// Eine Lieferung mit feiner Fassung: übernehmen, noch einmal, ohne sie, und was dabei nie still geschehen darf.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test, type TestContext } from "node:test";
import { deliveryFiles, fineFile, knownFiles, sha256, sumsOf, type Files } from "../../assets-src/kit/import/delivery.ts";
import { messageFor } from "../../src/figurenraum/lieferungTexte.ts";
import { finer } from "../check/testFine.ts";
import { ROOT } from "../lib/alias.mjs";
import { adopt, write } from "./adopt.ts";
import { countsOf, fineHint, hintsOf } from "./hints.ts";
import { openInbox } from "./inbox.ts";
import { apartOf, buildVersions, verdictOf } from "./report.ts";
import { readSource, staleImport } from "./stale.ts";

const ID = "unbekannte-person", FINE = `${ID}-fein`, OLD = "01.01.2027", NEXT = "02.01.2027";
const normal = readSource(ID, path.join(ROOT, "assets-src", ID, "quelle")), GLB = normal[`${ID}.glb`]!, both: Files = { ...normal, [fineFile(ID)]: finer(GLB) };

/** Leeres Projekt auf Zeit */
function project(t: TestContext) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "fein-")), full = (name: string) => path.join(root, name), has = (name: string) => fs.existsSync(full(name));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const put = (name: string, data: string) => { fs.mkdirSync(path.dirname(full(name)), { recursive: true }); fs.writeFileSync(full(name), data); };
  const all = () => fs.readdirSync(root, { recursive: true }).map(String).filter((f) => fs.statSync(full(f)).isFile()).map((f) => [f.replaceAll("\\", "/"), sha256(fs.readFileSync(full(f)))]).sort();
  const origin = () => fs.readFileSync(full(`assets-src/${ID}/quelle/HERKUNFT.md`), "utf8");
  return { root, full, has, put, all, origin, take: async (files: Files, ...[day = OLD, options]: [string?, { withoutFine: boolean }?]) => { const result = await adopt(root, ID, files, day, options); write(root, result); return result; } };
}

test("FA-DEV-29: Die feine Fassung kommt mit Ordner, Datei und Summe ins Projekt, der zweite Lauf schreibt nichts", async (t) => {
  const { root, full, take, origin } = project(t), box = full(`eingang/${ID}`);
  for (const [name, data] of Object.entries(both)) { fs.mkdirSync(box, { recursive: true }); fs.writeFileSync(path.join(box, name), data); }
  const files = openInbox(full("eingang")).get(ID)!(), first = await take(files);
  assert.deepEqual([first.state, first.writes.size, first.removes, first.fine?.detail], ["neu", 11, [], "fein"]);
  assert.equal(fs.readFileSync(full(`assets-src/${FINE}/index.ts`), "utf8"), `import { importedFigure } from "../kit/import/figure.ts";\n\nexport default await importedFigure("${ID}", { fine: true });\n`);
  assert.deepEqual([...sumsOf(origin())], knownFiles(ID).map((n) => [n, sha256(both[n]!)]));
  const second = await adopt(root, ID, files, NEXT);
  assert.deepEqual([second.state, [...second.writes.keys()], second.fineLost], ["gleich", [], false]);
  // Aus dem Projekt heraus noch einmal: Die feine Datei gehört dazu
  assert.equal((await adopt(root, ID, openInbox(full(`assets-src/${ID}`)).get(ID)!(), NEXT)).state, "gleich");
});

test("FA-DEV-29: Kommt nur die feine Fassung dazu oder ändert sie sich, sagt der Lauf genau das, und Text in HERKUNFT.md bleibt", async (t) => {
  const { full, take, origin } = project(t), note = "\nNotiz am Ende.\n";
  await take(normal);
  fs.appendFileSync(full(`assets-src/${ID}/quelle/HERKUNFT.md`), note);
  const more = await take(both, NEXT);
  assert.deepEqual([more.state, more.changes], ["geändert", ["feine Fassung neu"]]);
  assert.deepEqual([...sumsOf(origin())], knownFiles(ID).map((n) => [n, sha256(both[n]!)]));
  assert.ok(origin().endsWith(note) && origin().includes(NEXT));
  const other = { ...both, [fineFile(ID)]: finer(GLB, { every: 3 }) }, changed = await take(other, NEXT);
  assert.deepEqual([changed.changes, [...sumsOf(origin())].at(-1)], [["feine Fassung geändert"], [fineFile(ID), sha256(other[fineFile(ID)]!)]]);
});

test("FA-DEV-29: Fehlt die feine Fassung beim zweiten Mal, hält der Import an und ändert nichts. Erst --ohne-fein entfernt sie, und nur bei dieser Figur", async (t) => {
  const { root, has, put, all, origin, take } = project(t), traces = [`assets-out/${FINE}.glb`, `assets-out/${FINE}.report.json`, `assets-src/${FINE}/index.ts`, `assets-src/${FINE}`, `assets-src/${ID}/quelle/${fineFile(ID)}`];
  await take(both);
  for (const name of [`${FINE}.glb`, `${FINE}.report.json`, `${ID}.glb`, "andere-fein.glb"]) put(`assets-out/${name}`, name);
  put("assets-src/andere-fein/index.ts", "andere");
  const before = all(), lost = await adopt(root, ID, normal, NEXT);
  assert.deepEqual([lost.fineLost, lost.removes], [true, []]);
  assert.throws(() => write(root, lost), /^Error: figure\.source-missing: In dieser Lieferung fehlt die feine Fassung unbekannte-person-fein\.glb\. .*--ohne-fein/);
  assert.deepEqual(all(), before);
  const gone = await take(normal, NEXT, { withoutFine: true });
  assert.deepEqual([gone.state, gone.changes, gone.removes], ["geändert", ["feine Fassung entfällt"], traces]);
  assert.deepEqual([traces.filter(has), has("assets-src/andere-fein/index.ts"), has("assets-out/andere-fein.glb"), has(`assets-out/${ID}.glb`)], [[], true, true, true]);
  assert.deepEqual([...sumsOf(origin())], deliveryFiles(ID).map((n) => [n, sha256(normal[n]!)]));
  assert.deepEqual(await staleImport(root, ID, "r"), []);
  const after = await adopt(root, ID, normal, NEXT);
  assert.deepEqual([after.state, after.writes.size, after.fineLost], ["gleich", 0, false]);
});

test("FA-DEV-29: Eine selbst gebaute feine Fassung überschreibt und löscht der Import nicht, auch nicht mit --ohne-fein", async (t) => {
  const { root, put, take } = project(t);
  await take(both);
  // Neben der erzeugten Zeile hat jemand gearbeitet
  put(`assets-src/${FINE}/locken.ts`, "export {};\n");
  await assert.rejects(adopt(root, ID, normal, NEXT, { withoutFine: true }), /figure\.own-asset: assets-src\/unbekannte-person-fein /);
  await assert.rejects(adopt(root, ID, both, NEXT), /figure\.own-asset: assets-src\/unbekannte-person-fein /);
  // Vita und Regina im echten Projekt
  for (const id of ["vita", "regina-aurum-zimmerpartnerin"]) await assert.rejects(adopt(ROOT, id, normal, NEXT, { withoutFine: true }), /figure\.own-asset/);
});

test("FA-DEV-29: Mit eigenen Clips und Teilen bekommt die feine Fassung dieselben, und fehlt ihr die Zeile, merkt es der Prüfschritt", async (t) => {
  const { root, put, take } = project(t), index = `assets-src/${FINE}/index.ts`;
  await take(both);
  assert.deepEqual(await staleImport(root, ID, "r"), []);
  put(`assets-src/${ID}/mehr.ts`, "export const mehr = (source) => ({ source });\n");
  put(`assets-src/${ID}/index.ts`, `import { importedFigure } from "../kit/import/figure.ts";\nimport { mehr } from "./mehr.ts";\n\nexport default await importedFigure("${ID}", { extend: mehr });\n`);
  assert.match((await staleImport(root, ID, "r")).join("\n"), /^figure\.import-stale: assets-src\/unbekannte-person-fein\/index\.ts .*Nachziehen: npm run figur -- assets-src\/unbekannte-person$/);
  const again = await take(both, NEXT);
  assert.deepEqual([again.state, [...again.writes.keys()], again.writes.get(index)], ["gleich", [index], `import { importedFigure } from "../kit/import/figure.ts";\nimport { mehr } from "../${ID}/mehr.ts";\n\nexport default await importedFigure("${ID}", { extend: mehr, fine: true });\n`]);
  assert.deepEqual([await staleImport(root, ID, "r"), (await adopt(root, ID, both, NEXT)).writes.size], [[], 0]);
});

test("FA-DEV-29: Ist die feine Fassung ein wenig breiter, richtet sich maxWidth nach ihr", async (t) => {
  const { root } = project(t), width = async (files: Files) => (await adopt(root, ID, files, OLD)).spec.maxWidth as number;
  const [alone, same, wider] = [await width(normal), await width(both), await width({ ...normal, [fineFile(ID)]: finer(GLB, { wide: 1.03 }) })];
  assert.equal(same, alone);
  assert.ok(wider > alone && wider < alone + 0.04, `${wider} statt ${alone}`);
});

test("FA-DEV-29: Ohne feine Fassung: 0 Fehler, 0 Warnungen, genau 1 Hinweis, Ampel unverändert", async (t) => {
  const { full } = project(t), id = "cura-lana-adoptivmutter", adopted = await adopt(ROOT, id, readSource(id, path.join(ROOT, "assets-src", id, "quelle")), OLD), hint = fineHint(adopted), { light, errors, warnings } = await verdictOf(full("pruefung"), adopted);
  assert.deepEqual([light, errors, warnings, hintsOf(adopted.plan)], ["grün", [], [], []]);
  assert.deepEqual(hint, ["figure.fine-missing: keine feine Fassung, die normale gilt in beiden Einstellungen. Freiwillig: cura-lana-adoptivmutter-fein.glb, höchstens 250.000 Dreiecke"]);
  assert.match(messageFor(hint[0]!).text, /^Nur zur Info, an deiner Lieferung ist nichts falsch: /);
  assert.deepEqual(fineHint({ ...adopted, fineOwn: true }), []);
});

test("FA-DEV-29: Dreiecke je Fassung gegen die Grenze der Rolle, und der Vergleich am gebauten Paar", async (t) => {
  const { root } = project(t), adopted = await adopt(root, ID, both, OLD), [own, fine] = countsOf(adopted);
  assert.deepEqual([own, fine!.most, fine!.role, fine!.over], [{ detail: "normal", count: 53124, most: 75000, role: "neben" }, 150000, "neben", undefined]);
  assert.match(countsOf({ ...adopted, plan: { ...adopted.fine!, detail: "normal" } })[0]!.over!, /^figure\.triangles: [\d.]+ Dreiecke, als Nebenfigur/);
  assert.equal(countsOf({ ...adopted, spec: { ...adopted.spec, role: "wichtig" } })[1]!.most, 250000);
  assert.deepEqual(await apartOf(await buildVersions(adopted)), []);
  // Vertauschte Dateien
  const turned = await adopt(root, ID, { ...normal, [`${ID}.glb`]: both[fineFile(ID)]!, [fineFile(ID)]: GLB }, OLD);
  assert.match((await apartOf(await buildVersions(turned))).join("\n"), /^figure\.fine-mismatch: feine Fassung: 53\.124 Dreiecke, .*vertauscht\?$/);
});

test("FA-DEV-29: npm run figur: Eine unpassende feine Fassung nennt in Alltagssprache, was fehlt, und --ohne-fein gilt nur für eine Figur", (t) => {
  const { full } = project(t), box = full("eingang");
  const run = (...args: string[]) => { const { status, stdout, stderr } = spawnSync(process.execPath, ["--import", "./tools/lib/alias.mjs", "tools/figuren/run.ts", box, "--nur-pruefen", ...args], { cwd: ROOT, encoding: "utf8" }); return { status, text: stdout + stderr }; };
  const lay = (id: string, files: Files) => { fs.mkdirSync(path.join(box, id), { recursive: true }); for (const [name, data] of Object.entries(files)) fs.writeFileSync(path.join(box, id, name), data); };
  lay(ID, { ...normal, [fineFile(ID)]: finer(GLB, { change: (json) => { json.nodes.find((n) => n.name === "jaw")!.name = "kiefer"; } }) });
  const bad = run();
  assert.equal(bad.status, 1, bad.text);
  assert.match(bad.text, /FEHLER +unbekannte-person: figure\.fine-mismatch: Die feine Fassung passt nicht zur normalen\. Beide brauchen dasselbe Skelett, .* Genauer: feine Fassung: Gelenk jaw fehlt; Gelenk kiefer gibt es nur hier/);
  lay("zweite", normal);
  const two = run("--alle", "--ohne-fein");
  assert.equal(two.status, 2, two.text);
  assert.match(two.text, /--ohne-fein .*nur für eine einzelne Figur/);
  assert.equal(fs.existsSync(path.join(ROOT, "assets-src", FINE)), false);
});
