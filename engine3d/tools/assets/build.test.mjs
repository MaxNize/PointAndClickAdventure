// Eine veraltete GLB darf nie als frisch gelten: Was ein Asset benutzt, steht im Fingerabdruck, im Schlüssel der CI und im Vorrat.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { ROOT } from "../lib/alias.mjs";
import { nameOf, openSources, readersIn } from "../lib/sources.mjs";
import { createStore } from "../lib/store.mjs";
import { assetIds, buildAssets, hashOf, isFresh, sourcesOf } from "./build.mjs";

const sources = openSources(), all = new Map(assetIds().map((id) => [id, sourcesOf(id, sources).files])), namesOf = (id) => [...all.get(id).keys()].map(nameOf);

test("FA-E-32: ein Asset hängt an dem, was es einbindet, auch aus fremden Ordnern, und nicht an unbenutzten Teilen des Kits", () => {
  const clock = namesOf("uhr"), needs = ["tools/assets/one.mjs", "assets-src/kit/export.ts", "assets-src/kit/gears.ts", "assets-src/kit/tetra.ts", "assets-src/siegelpresse/parts.ts", "src/materials/names.ts", "src/world/ik.ts"];
  for (const name of needs) assert.ok(clock.includes(name), name);
  for (const name of ["assets-src/kit/import/gait.ts", "assets-src/kit/stores.ts", "assets-src/uhr/uhr.test.ts", "assets-src/kit/kit.test.ts"]) assert.ok(!clock.includes(name), name);
  assert.ok(namesOf("vita").includes("assets-src/vita/quelle/vita-v4.glb") && namesOf("vita").includes("assets-src/kit/import/occlusion.ts"));
  assert.ok(namesOf("domus-lignum-hausmeister").includes("assets-src/domus-lignum-hausmeister/anpassung.json"));
});

test("FA-DEV-29: die feine Fassung einer Figur hängt an jeder Datei der normalen, die normale nicht an der feinen", () => {
  const fine = namesOf("vita-fein"), normal = namesOf("vita");
  assert.deepEqual(normal.filter((name) => !fine.includes(name)), []);
  assert.deepEqual(fine.filter((name) => !normal.includes(name)), ["assets-src/vita-fein/index.ts"]);
  assert.ok(namesOf("regina-aurum-zimmerpartnerin-fein").includes("assets-src/regina-aurum-zimmerpartnerin/quelle/HERKUNFT.md"), "auch was index.ts nur liest");
});

/** Code, der beim Bauen selbst Dateien liest oder nachlädt, und woher der Fingerabdruck sie kennt. */
const READERS = {
  "assets-src/kit/index.ts": "Erweiterungen, ihre Dateinamen stehen als Text im Code", "assets-src/kit/import/delivery.ts": "quelle/ und anpassung.json im Ordner des Assets",
  "assets-src/druckerei-leute/figur.ts": "die Vorlage und ihre Summe, als Text im Code",
  "assets-src/mitschueler/klasse.ts": "Begleitdatei der unbekannten Person, als Text im Code",
  "assets-src/vita/model.ts": "hidden.json, als Text im Code", "assets-src/vita/source.ts": "die Vorlage, als Text im Code",
  "assets-src/halle-statue/figur.ts": "die Vorlage und ihre Summe, als Text im Code",
  "assets-src/halle-sockel/figur.ts": "die Vorlage und ihre Summe, als Text im Code",
  "tools/assets/one.mjs": "das Asset selbst", "tools/lib/alias.mjs": "Ordner der Pakete, sie zählen mit ihrer Fassung", "tools/lib/games.mjs": "Ordner der Spiele, kein Asset liest daraus", "tools/lib/watchReads.mjs": "sieht nur zu",
};

test("FA-E-32: jede Stelle, die beim Bauen Dateien liest, ist bekannt. Eine neue gehört in READERS, mit der Begründung, woher der Fingerabdruck die Datei kennt", () => {
  // Nur, was ein Asset wirklich einbindet. Werkzeuge in seinem Ordner, die von Hand laufen, dürfen lesen, was sie wollen.
  const used = sources.collect([...["tools/assets/one.mjs", "tools/lib/alias.mjs"], ...[...all.keys()].map((id) => `assets-src/${id}/index.ts`)].map((name) => path.join(ROOT, name))).files;
  assert.deepEqual(readersIn(used).sort(), Object.keys(READERS).sort());
});

test("FA-E-32: der Schlüssel des Zwischenspeichers in der CI umfasst jede Quelle jedes Assets", () => {
  const yml = fs.readFileSync(path.join(ROOT, "../.github/workflows/ci.yml"), "utf8"), patterns = /key: glb-.*hashFiles\((.+)\)/.exec(yml)[1].split(", ").map((p) => p.slice(1, -1));
  const names = new Set([...all.keys()].flatMap(namesOf)), covered = (name) => patterns.some((p) => path.posix.matchesGlob(path.posix.join("engine3d", name), p));
  assert.deepEqual([...names].filter((name) => !covered(name)), []);
  assert.ok(patterns.includes("package-lock.json"));
});

test("FA-E-32: gebaut, unverändert, aus dem Vorrat: dieselben Bytes. Mit anderem Fingerabdruck gilt nichts davon", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bau-")), out = path.join(dir, "out"), store = createStore(path.join(dir, "vorrat")), report = path.join(out, "siegel.report.json");
  const build = async () => { const [{ error, built, stored = false }] = await buildAssets(["siegel"], { out, store }); assert.equal(error, undefined); return { built, stored, bytes: fs.readFileSync(path.join(out, "siegel.glb")) }; };
  try {
    const first = await build();
    assert.deepEqual(await build(), { ...first, built: false });
    fs.rmSync(out, { recursive: true });
    assert.deepEqual(await build(), { ...first, built: false, stored: true });
    assert.equal(JSON.parse(fs.readFileSync(report, "utf8")).hash, hashOf("siegel"));
    // Eine GLB aus anderen Quellen: Der Bericht trägt deren Fingerabdruck, im Vorrat liegt sie unter deren Schlüssel.
    fs.writeFileSync(report, fs.readFileSync(report, "utf8").replace(hashOf("siegel"), "0123456789abcdef"));
    assert.equal(isFresh("siegel", { out }), false);
    fs.writeFileSync(report, JSON.stringify({ hash: hashOf("siegel"), v8: "0.0" }));
    assert.deepEqual([{}, { CI: "true" }].map((env) => isFresh("siegel", { out, env })), [false, true], "nach einem Wechsel von Node baut der eigene Rechner neu");
    fs.rmSync(report);
    assert.equal(isFresh("siegel", { out }), false);
    fs.rmSync(path.join(dir, "vorrat"), { recursive: true });
    assert.deepEqual(await build(), first);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
