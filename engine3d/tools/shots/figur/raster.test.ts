import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { camerasFor, onlyMeshes } from "../figurenvorschau.ts";
import { freeName, missing } from "./ablage.mjs";
import { draw, png, type Piece } from "./raster.ts";

const square: Piece = { name: "tuch", position: [-0.2, 0, 0, 0.2, 0, 0, 0.2, 1, 0, -0.2, 1, 0], normal: [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], index: [0, 1, 2, 0, 2, 3], color: () => [0, 0, 0] };
const middle = ({ data, width, height }: ReturnType<typeof draw>, column = 0, columns = 1) => { const size = width / columns; return data[((height >> 1) * width + column * size + (size >> 1)) * 3]!; };

test("FA-E-35: die Vorschau zeichnet Vorderseiten dunkel vor hellem Grund, Rückseiten nicht", () => {
  const picture = draw([square], camerasFor(["vorn", "hinten"], [square]), 100);
  assert.ok(middle(picture, 0, 2) < 60, "vorn steht das Tuch");
  assert.ok(middle(picture, 1, 2) > 120, "von hinten sieht man hindurch");
  assert.deepEqual([...png(picture).subarray(1, 4)], [80, 78, 71]);
});

test("FA-E-35: unbekannte Ansichten und Netze nennen die bekannten", () => {
  assert.throws(() => camerasFor(["oben"], [square]), /shots.view-unknown.*oben.*vorn/);
  assert.throws(() => onlyMeshes([square], ["hut"]), /shots.mesh-unknown.*hut.*tuch/);
});

test("FA-E-35: ohne Figur oder Modell steht in der Meldung, was zu tun ist, und kein Bild wird überschrieben", (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "vorschau-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.mkdirSync(path.join(root, "world3d/figuren"), { recursive: true });
  for (const file of ["world3d/figuren/cura.json", "cura.png"]) fs.writeFileSync(path.join(root, file), "{}");
  assert.match(missing(["gutta"], root)!, /shots\.figure-unknown.*gutta.*cura/);
  assert.match(missing(["cura"], root)!, /shots\.not-built.*npm run assets -- cura/);
  assert.equal(path.basename(freeName(root, "cura")), "cura-2.png");
});
