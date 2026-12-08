// Tests zum Setup in der URL (FA-DEV-17): verlustfrei kodieren und dekodieren, unbekannte IDs und unlesbare Werte
// fallen mit Fehlercode weg, Vorgaben ohne Angabe.
import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_DEPTH } from "./setup.ts";
import { decodeSetup, defaultPlayer, encodeSetup } from "./url.ts";

const character = (id) => [id, { def: { id }, file: `content/characters/${id}/character.json` }];
const base = (game) => ({
  game,
  rooms: new Map([["testraum", { def: { id: "testraum" }, svg: "", file: "content/rooms/testraum/room.json" }]]),
  characters: new Map([character("figur-b"), character("figur-a")]),
  items: new Map([["kugel", { def: { id: "kugel" }, worldSvg: "<svg/>", file: "content/items/kugel/item.json" }]]),
  dialogs: new Map(),
  cutscenes: new Map(),
});
const codes = (r) => r.errors.map((e) => e.code);

test("FA-DEV-17: Kodieren und Dekodieren sind verlustfrei", () => {
  const setups = [
    { stage: { kind: "studio", depth: DEFAULT_DEPTH }, player: "figur-a", placed: [], tools: {} },
    { stage: { kind: "studio", depth: { far: { y: 480.5, scale: 0.35 }, near: { y: 1040, scale: 1.25 } } }, player: "", placed: [], tools: {} },
    {
      stage: { kind: "room", id: "testraum" }, player: "figur-b", playerAt: { x: -3, y: 812.25, facing: "back" },
      placed: [{ kind: "character", ref: "figur-a", x: 100, y: 700, facing: "left" }, { kind: "item", ref: "kugel", x: 1200, y: 800, facing: "front" }],
      tools: { zeit: { tempo: 0.5, pause: true }, "hilfs-linien": ["weg", "flaeche"], text: "a&b=c;d@e" },
    },
  ];
  for (const setup of setups) {
    const r = decodeSetup(`?${encodeSetup(setup)}`, base());
    assert.deepEqual(r.errors, []);
    assert.deepEqual(r.setup, setup);
    assert.equal(encodeSetup(r.setup), encodeSetup(setup));
  }
});

test("FA-DEV-17: Kodierung ist lesbar und beginnt mit dev=testraum", () => {
  const setup = { stage: { kind: "studio", depth: DEFAULT_DEPTH }, player: "figur-a", playerAt: { x: 10, y: 20, facing: "left" },
    placed: [{ kind: "character", ref: "figur-b", x: 1, y: 2, facing: "front" }], tools: {} };
  assert.equal(encodeSetup(setup), "dev=testraum&figur=figur-a&at=10,20,left&buehne=_studio&p=c:figur-b@1,2,front");
});

test("FA-DEV-17: ohne Angaben Studio, Spielfigur aus game.json, sonst erste Figur nach ID", () => {
  assert.deepEqual(decodeSetup("?dev=testraum", base({ player: "figur-b" })), {
    setup: { stage: { kind: "studio", depth: DEFAULT_DEPTH }, player: "figur-b", placed: [], tools: {} }, errors: [],
  });
  assert.equal(defaultPlayer(base(undefined)), "figur-a");
  assert.equal(defaultPlayer(base({ player: "fehlt" })), "figur-a");
  assert.equal(defaultPlayer({ ...base(undefined), characters: new Map() }), "");
  assert.equal(decodeSetup("?figur=", base(undefined)).setup.player, "");
});

test("FA-DEV-17: unbekannte IDs fallen weg und erscheinen als testraum.ref-unknown", () => {
  const r = decodeSetup("?figur=gibt-es-nicht&buehne=kein-raum&p=c:figur-x@1,2,front;i:kugel@3,4,front;i:nix@1,1,front", base(undefined));
  assert.deepEqual(codes(r), ["testraum.ref-unknown", "testraum.ref-unknown", "testraum.ref-unknown", "testraum.ref-unknown"]);
  assert.equal(r.setup.player, "figur-a");
  assert.deepEqual(r.setup.stage, { kind: "studio", depth: DEFAULT_DEPTH });
  assert.deepEqual(r.setup.placed, [{ kind: "item", ref: "kugel", x: 3, y: 4, facing: "front" }]);
});

test("FA-DEV-17: unlesbare Werte fallen weg und erscheinen als testraum.param-invalid", () => {
  const bad = ["at=1,2,oben", "at=1,,front", "at=Infinity,2,front", "tiefe=900,1,600,1", "tiefe=600,0,1000,1", "tiefe=1,2,3",
    "p=x:figur-a@1,2,front", "p=c:figur-a@1,2", "w.zeit={kaputt"];
  for (const q of bad) {
    const r = decodeSetup(`?dev=testraum&${q}`, base(undefined));
    assert.deepEqual(codes(r), ["testraum.param-invalid"], q);
    assert.equal("playerAt" in r.setup, false, q);
    assert.deepEqual(r.setup.stage, { kind: "studio", depth: DEFAULT_DEPTH }, q);
    assert.deepEqual(r.setup.placed, [], q);
    assert.deepEqual(r.setup.tools, {}, q);
  }
});

test("FA-DEV-17: ein Raum namens studio ist kein Studio, beide überstehen die URL", () => {
  const content = base(undefined);
  content.rooms.set("studio", { def: { id: "studio" }, svg: "", file: "content/rooms/studio/room.json" });
  const room = { stage: { kind: "room", id: "studio" }, player: "figur-a", placed: [], tools: {} };
  const own = { stage: { kind: "studio", depth: DEFAULT_DEPTH }, player: "figur-a", placed: [], tools: {} };
  for (const setup of [room, own]) assert.deepEqual(decodeSetup(encodeSetup(setup), content), { setup, errors: [] });
  assert.match(encodeSetup(room), /buehne=studio(&|$)/);
  assert.match(encodeSetup(own), /buehne=_studio(&|$)/);
});
