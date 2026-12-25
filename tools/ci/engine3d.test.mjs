// EP-01: Prüfungen der 3D-Engine im Gate-Lauf (engine3d.mjs), an einer kleinen Nachbildung von engine3d/ im Temp-Ordner.
import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { teilDesSchritts } from "./engine3d.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));

// Nachbildung mit derselben Schnittstelle wie engine3d/: loadSteps, selectSteps, runSteps, assetIds, isFresh, testFiles.
const RUN = `import fs from "node:fs"; import path from "node:path"; import { pathToFileURL } from "node:url";
export const loadSteps = async (dir) => Promise.all(fs.readdirSync(dir).map(async (f) => (await import(pathToFileURL(path.join(dir, f)).href)).default));
export const selectSteps = (steps, args) => (args.includes("--ohne-browser") ? steps.filter((s) => !s.browser) : steps);
export async function runSteps(steps, ctx) { let rot = 0; for (const s of steps) { console.log("lief " + s.name); if ((await s.run(ctx)).errors.length) rot++; } return rot; }`;
const BUILD = `import fs from "node:fs"; import path from "node:path"; import { pathToFileURL } from "node:url";
const ROOT = path.resolve(import.meta.dirname, "../.."); export const OUT = path.join(ROOT, "assets-out");
export const assetIds = () => fs.readdirSync(path.join(ROOT, "assets-src")); export const isFresh = (id) => fs.existsSync(path.join(OUT, id + ".glb"));
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) { fs.mkdirSync(OUT, { recursive: true }); for (const id of process.argv.slice(2)) fs.writeFileSync(path.join(OUT, id + ".glb"), ""); }`;
const TEST = `import fs from "node:fs"; import path from "node:path";
export const testFiles = (root) => fs.readdirSync(path.join(root, "src")).map((f) => path.join("src", f)).filter((f) => /\\.test\\.(mjs|ts)$/.test(f));
export default { name: "test", run: () => ({ errors: [] }) };`;
const schritt = (name, extra = "") => `export default { name: "${name}", ${extra} run: () => ({ errors: [] }) };`;
const gruen = `import test from "node:test"; test("a", () => {});`;

const BASIS = {
  "tools/lib/alias.mjs": "", "tools/check/run.mjs": RUN, "tools/assets/build.mjs": BUILD, "tools/check/steps/test.mjs": TEST,
  "tools/check/steps/tsc.mjs": schritt("tsc"), "tools/check/steps/figuren.mjs": schritt("figuren"),
  "tools/check/steps/neu.mjs": schritt("neu"), "tools/check/steps/bild.mjs": schritt("bild", "browser: true,"),
  "src/a.test.ts": gruen, "src/b.test.mjs": gruen,
  "assets-src/uhr/index.ts": "", "assets-src/fass/index.ts": "", "assets-src/pult/index.ts": "",
};

/** Repo mit einer Kopie der Gate-Skripte, denn engine3d.mjs prüft das Repo, in dem es liegt. */
function repo(files) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "engine3d-"));
  const write = (f, text) => { fs.mkdirSync(path.dirname(path.join(root, f)), { recursive: true }); fs.writeFileSync(path.join(root, f), text); };
  for (const f of ["ci/engine3d.mjs", "ci/teile.mjs", "check/docs/lib.mjs"]) write(`tools/${f}`, fs.readFileSync(path.join(HERE, "..", f), "utf8"));
  for (const [f, text] of Object.entries(files)) write(`engine3d/${f}`, text);
  spawnSync("git", ["init", "-q"], { cwd: root });
  spawnSync("git", ["add", "."], { cwd: root });
  const env = { ...process.env, CI: "true" };
  delete env.NODE_TEST_CONTEXT; // sonst hielte sich der innere Testlauf für einen Teil dieses Laufs
  const lauf = (...args) => { const r = spawnSync(process.execPath, ["tools/ci/engine3d.mjs", ...args], { cwd: root, encoding: "utf8", env }); return { code: r.status, out: r.stdout + r.stderr }; };
  return { root, write, lauf, glb: () => fs.readdirSync(path.join(root, "engine3d/assets-out")).sort() };
}

test("EP-01: ohne engine3d/ meldet jeder Teil sichtbar, dass nichts zu prüfen ist", () => {
  const { lauf } = repo({});
  for (const teil of ["code", "assets", "pruefen", "tests", "figuren"]) {
    const r = lauf(teil);
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /engine3d\/ gibt es noch nicht/);
  }
  assert.equal(lauf("quatsch").code, 1);
});

test("EP-01: jeder Prüfschritt ohne Browser läuft in genau einem Teil, ein neuer in „pruefen“", () => {
  const { lauf } = repo(BASIS);
  assert.equal(lauf("assets").code, 0);
  const lief = (teil) => [...lauf(teil).out.matchAll(/^lief (.+)$/gm)].map((m) => m[1]);
  assert.deepEqual(lief("code"), ["tsc"]);
  assert.deepEqual(lief("figuren"), ["figuren"]);
  assert.deepEqual(lief("pruefen"), ["neu"]);
  assert.equal(teilDesSchritts("test"), "tests");
});

test("EP-01: roter Prüfschritt, roter Test und Asset, das nicht baut, ergeben Exit-Code 1", () => {
  const { lauf } = repo({ ...BASIS, "tools/check/steps/neu.mjs": schritt("neu").replace("errors: []", 'errors: ["x"]'), "src/b.test.mjs": gruen.replace("{}", "{ throw new Error() }") });
  lauf("assets");
  assert.equal(lauf("pruefen").code, 1);
  assert.equal(lauf("tests").code, 1);
  assert.equal(repo({ ...BASIS, "tools/assets/build.mjs": BUILD.replace("fs.mkdirSync(OUT", "process.exit(1); fs.mkdirSync(OUT") }).lauf("assets").code, 1);
});

test("EP-01: Anteile bauen zusammen jedes Asset, fremde Reste aus dem Zwischenspeicher verschwinden", () => {
  const { lauf, glb, write } = repo(BASIS), gebaut = [];
  for (const anteil of ["1/2", "2/2"]) {
    write("engine3d/assets-out/geloescht.glb", "");
    assert.equal(lauf("assets", anteil).code, 0);
    gebaut.push(...glb());
  }
  assert.deepEqual(gebaut.sort(), ["fass.glb", "pult.glb", "uhr.glb"]);
});

test("EP-01: Anteile prüfen zusammen jede Figur genau einmal, ohne Anteil prüft ein Lauf alle", () => {
  const figuren = ['a', 'b', 'c', 'd', 'e', 'f'], step = `export default { name: "figuren", run: ({ pick }) => { for (const id of pick(${JSON.stringify(figuren)})) console.log("figur " + id); return { errors: [] }; } };`;
  const { lauf } = repo({ ...BASIS, "tools/check/steps/figuren.mjs": step });
  lauf("assets");
  const lief = (...anteil) => [...lauf("figuren", ...anteil).out.matchAll(/^figur (.+)$/gm)].map((m) => m[1]);
  const teile = ["1/3", "2/3", "3/3"].map((a) => lief(a));
  assert.ok(teile.every((t) => t.length < figuren.length));
  assert.deepEqual(teile.flat().sort(), figuren);
  assert.deepEqual(lief(), figuren);
});

test("EP-01: fehlende GLB sind ein Fehler, kein stilles Grün", () => {
  const { lauf, root } = repo(BASIS);
  for (const teil of ["pruefen", "tests", "figuren"]) assert.match(lauf(teil).out, /ci\.engine3d_glb_missing/);
  lauf("assets");
  assert.equal(lauf("figuren").code, 0);
  fs.rmSync(path.join(root, "engine3d/assets-out/uhr.glb"));
  assert.match(lauf("figuren").out, /ci\.engine3d_glb_missing .*uhr/);
});

test("EP-01: Anteile führen zusammen jeden Test aus, ein Test außerhalb der Testordner ist ein Fehler", () => {
  const { lauf } = repo(BASIS);
  lauf("assets");
  const zahl = ["1/2", "2/2"].map((a) => Number(/(\d+) von 2 Testdateien/.exec(lauf("tests", a).out)[1]));
  assert.equal(zahl[0] + zahl[1], 2);
  const vergessen = repo({ ...BASIS, "docs/c.test.ts": gruen });
  vergessen.lauf("assets");
  assert.match(vergessen.lauf("tests").out, /ci\.engine3d_test_missing .*docs\/c\.test\.ts/);
});
