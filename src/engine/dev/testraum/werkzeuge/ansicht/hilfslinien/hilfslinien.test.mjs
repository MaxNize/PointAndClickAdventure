// Tests zum Werkzeug „Hilfslinien“ des Testraums (FA-DEV-21). Akzeptanzkriterium (Unit-Teil): „Angezeigte Skalierung
// und angezeigtes Tempo gegenüber den berechneten Werten: 0 Abweichungen.“ Berechnet heißt hier: mit `depthScale` und
// mit `advance` des Kerns, der die Figur tatsächlich bewegt. Angezeigt heißt: `data-value` aus `shownValues`.
import test from "node:test";
import assert from "node:assert/strict";
import { advance } from "../../../../../core/runtime/movement.ts";
import { depthScale } from "../../../../../core/scene/depth.ts";
import { viewOfFacing } from "../../../../../core/scene/view.ts";
import { shownValues } from "./anzeige.ts";
import { readGuides, toggleGuide } from "./einstellung.ts";
import { applyMatrix, parseViewBox, readout, viewBoxHeight, walkablePath } from "./werte.ts";

const DEPTH = { far: { y: 600, scale: 0.5 }, near: { y: 1040, scale: 1.2 } };
const PIVOTS = { side: { kopf: [100, 115], "bein-links": [88, 267], "bein-rechts": [112, 267] }, front: { kopf: [100, 115] }, back: {} };
const SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 400"><g id="view-side"/></svg>';
const walkAnim = (views) => ({ loop: true, duration: 0.8, views });
const character = (id, speed, animations) => ({ def: { id, name: id, height: 300, speed, pivots: PIVOTS }, svg: SVG, animations, file: "" });

function stage({ speed = 300, animations, player = { x: 960, y: 860, facing: "right", path: [] } } = {}) {
  const room = { id: "_buehne", depth: DEPTH, characters: [{ character: "figur-b", x: 500, y: 700, facing: "left" }], items: [{ item: "kugel", x: 800, y: 900 }] };
  const content = {
    game: { player: "figur-a" },
    rooms: new Map([["_buehne", { def: room }]]),
    characters: new Map([["figur-a", character("figur-a", speed, animations)], ["figur-b", character("figur-b", 120)]]),
    items: new Map([["kugel", { def: { id: "kugel" } }]]),
  };
  const state = { player, figures: new Map(), speaking: new Map(), animating: new Map() };
  return { content, state };
}

const YS = [0, 599, 600, 601.5, 777.25, 860, 1039.9, 1040, 1080, 2000];
const SPEEDS = [1, 120, 300, 333.3];

test("FA-DEV-21: angezeigte Tiefenskalierung gegenüber depthScale: 0 Abweichungen", () => {
  const deviations = [];
  for (const y of YS) {
    const s = stage({ player: { x: 960, y, facing: "front", path: [] } });
    const shown = shownValues(readout(s, "player"), undefined);
    const computed = depthScale(y, DEPTH);
    if (Number(shown.skala.value) !== computed || readout(s, "player").scale !== computed) deviations.push({ y, shown: shown.skala.value, computed });
  }
  assert.deepEqual(deviations, []);
});

test("FA-DEV-21: angezeigtes Tempo gegenüber der Strecke, die advance in einer Sekunde läuft: 0 Abweichungen", () => {
  const deviations = [];
  for (const speed of SPEEDS) {
    for (const y of YS) {
      const shown = shownValues(readout(stage({ speed, player: { x: 0, y, facing: "right", path: [] } }), "player"), undefined);
      // Waagerechter Weg weit über eine Sekunde hinaus: Die Tiefe bleibt gleich, nach 1000 ms ist x genau das Tempo.
      const pose = { x: 0, y, facing: "right", path: [[1e9, y]] };
      advance(pose, { depth: DEPTH }, speed, 1000);
      if (Number(shown.tempo.value) !== pose.x) deviations.push({ speed, y, shown: shown.tempo.value, moved: pose.x });
    }
  }
  assert.deepEqual(deviations, []);
});

test("FA-DEV-21: Text gerundet auf deutsche Art, data-value ungerundet", () => {
  const shown = shownValues(readout(stage({ speed: 333.3, player: { x: 12.345, y: 777.25, facing: "left", path: [] } }), "player"), "idle");
  assert.equal(shown.x.text, "12,3");
  assert.equal(shown.x.value, "12.345");
  assert.equal(shown.skala.text, "0,782");
  assert.equal(shown.blick.text, "links");
  assert.equal(shown.ansicht.text, "Seite, gespiegelt");
  assert.equal(shown.animation.value, "idle");
});

test("FA-DEV-21: Drehpunkte je Blickrichtung aus pivots der gezeigten Ansicht, links gespiegelt", () => {
  for (const facing of ["left", "right", "front", "back"]) {
    const { figure } = readout(stage({ player: { x: 960, y: 860, facing, path: [] } }), "player");
    const { view, flipped } = viewOfFacing(facing);
    assert.equal(figure.view, view, facing);
    assert.equal(figure.flipped, flipped, facing);
    assert.deepEqual(figure.pivots, Object.entries(PIVOTS[view]), facing);
  }
});

test("FA-DEV-21: Strecke je Laufdurchlauf nur mit walk in der Ansicht, auch in Figurkoordinaten", () => {
  const animations = { walk: walkAnim({ side: { tracks: [] } }) };
  const side = readout(stage({ animations, player: { x: 960, y: 860, facing: "right", path: [] } }), "player").figure;
  assert.equal(side.walk.duration, 0.8);
  assert.equal(side.walk.stride, side.tempo * 0.8);
  assert.equal(side.walk.strideFigure, (300 * 0.8 * 400) / 300);
  const front = readout(stage({ animations, player: { x: 960, y: 860, facing: "front", path: [] } }), "player").figure;
  assert.equal(front.walk, undefined);
  assert.equal(readout(stage(), "player").figure.walk, undefined);
});

test("FA-DEV-21: gesetzte Figur an Platzierung oder bewegter Pose, Gegenstand ohne Figurwerte, Unbekanntes ohne Werte", () => {
  const s = stage();
  const placed = readout(s, "figur-figur-b");
  assert.deepEqual([placed.x, placed.y, placed.facing, placed.figure.tempo], [500, 700, "left", 120 * depthScale(700, DEPTH)]);
  s.state.figures.set("figur-figur-b", { character: "figur-b", x: 510, y: 720, facing: "right", path: [[600, 720]] });
  assert.deepEqual([readout(s, "figur-figur-b").x, readout(s, "figur-figur-b").path], [510, [[600, 720]]]);
  const item = readout(s, "gegenstand-kugel");
  assert.deepEqual([item.kind, item.x, item.y, item.figure], ["item", 800, 900, undefined]);
  assert.equal(readout(s, "prop-0"), undefined);
  assert.equal(shownValues(undefined, undefined).tempo.text, "–");
});

test("FA-DEV-21: Einstellung w.hilfslinien prüfen und umschalten", () => {
  assert.deepEqual([...readGuides(undefined).guides], []);
  assert.deepEqual([...readGuides(["weg", "drehpunkte"]).guides], ["weg", "drehpunkte"]);
  for (const bad of [{}, "weg", ["weg", "weg"], ["linien"], [1], null]) {
    assert.equal(readGuides(bad).error?.code, "testraum.hilfslinien-invalid", JSON.stringify(bad));
    assert.equal(readGuides(bad).guides.size, 0);
  }
  const value = ["tiefe"];
  assert.equal(readGuides(value), readGuides(value));
  assert.deepEqual(toggleGuide(new Set(["tiefe", "weg"]), "flaeche", true), ["flaeche", "weg", "tiefe"]);
  assert.equal(toggleGuide(new Set(["weg"]), "weg", false), undefined);
});

test("FA-DEV-21: Lage eines Drehpunkts: Matrix wie translate, scale (gespiegelt) und Anker-Versatz", () => {
  // translate(960 860) scale(-0.75 0.75) translate(-100 -399), so setzt die Darstellung eine Figur (render/actorPose.ts).
  const m = { a: -0.75, b: 0, c: 0, d: 0.75, e: 960 + 0.75 * 100, f: 860 - 0.75 * 399 };
  assert.deepEqual(applyMatrix(m, [100, 399]), [960, 860]);
  assert.deepEqual(applyMatrix(m, [100, 115]), [960, 860 - 0.75 * 284]);
  assert.deepEqual(applyMatrix(m, [112, 267]), [960 - 0.75 * 12, 860 - 0.75 * 132]);
  assert.equal(viewBoxHeight(SVG), 400);
  assert.equal(viewBoxHeight("<svg/>"), undefined);
});

test("FA-DEV-21: viewBox mit Kommas und mehreren Leerzeichen, sonst keine", () => {
  assert.deepEqual(parseViewBox("0 0 1920 1080"), [0, 0, 1920, 1080]);
  assert.deepEqual(parseViewBox("  0,0 , 1600   900 "), [0, 0, 1600, 900]);
  assert.deepEqual(parseViewBox("0\t0\n800 600"), [0, 0, 800, 600]);
  for (const bad of [undefined, null, "", "0 0 1920", "0 0 a 1080", "0 0 1920 1080 5"]) assert.equal(parseViewBox(bad), undefined, String(bad));
  assert.equal(viewBoxHeight("<svg viewBox='0,0,200,400'/>"), 400);
});

test("FA-DEV-21: begehbare Fläche als ein Pfad, je Loch ein Teilpfad (evenodd lässt es frei)", () => {
  const outer = [[100, 600], [1800, 600], [1800, 1000], [100, 1000]];
  const hole = [[800, 700], [1000, 700], [900, 850]];
  assert.equal(walkablePath({ outer }), "M100 600L1800 600L1800 1000L100 1000Z");
  assert.equal(walkablePath({ outer, holes: [hole, hole] }), "M100 600L1800 600L1800 1000L100 1000ZM800 700L1000 700L900 850ZM800 700L1000 700L900 850Z");
});
