// Tests zu den Erweiterungspunkten des Testraums (FA-DEV-17): Werkzeuge finden und ordnen, Ableitungsschritte und Uhr
// zusammensetzen, Reiter, Werkzeug-Einstellungen und das Verteilen der Zeigerereignisse.
import test from "node:test";
import assert from "node:assert/strict";
import { emptySetup, setTool } from "../setup/setup.ts";
import { decodeSetup, encodeSetup } from "../setup/url.ts";
import { collectTools, composeClock, createPointerRouter, deriveSteps, mainTabs, STAGE_TAB, toolSetting } from "./tool.ts";

const tool = (id, order, extra = {}) => ({ id, title: id.toUpperCase(), order, ...extra });
const pointer = (type) => ({ type, point: [0, 0], event: {} });

test("FA-DEV-17: Werkzeuge nach order und id, ohne Default-Export oder doppelt als Fehler", () => {
  const { tools, errors } = collectTools({
    "./werkzeuge/ansicht/zeit/index.ts": { default: tool("zeit", 50) },
    "./werkzeuge/figuren/figur/index.ts": { default: tool("figur", 10) },
    "./werkzeuge/figuren/b/index.ts": { default: tool("b", 10) },
    "./werkzeuge/figuren/leer/index.ts": {},
    "./werkzeuge/figuren/zweimal/index.ts": { default: tool("zeit", 1) },
  });
  assert.deepEqual(tools.map((t) => t.id), ["b", "figur", "zeit"]);
  assert.deepEqual(errors.map((e) => e.code), ["testraum.tool-invalid", "testraum.tool-duplicate"]);
});

test("FA-DEV-17: derive-Schritte in Werkzeug-Reihenfolge, wrapClock legt sich der Reihe nach um die Uhr", () => {
  const a = (c) => c;
  const b = (c) => c;
  const tools = [tool("a", 1, { derive: a }), tool("x", 2), tool("b", 3, { derive: b })];
  assert.deepEqual(deriveSteps(tools), [a, b]);

  const calls = [];
  const wrap = (name) => (inner) => ({ start: (f) => inner.start((dt) => (calls.push(name), f(dt))) });
  let frame;
  const base = { start: (f) => ((frame = f), () => {}) };
  const ticks = [];
  composeClock([tool("innen", 1, { wrapClock: wrap("innen") }), tool("ohne", 2), tool("aussen", 3, { wrapClock: wrap("aussen") })], base).start((dt) => ticks.push(dt));
  frame(16);
  assert.deepEqual(calls, ["innen", "aussen"]);
  assert.deepEqual(ticks, [16]);
  assert.equal(composeClock([], base), base);
});

test("FA-DEV-17: Reiter zuerst die Bühne, dann jedes Werkzeug mit Main", () => {
  const Main = () => null;
  assert.deepEqual(mainTabs([tool("galerie", 70, { Main }), tool("figur", 10)]), [{ id: STAGE_TAB, title: "Bühne" }, { id: "galerie", title: "GALERIE" }]);
});

test("FA-DEV-17: Werkzeug-Einstellung steht im Setup unter der id und übersteht die URL", () => {
  const setup = setTool("zeit", { tempo: 0.25 })(emptySetup());
  assert.deepEqual(toolSetting(setup, "zeit"), { tempo: 0.25 });
  const base = { rooms: new Map(), characters: new Map(), items: new Map(), dialogs: new Map(), cutscenes: new Map() };
  assert.deepEqual(toolSetting(decodeSetup(encodeSetup(setup), base).setup, "zeit"), { tempo: 0.25 });
});

test("FA-DEV-17: Zeigerereignis geht an das erste Werkzeug, das es verbraucht, ein verbrauchtes down schluckt das click", () => {
  const seen = [];
  const reports = [];
  const tools = [
    tool("kaputt", 1, { onStagePointer: () => { throw new Error("boom"); } }),
    tool("zieher", 2, { onStagePointer: (_c, e) => (seen.push(`zieher:${e.type}`), e.type === "down" && e.event.drag === true) }),
    tool("danach", 3, { onStagePointer: (_c, e) => (seen.push(`danach:${e.type}`), false) }),
  ];
  const route = createPointerRouter(() => tools, () => ({ report: (e) => reports.push(e.code) }));
  assert.equal(route({ ...pointer("down"), event: { drag: true } }), true);
  assert.equal(route(pointer("move")), false);
  assert.equal(route(pointer("click")), true, "Klick nach verbrauchtem down");
  assert.equal(route(pointer("down")), false);
  assert.equal(route(pointer("click")), false, "normaler Klick läuft weiter");
  assert.deepEqual(seen, ["zieher:down", "zieher:move", "danach:move", "zieher:click", "danach:click", "zieher:down", "danach:down", "zieher:click", "danach:click"]);
  assert.equal(reports.length, 5);
  assert.ok(reports.every((c) => c === "testraum.tool-failed"));
});
