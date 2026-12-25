// Prüfungen der 3D-Engine unter engine3d/ für den Gate-Lauf (EP-01): node tools/ci/engine3d.mjs <teil> [n/m]
//   code     Typen und Regeln, ohne gebaute Assets
//   assets   baut die GLB-Dateien (sie liegen nie in Git). Mit n/m nur einen Anteil
//   pruefen  alle übrigen Prüfschritte, auch neue: Was hier keinem Teil zugeordnet ist, läuft hier
//   tests    alle Testdateien der 3D-Engine. Mit n/m nur einen Anteil
//   figuren  Figuren nach Vertrag. Mit n/m nur einen Anteil
// Solange engine3d/ fehlt, meldet jeder Teil sichtbar, dass es nichts zu prüfen gibt.
// Schritte mit `browser: true` brauchen eine Grafikkarte und laufen von Hand, nicht hier (docs/architektur/ci.md).
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { finding, format, repoRoot, trackedFiles } from "../check/docs/lib.mjs";
import { anteilVon } from "./teile.mjs";

const TEIL_DES_SCHRITTS = { tsc: "code", eslint: "code", test: "tests", figuren: "figuren" };

/** Welcher Teil führt einen Prüfschritt aus? Unbekannte Schritte gehen nie verloren, sie laufen in `pruefen`. */
export const teilDesSchritts = (name) => TEIL_DES_SCHRITTS[name] ?? "pruefen";

const posix = (f) => f.replaceAll("\\", "/");
const rot = (rule, message, file = "engine3d") => { console.error(format(finding(rule, file, 0, message))); return 1; };
const node = (cwd, args) => spawnSync(process.execPath, args, { cwd, stdio: "inherit" }).status ?? 1;
const lade = (dir, file) => import(pathToFileURL(path.join(dir, file)).href);
const hatAssets = (dir) => fs.existsSync(path.join(dir, "assets-src"));

/** Entfernt in der CI, was der Zwischenspeicher aus einem fremden Anteil oder von gelöschten Assets mitbringt. */
function raeumeAuf(out, ids) {
  if (!fs.existsSync(out)) return;
  for (const f of fs.readdirSync(out)) {
    const id = /^(.+?)\.(glb|report\.json)$/.exec(f)?.[1];
    if (id && !ids.includes(id)) fs.rmSync(path.join(out, f));
  }
}

async function baue(dir, anteil, env) {
  if (!hatAssets(dir)) { console.log("3D-Engine: noch keine Assets, nichts zu bauen."); return 0; }
  const { assetIds, OUT } = await lade(dir, "tools/assets/build.mjs");
  const alle = assetIds(), ids = anteilVon(alle, anteil);
  if (!alle.length) return rot("ci.assets3d_missing", "assets-src enthält kein Asset");
  if (env.CI) raeumeAuf(OUT, ids);
  console.log(`3D-Engine: ${ids.length} von ${alle.length} Assets in diesem Anteil.`);
  return ids.length ? node(dir, ["tools/assets/build.mjs", ...ids]) : 0;
}

/** Fehlt eine GLB oder ist sie veraltet, wären manche Prüfungen still grün. Deshalb ist das ein Fehler. */
async function ohneGlb(dir) {
  if (!hatAssets(dir)) return 0;
  const { assetIds, isFresh } = await lade(dir, "tools/assets/build.mjs");
  const fehlt = assetIds().filter((id) => !isFresh(id));
  return fehlt.length ? rot("ci.engine3d_glb_missing", `nicht gebaut oder veraltet: ${fehlt.join(", ")}. Zuerst: node tools/ci/engine3d.mjs assets`) : 0;
}

async function teste(root, dir, anteil) {
  const { testFiles } = await lade(dir, "tools/check/steps/test.mjs");
  const files = testFiles(dir).map(posix).sort();
  const vergessen = trackedFiles(root).filter((f) => /^engine3d\/.+\.test\.(mjs|ts)$/.test(f)).map((f) => f.slice("engine3d/".length)).filter((f) => !files.includes(f));
  if (vergessen.length) return rot("ci.engine3d_test_missing", `Test liegt außerhalb der Testordner und liefe nie: ${vergessen.join(", ")}`);
  if (!files.length) return rot("ci.engine3d_test_missing", "keine Testdatei gefunden");
  const mine = anteilVon(files, anteil);
  console.log(`3D-Engine: ${mine.length} von ${files.length} Testdateien in diesem Anteil.`);
  return mine.length ? node(dir, ["--import", "./tools/lib/alias.mjs", "--test", "--test-reporter=dot", ...mine]) : 0;
}

/** `pick` gibt einem Schritt, der viele Dinge einzeln prüft, nur seinen Anteil davon. Wer es nicht kennt, prüft alles. */
async function pruefe(dir, teil, env, anteil) {
  const { loadSteps, selectSteps, runSteps } = await lade(dir, "tools/check/run.mjs");
  const mine = selectSteps(await loadSteps(path.join(dir, "tools/check/steps")), ["--ohne-browser"]).filter((s) => teilDesSchritts(s.name) === teil);
  if (!mine.length) { console.log(`3D-Engine: noch kein Prüfschritt für „${teil}“.`); return 0; }
  return (await runSteps(mine, { root: dir, strict: env.CHECK_STRICT === "1", pick: (list) => anteilVon(list, anteil) })) ? 1 : 0;
}

const TEILE = {
  code: ({ dir, env }) => pruefe(dir, "code", env),
  assets: ({ dir, anteil, env }) => baue(dir, anteil, env),
  pruefen: async ({ dir, env }) => (await ohneGlb(dir)) || pruefe(dir, "pruefen", env),
  tests: async ({ root, dir, anteil }) => (await ohneGlb(dir)) || teste(root, dir, anteil),
  figuren: async ({ dir, anteil, env }) => (await ohneGlb(dir)) || pruefe(dir, "figuren", env, anteil),
};

export async function laufe(root, teil, anteil, env = process.env) {
  const lauf = TEILE[teil];
  if (!lauf) return rot("ci.engine3d_part_unknown", `Teil „${teil}“ gibt es nicht. Es gibt: ${Object.keys(TEILE).join(", ")}`);
  const dir = path.join(root, "engine3d");
  if (!fs.existsSync(dir)) { console.log(`3D-Engine: engine3d/ gibt es noch nicht, für „${teil}“ ist nichts zu prüfen.`); return 0; }
  await lade(dir, "tools/lib/alias.mjs"); // vor allem anderen: Pfadkürzel und Potenzrechnung der 3D-Engine
  return lauf({ root, dir, anteil, env });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = await laufe(repoRoot(), process.argv[2], process.argv[3]);
}
