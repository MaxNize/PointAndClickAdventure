// Eigene Bausteine jedes Spiels (FA-E-41): Jeder hat eine Story im Anforderungskatalog, und sein Ruhewert liegt im Bereich.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { pathToFileURL } from "node:url";
import { ROOT } from "../../tools/lib/alias.mjs";
import { GAMES } from "../../tools/lib/games.mjs";
import type { BlockSpecs } from "./blockSpec.ts";

const catalog = readFileSync(path.join(ROOT, "../docs/voranalyse/03-anforderungen.md"), "utf8");
/** Was an der Anmeldung nicht stimmt */
const wrong = (specs: BlockSpecs) => Object.entries(specs).flatMap(([name, { story, curves }]) => [
  ...(new RegExp(`^\\| *${story} *\\|`, "m").test(catalog) ? [] : [`${name}: Story ${story} steht nicht im Katalog`]),
  ...Object.entries(curves).flatMap(([curve, { min, max, rest }]) => (min <= rest && rest <= max ? [] : [`${name}.${curve}: rest ${rest} liegt nicht in ${min} bis ${max}`])),
]);

test("FA-E-41: Jeder eigene Baustein hat eine Story im Katalog und Ruhewerte im Bereich", async () => {
  for (const game of Object.values(GAMES) as { blocks?: string }[]) {
    if (!game.blocks) continue;
    const { default: specs } = await import(pathToFileURL(path.join(ROOT, game.blocks)).href) as { default: BlockSpecs };
    assert.deepEqual(wrong(specs), []);
  }
  const curves = { x: { min: 0, max: 1, rest: 0 } };
  assert.deepEqual(wrong({ gut: { room: "r", story: "FA-E-41", curves } }), []);
  assert.equal(wrong({ falsch: { room: "r", story: "FA-E-999", curves: { x: { min: 0, max: 1, rest: 2 } } } }).length, 2);
});
