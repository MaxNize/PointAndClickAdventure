// Umrisstest und Figurenregeln an einer Strichfigur aus Kästen: richtig ist grün, jeder absichtliche Fehler wird genannt.
import assert from "node:assert/strict";
import { test } from "node:test";
import { buildAsset } from "../../assets-src/kit/export.ts";
import type { ClipSpec } from "../../assets-src/kit/clip.ts";
import type { SkinnedPart } from "../../assets-src/kit/rig.ts";
import { figureSchema } from "../../src/world/characterRig.ts";
import { checkFigure } from "./figureRules.ts";
import { loadFigure } from "./figure.ts";
import { compare, pathRings, svgMask, overlap } from "./silhouette.ts";

const M = { hips: 0.6, knee: 0.31, ankle: 0.07, spine: 0.73, chest: 0.93, neck: 1.22, head: 1.27, jaw: [0, 1.37, 0.03] as [number, number, number], leg: 0.054, collar: 0.054, shoulder: 0.168, shoulderHeight: 1.184, elbow: 0.285, wrist: 0.535, toe: 0.062, toeHeight: 0.018 };
// 1 m hoch und 0,4 m breit, 0,2 m tief: 700 × 280 × 140 Einheiten im SVG, dazu ein Schein und eine Linie, die nicht zählen
const box = (id: string, half: number) => `<g id="view-${id}"><circle cx="200" cy="100" r="190" fill="url(#g)"/><path d="M0,0 L400,0" stroke="#fff" fill="none"/><g transform="rotate(90 200 447)"><path d="M-150,${447 - half} L550,${447 - half} L550,${447 + half} L-150,${447 + half} Z"/></g></g>`;
const SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 800">${box("side", 70)}${box("front", 140)}${box("back", 140)}</svg>`;
const spec = figureSchema.parse({ schemaVersion: 1, id: "strich", height: 1, maxWidth: 0.5, look: { yaw: 70, pitch: 30, seconds: 0.4, share: {} }, chains: [], capsules: [], silhouette: { front: 0.97, side: 0.97, back: 0.97 } });
const still = (name: string, seconds: number): ClipSpec => ({ name, seconds, pose: (p) => p.turn("head", 1) });
const make = async (width = 0.4, clips = [still("idle", 1)], drop = "") => (await buildAsset({
  id: "strich", budget: { triangles: 100, size: [1, 1, 1] },
  build(k) { k.ambient(false); const def = k.humanoid(M); for (const j of Object.values(def.joints)) if (j.parent === drop) j.parent = "root"; if (drop) { delete def.joints[drop]; def.limbs = {}; def.bind = {}; } const rig = k.rig(def); return rig.build([[rig.attach(k.place(k.bevelBox(width, 1, 0.2, { bevel: 0 }), { at: [0, 0.5, 0] }), "root"), "figur"] as SkinnedPart]); },
  clips: (_, k) => clips.map((c) => k.clip(k.rig(k.humanoid(M)), c)),
})).glb;

test("FA-E-35: Pfade mit Kurven werden zu Ringen, unbekannte Befehle sind ein Fehler", () => {
  assert.deepEqual(pathRings("M1,2 L3,4 Z M5-6L7,8"), [[[1, 2], [3, 4]], [[5, -6], [7, 8]]]);
  assert.deepEqual(pathRings("M0,0 Q10,0 10,10")[0].at(-1), [10, 10]);
  assert.throws(() => pathRings("M0,0 A1,1 0 0 0 2,2"), /Pfadbefehl A/);
  assert.throws(() => svgMask(SVG, "oben" as never), /leer/);
});

test("FA-E-35: Gleiche Form ergibt 1, zu schmal entsprechend weniger", async () => {
  assert.equal(overlap(svgMask(SVG, "side"), svgMask(SVG, "side")), 1);
  for (const o of compare(await loadFigure(await make()), SVG)) assert.ok(o.score > 0.98, `${o.view} ${o.score}`);
  const [front, side] = compare(await loadFigure(await make(0.3)), SVG);
  assert.ok(Math.abs(front.score - 0.75) < 0.02 && side.score > 0.98, `${front.score} ${side.score}`);
});

test("FA-E-35: Figurenregeln: gut ist grün, jeder Fehler wird genannt", async () => {
  const run = async (glb: Uint8Array, animations = { idle: { duration: 1 } }) => (await checkFigure(glb, spec, animations, { svg: SVG })).errors.join(" | ");
  assert.equal(await run(await make()), "");
  assert.match(await run(await make(0.3)), /Umriss front 0\.7\d+, Schwelle 0\.97/);
  assert.match(await run(await make(0.6)), /60\.0 cm breit in Ruhe/);
  assert.match(await run(await make(), { idle: { duration: 2 } }), /„idle“ dauert 1\.000 s, Soll 2/);
  assert.match(await run(await make(0.4, [still("talk", 1)])), /Clip „idle“ fehlt/);
  assert.match(await run(await make(0.4, [still("idle", 1)], "jaw")), /Gelenke fehlen: jaw/);
  assert.match(await run(await make(0.4, [{ name: "idle", seconds: 1, pose: (p, _t, ph) => p.move("root", 0.03 * Math.sin(ph * Math.PI), 0, 0) }])), /Fuß rutscht 3\.0 cm/);
  assert.match(await run(await make(0.4, [{ name: "idle", seconds: 1, pose: (p) => p.move("root", 0, -0.02, 0) }])), /20 mm im Boden/);
  assert.match(await run(await make(0.4, [still("idle", 1), still("walk", 1)])), /walk ohne extras\.stride/);
});
