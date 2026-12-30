// Figur im Schatten mit echter Bühne und echten Figuren: Wer einen Eintrag hat, ist beim Aufbau des Raums vorgewärmt, wer keinen hat, nicht.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import type { Mesh, Object3D } from "three/webgpu";
import { createLibrary } from "../../materials/library.ts";
import { indexNodes } from "../../world/assets.ts";
import { dressActor } from "../../world/dissolveActor.ts";
import type { DissolveStuff } from "../../world/dissolveSchema.ts";
import { SHADE_SOOT, SHADE_TWIN } from "../../world/figureNames.ts";
import { createFigureShade } from "../../world/figureShade.ts";
import { finish } from "../../world/steps.ts";
import { body, spec } from "../../world/testFigure.ts";
import { play, scene } from "../director/scenes/testCatchUp.ts";
import { HOF, wait } from "../director/scenes/testScenes.ts";

const STAUB: DissolveStuff = { color: "#9a9186", dark: "#3b3630", cracks: { scale: 42, ahead: 0.4 }, edge: { width: 0.05, ragged: 0.07, plates: 0.25 }, dust: { perM2: 1, size: [0.002, 0.007], fall: 1, wind: [0, 0] }, cloud: 0.3 };
const MANN = "mann", read = (file: string) => readFileSync(new URL(`../../../e2e/fixtures/durchgaenge/content/${file}`, import.meta.url), "utf8");
const extra = (root: Object3D) => { const found: string[] = []; root.traverse((o) => { if ((o as Mesh).isMesh && [SHADE_TWIN, SHADE_SOOT].some((e) => o.name.endsWith(e))) found.push(o.name); }); return found; };

test("FA-E-96: Nur wer in einem Raum einen Eintrag hat, bekommt beim Aufbau zusätzliche Netze", (t) => {
  const model = () => { const { root, clips } = body(); return { asset: { root, node: indexNodes(root), clips }, spec: spec() }; };
  const place = { character: MANN, facing: "left", x: 1200, y: 700, walkTo: { x: 900, y: 700 }, verbs: { look: [{ type: "say", text: "Er schweigt." }] } };
  const counts = (...who: string[]) => {
    const game = play(t, {
      hof: { mit: scene("schnitt", 1) }, cutscenes: { mit: [wait(1)], ohne: [wait(1)], sonst: [wait(1)] }, bodies: { [MANN]: model(), lio: model() },
      files: {
        [`rooms/${HOF}/room.json`]: { ...JSON.parse(read(`rooms/${HOF}/room.json`)) as object, characters: [place] },
        [`characters/${MANN}/character.json`]: { id: MANN, name: "Mann", height: 340, speed: 300, textColor: "#ffffff", pivots: { side: {}, front: {}, back: {} } }, [`characters/${MANN}/character.svg`]: read("characters/lio/character.svg"),
      },
      effects: { [HOF]: { shades: Object.fromEntries(who.map((actor, i) => [`s-${i}`, { actor, when: { flag: "test.schatten" } }])) } },
    } as Parameters<typeof play>[1]);
    return [game.actors.view(`figur-${MANN}`, HOF)!, game.actors.view("player")!].map((v) => extra(v.root).length > 0);
  };
  assert.deepEqual(counts(), [false, false]);
  assert.deepEqual(counts(MANN), [true, false]);
  assert.deepEqual(counts("player"), [false, true]);
});

test("FA-E-96: Das Auflösen nimmt weder Zwillinge noch Ruß mit, auch wenn die Figur gerade im Schatten ist", () => {
  const gone = (shaded: boolean) => {
    const { root } = body(), library = createLibrary(), found: string[] = [], asked = new Set<string>();
    library.apply(root); root.updateMatrixWorld(true);
    if (shaded) { const shade = createFigureShade(root, library); shade.prepare(); assert.ok(extra(root).length > 0); shade.show({ on: 1, lift: 0, crumble: 0, fade: 1 }); }
    finish(dressActor(root, { actor: MANN, to: "staub", from: "oben", sec: 4 }, STAUB, { material: (name) => { asked.add(name); return library.dissolving(name); }, prepare() {} }));
    root.traverse((o) => { if (o.name.endsWith("-aufloesen")) found.push(o.name); });
    return [found.sort(), [...asked].sort()];
  };
  assert.deepEqual(gone(true), gone(false));
});

test("FA-E-96: Wird das Auflösen eingerichtet, während sie verborgen ist, werfen die Zwillinge später Schatten wie sonst. Sein Beginn meldet sich", () => {
  const casts = (shaded: boolean) => {
    const { root } = body(), library = createLibrary(), found: [string, boolean][] = [];
    library.apply(root); root.updateMatrixWorld(true);
    const shade = createFigureShade(root, library);
    shade.prepare(); if (shaded) shade.show({ on: 1, lift: 0, crumble: 0, fade: 1 });
    const wear = finish(dressActor(root, { actor: MANN, to: "staub", from: "oben", sec: 4 }, STAUB, { material: (name) => library.dissolving(name), prepare() {} }));
    assert.equal(shade.dissolving, false); wear.show({ level: 0.1, fade: 1, settled: 0 }); assert.equal(shade.dissolving, true);
    root.traverse((o) => { if (o.name.includes("-aufloesen")) found.push([o.name, o.castShadow]); });
    return found.sort(([a], [b]) => a.localeCompare(b));
  };
  const plain = casts(false);
  assert.ok(plain.some(([, on]) => on)); assert.deepEqual(casts(true), plain);
});
