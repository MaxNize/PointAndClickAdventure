// Auslieferung ohne Entwicklungsseiten (FA-DEV-17, FA-DEV-06): Der Produktions-Build enthält weder den Testraum noch die
// Figuren-Vorschau. Baut mit Vite in einen eigenen Temp-Ordner (nicht dist/, das gehört dem Test des Projektgerüsts)
// und sucht Kennzeichen der Seiten in allen erzeugten Dateien. Positivkontrolle: Jedes Kennzeichen steht in der
// Quelle, und ein Kennzeichen des Spiels steht im Build, die Suche greift also.
import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
/** Kennzeichen der Entwicklungsseiten und die Quelldatei, in der es steht. */
const DEV_ONLY = [
  ["dev-testraum", "src/engine/dev/testraum/Testraum.tsx"],
  ["_buehne", "src/engine/dev/testraum/buehne/studio.ts"],
  ["figuren-vorschau", "src/engine/dev/figuren-vorschau/FigurenVorschau.tsx"],
  [".tr-stage", "src/engine/dev/testraum/testraum.css"],
];
/** Steht im Einstieg main.tsx und muss deshalb im Build stehen. */
const SHIPPED = "render.root_missing";

function build() {
  const outDir = fs.mkdtempSync(path.join(os.tmpdir(), "fa-dev-17-build-"));
  const vite = path.join(ROOT, "node_modules", "vite", "bin", "vite.js");
  const env = { ...process.env, NO_COLOR: "1", CONTENT_DIR: "e2e/fixtures/content" };
  const r = spawnSync(process.execPath, [vite, "build", "--outDir", outDir, "--emptyOutDir", "--logLevel", "warn"], { cwd: ROOT, env, encoding: "utf8" });
  assert.equal(r.status, 0, `${r.stdout}\n${r.stderr}`);
  return outDir;
}

const filesIn = (dir) => fs.readdirSync(dir, { recursive: true }).map((f) => path.join(dir, f)).filter((f) => fs.statSync(f).isFile());

test("FA-DEV-17: Produktions-Build enthält keinen Testraum und keine Figuren-Vorschau", { timeout: 180_000 }, () => {
  for (const [marker, source] of DEV_ONLY) assert.ok(fs.readFileSync(path.join(ROOT, source), "utf8").includes(marker), `${marker} fehlt in ${source}`);
  const outDir = build();
  try {
    const files = filesIn(outDir).filter((f) => /\.(js|css|html)$/.test(f));
    const texts = files.map((f) => [path.relative(outDir, f), fs.readFileSync(f, "utf8")]);
    assert.ok(texts.some(([, t]) => t.includes(SHIPPED)), `Positivkontrolle: ${SHIPPED} fehlt im Build`);
    for (const [marker] of DEV_ONLY) {
      const hits = texts.filter(([, t]) => t.includes(marker)).map(([f]) => f);
      assert.deepEqual(hits, [], `${marker} im Produktions-Build`);
    }
  } finally {
    fs.rmSync(outDir, { recursive: true, force: true });
  }
});
