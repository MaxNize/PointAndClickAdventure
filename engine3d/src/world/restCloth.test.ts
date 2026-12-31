// Stoff im Sitzen (restCloth.ts) an den gebauten Figuren aller Kapitel: Kein Glied schrumpft auf nichts, sonst wäre das nächste keine Zahl mehr.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { Vector3 } from "three";
import { loadFigure } from "../../tools/check/figure.ts";
import { ROOT } from "../../tools/lib/alias.mjs";
import { createCharacterRig, figureSchema } from "./characterRig.ts";

const FOLDERS = ["world3d/figuren", ...[1, 2, 3].map((n) => `kapitel${n}/world3d/figuren`)];
const FIGURES = FOLDERS.flatMap((dir) => fs.readdirSync(path.join(ROOT, dir)).map((file) => ({ id: path.basename(file, ".json"), file: path.join(ROOT, dir, file) })));
const SEATS = { bank: { height: 0.56, clear: 0.57, desk: { height: 0.79, edge: 0.23 } }, schemel: { height: 0.42, depth: 0.4, turn: 25 } };
/** Kleiner ist kein Glied: Darunter läge es auf einem Punkt */
const LEAST = 0.01;

test("FA-E-51: Im Sitzen hat jede Figur nur gültige Lagen, und kein Stoffglied fällt auf einen Punkt zusammen", async () => {
  assert.ok(FIGURES.length >= 40);
  for (const { id, file } of FIGURES) {
    const { root, clips } = await loadFigure(fs.readFileSync(path.join(ROOT, `assets-out/${id}.glb`)));
    const spec = figureSchema.parse(JSON.parse(fs.readFileSync(file, "utf8"))), rig = createCharacterRig(root, clips, spec, { plant: true }), links = new RegExp(`^(${(spec.chains ?? []).map((c) => c.name).join("|")})_\\d+_\\d+$`);
    rig.play("idle", { fade: 0 });
    for (const [seat, rest] of Object.entries(SEATS)) {
      rig.rest(rest); rig.settle();
      for (let i = 0; i < 3; i++) rig.update(1 / 30);
      const wrong = [...rig.bones].filter(([name, b]) => !b.matrixWorld.elements.every(Number.isFinite) || (links.test(name) && b.getWorldScale(new Vector3()).x < LEAST)).map(([name]) => name);
      assert.deepEqual(wrong, [], `${id} auf ${seat}`);
    }
  }
});
