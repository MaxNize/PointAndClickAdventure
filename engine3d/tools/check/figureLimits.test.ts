// Feste Dreiecksgrenze je Rolle und Fassung: genau an der Grenze gut, ein Dreieck darüber ein Fehler, sonst nichts.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { figureSchema, type FigureSpec } from "../../src/world/characterRig.ts";
import { FIGURE_LIMITS, limitFor, overLimit, ROLES, type Detail } from "../../assets-src/kit/figur/limits.ts";
import { ROOT } from "../lib/alias.mjs";
import { loadFigure, trianglesOf } from "./figure.ts";
import { checkFigure } from "./figureRules.ts";
import { padded } from "./testGlb.ts";

const ID = "statist-pruefer", read = (name: string) => fs.readFileSync(path.join(ROOT, name)), json = (name: string) => JSON.parse(read(name).toString()) as never;
const glb = read(`assets-src/${ID}/quelle/${ID}.glb`), own = trianglesOf(await loadFigure(glb));
const spec: FigureSpec = { ...figureSchema.parse(json(`world3d/figuren/${ID}.json`)), chains: [], capsules: [] }, animations = json(`assets-src/${ID}/inhalt/animations.json`);

test("FA-E-44: Je Rolle und Fassung: genau an der Grenze nichts, ein Dreieck darüber figure.triangles", () => {
  assert.deepEqual(FIGURE_LIMITS, { spielfigur: { normal: 150_000, fein: 300_000 }, wichtig: { normal: 100_000, fein: 250_000 }, neben: { normal: 75_000, fein: 150_000 } });
  for (const role of ROLES) for (const detail of ["normal", "fein"] as const) {
    const most = limitFor(role, detail);
    assert.equal(overLimit(most, role, detail), undefined, `${role} ${detail}`);
    assert.match(overLimit(most + 1, role, detail)!, /^figure\.triangles: \d{2,3}\.001 Dreiecke, als (Spielfigur|wichtige Figur|Nebenfigur) sind \d{2,3}\.000 erlaubt$/);
  }
});

const MISSING = ". In world3d/figuren/<id>.json steht keine role, deshalb gilt neben. Die Rolle legt die Entwicklung fest";
test("FA-E-44: Die Prüfung zählt die wirkliche GLB und liest die Rolle aus den Angaben, ohne Angabe gilt neben", async () => {
  const run = async (triangles: number, role?: FigureSpec["role"], detail?: Detail) =>
    (await checkFigure(padded(glb, triangles - own), { ...spec, role }, animations, { delivered: true, ...(detail && { detail }) })).errors.filter((e) => /figure\.triangles/.test(e));
  assert.deepEqual(await run(75_000), []);
  assert.deepEqual(await run(75_001), [`figure.triangles: 75.001 Dreiecke, als Nebenfigur sind 75.000 erlaubt${MISSING}`]);
  assert.deepEqual(await run(75_001, "neben"), ["figure.triangles: 75.001 Dreiecke, als Nebenfigur sind 75.000 erlaubt"], "Mit Rolle kein Hinweis");
  assert.deepEqual(await run(100_001, "wichtig"), ["figure.triangles: 100.001 Dreiecke, als wichtige Figur sind 100.000 erlaubt"]);
  assert.deepEqual(await run(150_000, undefined, "fein"), []);
  assert.deepEqual(await run(150_001, undefined, "fein"), [`figure.triangles: 150.001 Dreiecke, als Nebenfigur sind 150.000 erlaubt${MISSING}`]);
});

test("FA-E-44: Eine unbekannte Rolle ist ein Fehler im Schema", () => {
  assert.equal(figureSchema.safeParse({ ...spec, role: "wichtig" }).success, true);
  assert.equal(figureSchema.safeParse({ ...spec, role: "hauptfigur" }).success, false);
});
