// Tests zu den Erweiterungspunkten des Testraums (FA-DEV-17): Werkzeuge finden und ordnen, Ableitungsschritte und Uhr
// zusammensetzen, Reiter, Werkzeug-Einstellungen und das Verteilen der Zeigerereignisse.
import test from "node:test";
import assert from "node:assert/strict";
import { emptySetup, setTool } from "../setup/setup.ts";
import { decodeSetup, encodeSetup } from "../setup/url.ts";
import { actorRef, collectTools, composeClock, createPointerRouter, deriveSteps, mainTabs, STAGE_TAB, toolSetting } from "./tool.ts";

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

  // Jede Uhr liest den aktuellen Kontext je Frame, z. B. Tempo aus setup.tools (FA-DEV-20).
  const calls = [];
  const wrap = (name) => (inner, ctx) => ({ start: (f) => inner.start((dt) => (calls.push(`${name}:${ctx().setup.tools.tempo}`), f(dt))) });
  let frame;
  const base = { start: (f) => ((frame = f), () => {}) };
  const ticks = [];
  let current = { setup: { tools: { tempo: 1 } } };
  const clocks = [tool("innen", 1, { wrapClock: wrap("innen") }), tool("ohne", 2), tool("aussen", 3, { wrapClock: wrap("aussen") })];
  composeClock(clocks, base, () => current).start((dt) => ticks.push(dt));
  frame(16);
  current = { setup: { tools: { tempo: 0.5 } } };
  frame(17);
  assert.deepEqual(calls, ["innen:1", "aussen:1", "innen:0.5", "aussen:0.5"]);
  assert.deepEqual(ticks, [16, 17]);
  assert.equal(composeClock([], base, () => current), base);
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
  // Nach einem verbrauchten down: up, cancel (lostpointercapture), dann click – die Geste gehört weiter dem Werkzeug.
  assert.equal(route({ ...pointer("down"), event: { drag: true } }), true);
  assert.equal(route(pointer("up")), false);
  assert.equal(route(pointer("cancel")), false);
  assert.equal(route(pointer("click")), true);
  assert.ok(seen.includes("zieher:cancel"));
  assert.ok(reports.every((c) => c === "testraum.tool-failed"));
});

test("FA-DEV-17: dblclick geht nach dem zweiten click an die Werkzeuge und kann verbraucht werden", () => {
  const seen = [];
  let wants = true;
  const tools = [
    tool("doppelt", 1, { onStagePointer: (_c, e) => (seen.push(`doppelt:${e.type}`), wants && e.type === "dblclick") }),
    tool("danach", 2, { onStagePointer: (_c, e) => (seen.push(`danach:${e.type}`), false) }),
  ];
  const route = createPointerRouter(() => tools, () => ({}));
  for (const type of ["down", "up", "click", "down", "up", "click"]) assert.equal(route(pointer(type)), false, type);
  assert.equal(route(pointer("dblclick")), true, "verbraucht: die Bühne stoppt es");
  assert.equal(seen.at(-1), "doppelt:dblclick", "danach kommt nicht mehr dran");
  wants = false;
  assert.equal(route(pointer("dblclick")), false);
  assert.equal(seen.at(-1), "danach:dblclick");
});

test("FA-DEV-17: Geste über einen Szenenwechsel: click nach verbrauchtem down bleibt verbraucht, das nächste down setzt zurück", () => {
  // Das Werkzeug zieht: verbraucht `down`, löst beim `up` `restage` aus (neue Szene, neuer Kontext), das `click` nicht.
  let scene = 1;
  const ctxs = [];
  const zieher = tool("zieher", 1, {
    onStagePointer: (ctx, e) => {
      ctxs.push(`${e.type}:${ctx.scene}`);
      if (e.type === "up") ctx.restage();
      return e.type === "down" && e.actor === "figur-b";
    },
  });
  const route = createPointerRouter(() => [zieher], () => ({ scene, restage: () => (scene += 1) }));
  assert.equal(route({ ...pointer("down"), actor: "figur-b" }), true);
  assert.equal(route(pointer("up")), false);
  assert.equal(route(pointer("cancel")), false);
  assert.equal(route(pointer("click")), true, "click derselben Geste nach restage");
  assert.deepEqual(ctxs, ["down:1", "up:1", "cancel:2", "click:2"]);
  assert.equal(route(pointer("click")), false, "nur das erste click der Geste");
  assert.equal(route(pointer("down")), false);
  assert.equal(route(pointer("click")), false, "neue Geste ohne verbrauchtes down");
});

test("FA-DEV-17: up, cancel, click und dblclick tragen den Akteur aus dem down, move nur den unter dem Zeiger", () => {
  const seen = [];
  const route = createPointerRouter(() => [tool("log", 1, { onStagePointer: (_c, e) => (seen.push([e.type, e.actor, e.downActor]), false) })], () => ({}));
  route({ ...pointer("down"), actor: "figur-figur-b" });
  route({ ...pointer("move"), actor: "player" });
  // Mit Pointer-Capture fehlt `actor` ab hier.
  for (const type of ["up", "cancel", "click", "dblclick"]) route(pointer(type));
  route(pointer("down"));
  route({ ...pointer("click"), actor: "player" });
  assert.deepEqual(seen, [
    ["down", "figur-figur-b", undefined],
    ["move", "player", undefined],
    ["up", undefined, "figur-figur-b"],
    ["cancel", undefined, "figur-figur-b"],
    ["click", undefined, "figur-figur-b"],
    ["dblclick", undefined, "figur-figur-b"],
    ["down", undefined, undefined],
    ["click", "player", undefined],
  ]);
});

test("FA-DEV-17: actorRef bildet Akteur-Schlüssel auf Figur- bzw. Gegenstands-ID der Bühne ab", () => {
  const room = { def: { characters: [{ character: "figur-b" }], items: [{ item: "kugel" }] } };
  const ctx = { content: { game: { player: "figur-a" }, rooms: new Map([["_buehne", room]]) } };
  assert.deepEqual(actorRef(ctx, "player"), { kind: "character", ref: "figur-a" });
  assert.deepEqual(actorRef(ctx, "figur-figur-b"), { kind: "character", ref: "figur-b" });
  assert.deepEqual(actorRef(ctx, "gegenstand-kugel"), { kind: "item", ref: "kugel" });
  assert.equal(actorRef(ctx, "figur-figur-x"), undefined);
  assert.equal(actorRef(ctx, "gegenstand-figur-b"), undefined);
  assert.equal(actorRef({ content: { ...ctx.content, game: { player: "" } } }, "player"), undefined);
});
