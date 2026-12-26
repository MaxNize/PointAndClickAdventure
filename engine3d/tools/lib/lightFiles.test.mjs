import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { checkLight, litRoomsOf } from "./lightFiles.mjs";

test("FA-E-39: Der Starttest meldet fremdes Licht und eigenes, das fehlt", () => {
  const asked = ["/src/main.tsx", "/licht/zimmer.json", "/licht/zimmer.bin", "/licht/zimmer.bin"];
  assert.deepEqual(checkLight(asked, ["zimmer"]), { files: ["/licht/zimmer.json", "/licht/zimmer.bin"], faults: [] });
  assert.deepEqual(checkLight(asked, []).faults, ["fremdes Licht geladen: /licht/zimmer.json", "fremdes Licht geladen: /licht/zimmer.bin"]);
  assert.deepEqual(checkLight(["/licht/zimmer.json"], ["zimmer"]).faults, ["eigenes Licht nicht geladen: /licht/zimmer.bin"]);
  assert.deepEqual(checkLight([], []), { files: [], faults: [] });
});

test("FA-E-39: Licht erwartet der Starttest nur, wo ein Raum Lichtwerte und eine gebaute Datei hat", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "licht-"));
  try {
    for (const f of ["welt/zimmer/lights.json", "welt/flur/lights.json", "welt/hof/base.json", "assets-out/licht/zimmer.json", "assets-out/licht/hof.json"]) { fs.mkdirSync(path.dirname(path.join(root, f)), { recursive: true }); fs.writeFileSync(path.join(root, f), "{}"); }
    assert.deepEqual(litRoomsOf(root, ["anderswo", "welt"], ["zimmer", "flur", "hof"]), ["zimmer"]);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});
