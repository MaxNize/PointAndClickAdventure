// Seelenfarben behalten ihren Ton unter jeder Bildstimmung.
import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { gradingOf, NEUTRAL, type Grading } from "../render/grade.ts";
import { float, vec3 } from "three/tsl";
import type { Node } from "three/webgpu";
import { glowRecipe } from "./recipes.ts";
import { against, soulGlow } from "./soul.ts";
import type { F, ParamNodes, Surface, V3 } from "./surface.ts";

const luma = (c: readonly number[]) => c[0]! * 0.2126 + c[1]! * 0.7152 + c[2]! * 0.0722;
/** Was die Bildstimmung aus einer hellen Farbe macht, ohne Helligkeit und Kontrast (render/grade.ts) */
const graded = (c: readonly number[], g: Grading) => { const l = luma(c), w = l / (l + 0.18); return c.map((v, i) => v * g.tint[i]! * (g.shadows[i]! * (1 - w) + g.lights[i]! * w)); };
const SILVER = [0.737, 0.791, 0.871], cool = (c: readonly number[]) => c[2]! / c[0]!;
const moods = (JSON.parse(fs.readFileSync(new URL("../../hauptspiel/world3d/effekte/stimmungen.json", import.meta.url), "utf8")) as { moods: Record<string, never> }).moods;

/** Tönende Stimmungen gibt es nur noch in Räumen ohne Farbwelt. Diese hier war die der tiefen Sonne. */
const WARM = { tint: "#ffe8dc", exposure: 1, contrast: 1.06 } as never;

test("FA-E-35: Ohne Stimmung bleibt eine Seelenfarbe genau, wie sie ist", () => against(NEUTRAL).forEach((v) => assert.ok(Math.abs(v - 1) < 1e-12)));

test("FA-E-35: Die Gegenfarbe ist gleich hell wie Weiß", () => { for (const [name, mood] of [["WARM", WARM], ["zimmer-abend", moods["zimmer-abend"]!]] as const) assert.ok(Math.abs(luma(against(gradingOf(mood))) - 1) < 1e-9, name); });

test("FA-E-35: Reginas Silber bleibt unter den Stimmungen des Prologs kühl", () => {
  for (const [name, mood] of [["WARM", WARM], ...["sonne-tiefer", "sonne-tief", "sonne-letzte", "glimmen", "zimmer-abend", "mondlicht"].map((n) => [n, moods[n]!] as const)] as const) {
    const g = gradingOf(mood), held = against(g), out = graded(SILVER.map((v, i) => v * held[i]!), g);
    assert.ok(Math.abs(cool(out) / cool(SILVER) - 1) < 0.08, `${name}: Blau zu Rot ${cool(out).toFixed(2)} statt ${cool(SILVER).toFixed(2)}`);
  }
  assert.ok(cool(graded(SILVER, gradingOf(WARM))) < 1, "ohne Gegenfarbe wäre es bei tiefer Sonne warm");
});

test("FA-E-76: Der Regler für den Glanz der Augen kommt in altem und neuem Stoff im Leuchten an, ohne ihn bleibt der Kern", () => {
  const color = vec3(1) as V3, glow = float(1) as F, glint = float(0) as F, uses = (emissive: unknown) => { const seen = new Set<Node>(), visit = (n: Node) => { if (!seen.has(n)) { seen.add(n); for (const child of n.getChildren()) visit(child as Node); } }; visit(emissive as Node); return seen.has(glint as unknown as Node); };
  const old = (g?: F) => glowRecipe(color, glow, g)({ ao: float(1) } as unknown as Surface, {} as ParamNodes).emissive;
  assert.deepEqual([uses(soulGlow(color, glow, glint).emissive), uses(old(glint)), uses(old())], [true, true, false]);
});
