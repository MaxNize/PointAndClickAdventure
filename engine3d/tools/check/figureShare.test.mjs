// Die CI verteilt die Figuren auf mehrere Jobs (EP-01). Der Schritt `figuren` vermisst dann nur, was `pick` ihm gibt.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { ROOT } from "../lib/alias.mjs";
import step from "./steps/figuren.mjs";

test("EP-01: Der Schritt figuren prüft alle Figuren, mit `pick` nur die ausgewählten", async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "figuren-")), look = "world3d/figurenlook/stufen.json";
  try {
    for (const dir of ["world3d/figuren", "world3d/figurenlook"]) fs.mkdirSync(path.join(root, dir), { recursive: true });
    fs.copyFileSync(path.join(ROOT, look), path.join(root, look));
    // Leere Figurendateien: Jede geprüfte meldet sich mit ihrem Namen
    for (const id of ["anna", "berta", "carl"]) fs.writeFileSync(path.join(root, `world3d/figuren/${id}.json`), "{}");
    const named = async (ctx) => [...new Set((await step.run({ root, ...ctx })).errors.map((e) => /figuren\/(\w+)\.json/.exec(e)?.[1]))].sort();
    assert.deepEqual(await named({}), ["anna", "berta", "carl"]);
    assert.deepEqual(await named({ pick: (specs) => specs.filter((file) => file.endsWith("/berta.json")) }), ["berta"]);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});
