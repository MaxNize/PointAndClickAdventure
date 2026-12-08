// Tests zum Ziehen auf der Bühne (FA-DEV-18): Ein gesetzter Akteur folgt dem Zeiger und landet beim Loslassen genau
// am Ablegepunkt im Setup, ein Klick wählt nur aus, `cancel` stellt zurück, der Klick nach dem Ziehen läuft nicht
// (über den echten Zeiger-Router), `dblclick` übernimmt eine gesetzte Figur als Spielfigur, ein verpasstes Loslassen
// lässt nichts hängen. Kontext und Bühne sind Attrappen ohne DOM.
import test from "node:test";
import assert from "node:assert/strict";
import { emptyContentIndex } from "../../../../../../core/content/load.ts";
import { deriveContent } from "../../../../buehne/derive.ts";
import { emptySetup, place } from "../../../../setup/setup.ts";
import { createPointerRouter } from "../../../../shell/tool.ts";
import { createDragHandler, DRAG_THRESHOLD_PX } from "./ziehen.ts";

const base = {
  ...emptyContentIndex(),
  characters: new Map(["figur-a", "figur-b"].map((id) => [id, { def: { name: id }, svg: "<svg/>", file: "" }])),
  items: new Map([["kugel", { def: { name: "Kugel" }, worldSvg: "<svg/>", file: "" }]]),
};
const B = "figur-figur-b";

function fakeCtx() {
  const setup = [
    place({ kind: "character", ref: "figur-b", x: 300, y: 700, facing: "left" }),
    place({ kind: "item", ref: "kugel", x: 1500, y: 900, facing: "front" }),
  ].reduce((s, change) => change(s), emptySetup("figur-a"));
  const log = { placed: [], restaged: [], selected: [], captured: [] };
  const ctx = {
    base: { content: base, errors: [] }, content: deriveContent(base, setup), setup,
    runtime: { state: { player: { x: 960, y: 860, facing: "front", path: [] }, figures: new Map() } },
    scene: { element: { setPointerCapture: (id) => log.captured.push(id) }, place: (key, pose) => log.placed.push([key, pose]) },
    restage: (change) => log.restaged.push(change(setup)),
    select: (key) => log.selected.push(key),
  };
  return { ctx, log };
}
/** Ereignis wie vom Zeiger-Router: `downActor` ist der Akteur unter dem `down` der Geste. */
const ev = (type, [x, y], actor, extra = {}, downActor) => ({
  ...(downActor ? { downActor } : {}),
  type, point: [x, y], ...(actor ? { actor } : {}),
  event: { button: 0, buttons: 1, pointerId: 7, clientX: x / 2, clientY: y / 2, detail: 1, ...extra },
});

test("FA-DEV-18: Ziehen: Akteur folgt dem Zeiger, beim Loslassen genau am Ablegepunkt im Setup, Klick danach läuft nicht", () => {
  const { ctx, log } = fakeCtx();
  const drag = createDragHandler();
  assert.equal(drag(ctx, ev("down", [300, 690], B)), true);
  assert.deepEqual(log.selected, [B]);
  assert.deepEqual(log.captured, [7]);
  assert.equal(drag(ctx, ev("move", [600, 800])), true);
  assert.deepEqual(log.placed.at(-1), [B, { x: 600, y: 800, facing: "left" }]);
  assert.equal(drag(ctx, ev("up", [1000.4, 900.6])), true);
  assert.equal(log.restaged.length, 1);
  assert.deepEqual(log.restaged[0].placed[0], { kind: "character", ref: "figur-b", x: 1000, y: 901, facing: "left" });
  // Nach dem Loslassen ändert `cancel` (lostpointercapture) nichts.
  assert.equal(drag(ctx, ev("cancel", [1000, 900])), false);
  assert.equal(log.restaged.length, 1);
});

test("FA-DEV-18: über den Zeiger-Router: das click nach dem Ziehen ist verbraucht, ein Klick auf die freie Bühne läuft", () => {
  const { ctx, log } = fakeCtx();
  const tools = [{ id: "einsetzen", title: "", order: 20, onStagePointer: createDragHandler() }];
  const route = createPointerRouter(() => tools, () => ctx);
  assert.equal(route(ev("down", [300, 690], B)), true);
  route(ev("move", [600, 800]));
  assert.equal(route(ev("up", [600, 800])), true);
  assert.equal(log.restaged.length, 1);
  assert.equal(route(ev("cancel", [600, 800])), false);
  assert.equal(route(ev("click", [600, 800])), true, "die Spielfigur läuft nicht los");
  assert.equal(route(ev("down", [100, 900])), false);
  assert.equal(route(ev("up", [100, 900])), false);
  assert.equal(route(ev("click", [100, 900])), false, "Klick auf die freie Bühne lässt die Spielfigur laufen");
});

test("FA-DEV-18: Ziehen: Ablegepunkt außerhalb der begehbaren Fläche wird wie im Setup in die Fläche geholt", () => {
  const { ctx, log } = fakeCtx();
  const drag = createDragHandler();
  drag(ctx, ev("down", [1500, 890], "gegenstand-kugel"));
  drag(ctx, ev("move", [1500, 300]));
  drag(ctx, ev("up", [1500, 300]));
  assert.deepEqual(log.placed.at(-1), ["gegenstand-kugel", { x: 1500, y: 600, facing: "front" }]);
  assert.deepEqual(log.restaged[0].placed[1], { kind: "item", ref: "kugel", x: 1500, y: 600, facing: "front" });
});

test("FA-DEV-18: Klick ohne Bewegung wählt nur aus, cancel mitten im Ziehen stellt den Akteur zurück", () => {
  const { ctx, log } = fakeCtx();
  const drag = createDragHandler();
  drag(ctx, ev("down", [300, 690], B));
  const small = DRAG_THRESHOLD_PX - 1;
  assert.equal(drag(ctx, { ...ev("move", [300, 690]), event: { buttons: 1, pointerId: 7, clientX: 150 + small, clientY: 345 } }), true);
  assert.deepEqual(log.placed, [], "unter der Schwelle bewegt sich nichts");
  drag(ctx, ev("up", [300, 690]));
  assert.equal(drag(ctx, ev("click", [300, 690], undefined, {}, B)), true);
  assert.deepEqual(log.restaged, []);
  assert.deepEqual(log.selected, [B], "gewählt für alle Werkzeuge");

  drag(ctx, ev("down", [300, 690], B));
  drag(ctx, ev("move", [800, 900]));
  assert.equal(drag(ctx, ev("cancel", [800, 900])), true);
  assert.deepEqual(log.placed.at(-1), [B, { x: 300, y: 700, facing: "left" }]);
  assert.equal(drag(ctx, ev("up", [800, 900])), false);
  assert.deepEqual(log.restaged, []);
});

test("FA-DEV-18: Spielfigur, Props, leere Bühne und rechte Taste gehören nicht dem Werkzeug", () => {
  const { ctx, log } = fakeCtx();
  const drag = createDragHandler();
  assert.equal(drag(ctx, ev("down", [960, 850], "player")), false);
  assert.equal(drag(ctx, ev("move", [970, 850])), false);
  assert.equal(drag(ctx, ev("click", [960, 850], "player")), false);
  assert.equal(drag(ctx, ev("down", [100, 100])), false);
  assert.equal(drag(ctx, ev("down", [180, 780], "prop-0")), false, "Props sind keine Akteure des Werkzeugs");
  assert.equal(drag(ctx, ev("down", [300, 690], B, { button: 2 })), false);
  assert.deepEqual(log.selected, []);
});

test("FA-DEV-18: Doppelklick auf eine gesetzte Figur macht sie zur Spielfigur, die bisherige steht an ihrer Stelle", () => {
  const { ctx, log } = fakeCtx();
  const drag = createDragHandler();
  for (let i = 0; i < 2; i++) {
    drag(ctx, ev("down", [300, 690], B));
    drag(ctx, ev("up", [300, 690], undefined, {}, B));
    drag(ctx, ev("click", [300, 690], undefined, {}, B));
  }
  assert.deepEqual(log.restaged, [], "zwei Klicks übernehmen nicht");
  // Mit Pointer-Capture trifft `dblclick` die Bühne, nicht den Akteur: Es zählt `downActor`.
  assert.equal(drag(ctx, ev("dblclick", [300, 690], undefined, {}, B)), true);
  assert.equal(log.restaged.length, 1);
  assert.equal(log.restaged[0].player, "figur-b");
  assert.deepEqual(log.restaged[0].playerAt, { x: 300, y: 700, facing: "left" });
  assert.deepEqual(log.restaged[0].placed.find((p) => p.ref === "figur-a"), { kind: "character", ref: "figur-a", x: 960, y: 860, facing: "front" });
  assert.equal(log.selected.at(-1), "player");

  assert.equal(drag(ctx, ev("dblclick", [1500, 890], undefined, {}, "gegenstand-kugel")), false, "Gegenstände werden keine Spielfigur");
  assert.equal(drag(ctx, ev("dblclick", [960, 850], "player", {}, "player")), false);
  assert.equal(log.restaged.length, 1);
});

test("FA-DEV-18: move ohne gedrückte Taste beendet ein hängendes Ziehen wie cancel, andere Zeiger zählen nicht", () => {
  const { ctx, log } = fakeCtx();
  const drag = createDragHandler();
  drag(ctx, ev("down", [300, 690], B));
  drag(ctx, ev("move", [800, 900]));
  // Ein zweiter Zeiger stört das Ziehen nicht.
  assert.equal(drag(ctx, ev("move", [100, 100], undefined, { pointerId: 9 })), false);
  assert.equal(drag(ctx, ev("up", [100, 100], undefined, { pointerId: 9 })), false);
  assert.deepEqual(log.placed.at(-1), [B, { x: 800, y: 900, facing: "left" }]);
  // Das Loslassen ging verloren: Das nächste move ohne Taste stellt zurück, ohne neue Laufzeit.
  assert.equal(drag(ctx, ev("move", [900, 900], undefined, { buttons: 0 })), true);
  assert.deepEqual(log.placed.at(-1), [B, { x: 300, y: 700, facing: "left" }]);
  assert.equal(drag(ctx, ev("move", [950, 900])), false, "kein Ziehen mehr");
  assert.equal(drag(ctx, ev("up", [950, 900])), false);
  assert.deepEqual(log.restaged, []);
});
