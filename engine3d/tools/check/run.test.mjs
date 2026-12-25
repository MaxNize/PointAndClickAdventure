import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { loadSteps, runSteps, selectSteps } from "./run.mjs";

const quiet = () => {};
const step = (run) => ({ name: "x", run });

test("FA-E-31: ein Schritt ohne Fehler ist grün, Warnungen bleiben erlaubt", async () => {
  assert.equal(await runSteps([step(() => ({ errors: [], warnings: ["fehlt noch"] }))], { strict: false }, quiet), 0);
});

test("FA-E-31: Fehler, Absturz und fehlende Fehlerliste sind rot", async () => {
  const bad = [step(() => ({ errors: ["kaputt"] })), step(() => { throw new Error("Absturz"); }), step(() => undefined)];
  assert.equal(await runSteps(bad, { strict: false }, quiet), 3);
});

test("FA-E-31: CHECK_STRICT macht Warnungen zu Fehlern", async () => {
  assert.equal(await runSteps([step(() => ({ errors: [], warnings: ["fehlt noch"] }))], { strict: true }, quiet), 1);
});

test("FA-E-31: --ohne-browser lässt genau die Schritte weg, die einen Browser starten", async () => {
  const dir = fileURLToPath(new URL("./steps/", import.meta.url)), all = await loadSteps(dir), rest = selectSteps(all, ["--ohne-browser"]);
  // Ein Schritt startet den Browser selbst oder über ein Skript, das er als eigenen Prozess aufruft
  const opens = (file) => { const text = fs.readFileSync(file, "utf8"); return text.includes("lib/browser.mjs") || [...text.matchAll(/"tools\/check\/(\w+\.mjs)"/g)].some(([, f]) => opens(`${dir}../${f}`)); };
  const starts = fs.readdirSync(dir).filter((f) => opens(dir + f));
  assert.equal(all.length - rest.length, starts.length);
  assert.deepEqual(rest.map((s) => s.name).sort(), ["assets", "eslint", "figuren", "inhalt", "licht", "room3d", "schaerfe", "test", "tsc"]);
  assert.equal(selectSteps(all, ["tsc"]).length, all.length);
});
