// Regler der Stofffamilien: Ein Wert, den eine Familie nicht nennt, darf an ihrem Bild nichts ändern.
import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { fabricFor, fabricLookSchema, setFabricLook } from "./fabrics.ts";

const file = (): { fabrics: Record<string, Record<string, unknown>>; uses: Record<string, string> } => JSON.parse(fs.readFileSync(new URL("../../world3d/figurenlook/stoffe.json", import.meta.url), "utf8"));

test("FA-E-35: Ohne `bright` malt eine Stofffamilie den Deckel der Stufe mal 1, ihr Bild bleibt gleich", () => {
  const raw = file(), plain = Object.keys(raw.fabrics).filter((name) => raw.fabrics[name]!.bright === undefined);
  assert.ok(["haut", "haar", "bluse", "tuch", "leder", "metall"].every((name) => plain.includes(name)), "Vitas Stoffe nennen keinen eigenen Wert");
  setFabricLook(fabricLookSchema.parse({ ...raw, uses: Object.fromEntries(plain.map((name) => [name, name])) }));
  for (const name of plain) assert.equal(fabricFor(name)!.edge.w, 1, name);
});

test("FA-E-35: `bright` kommt beim Netz an und muss positiv sein", () => {
  const raw = file(), look = (bright: number) => ({ ...raw, fabrics: { ...raw.fabrics, haar: { ...raw.fabrics.haar, bright } }, uses: { haar: "haar" } });
  setFabricLook(fabricLookSchema.parse(look(5)));
  assert.equal(fabricFor("haar")!.edge.w, 5);
  assert.ok(!fabricLookSchema.safeParse(look(0)).success);
});

test("FA-E-35: Gedämpft an der Lampe und gehoben im Dunkeln wird nur Haar mit klaren Bändern (`wear`). Vitas Haar nennt 0 und bleibt gleich", () => {
  const raw = file();
  setFabricLook(fabricLookSchema.parse({ ...raw, uses: { haar: "haar", "haar-silber": "haar-silber" } }));
  assert.equal(fabricFor("haar")!.surface.w, 0);
  assert.ok(fabricFor("haar-silber")!.surface.w >= 0.2, "Unter 0,2 wirkt die Dämpfung nur zum Teil");
});
