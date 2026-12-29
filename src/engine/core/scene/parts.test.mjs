// Tests der Raumteile (FA-E-23). Anforderung: Das System muss jedes Raumteil mit `visibleIf` nur anzeigen, solange
// seine Bedingung erfüllt ist. Geprüft ohne Browser: Sichtbarkeit je Zustand und die Meldungen der Laufzeit.
import test from "node:test";
import assert from "node:assert/strict";
import { createRuntime } from "../runtime/runtime.ts";
import { partChanges, partVisibility, runningAnimations } from "./parts.ts";

const PARTS = {
  zu: { visibleIf: { not: { flag: "offen" } } },
  auf: { visibleIf: { flag: "offen" } },
  beides: { visibleIf: { all: [{ flag: "offen" }, { flag: "licht" }] } },
  eines: { visibleIf: { any: [{ flag: "offen" }, { hasItem: "kerze" }] } },
};

const world = (flags = [], inventory = {}) => ({ flags: new Set(flags), inventory: new Map(Object.entries(inventory)) });
const visible = (state) => Object.fromEntries(partVisibility({ parts: PARTS }, state));

test("FA-E-23: ohne Flags sind nur Teile mit erfüllter Bedingung sichtbar (not)", () => {
  assert.deepEqual(visible(world()), { zu: true, auf: false, beides: false, eines: false });
});

test("FA-E-23: mit gesetztem Flag wechseln flag- und not-Teile", () => {
  assert.deepEqual(visible(world(["offen"])), { zu: false, auf: true, beides: false, eines: true });
});

test("FA-E-23: all ist erst sichtbar, wenn alle Bedingungen erfüllt sind", () => {
  assert.equal(visible(world(["licht"])).beides, false);
  assert.equal(visible(world(["offen", "licht"])).beides, true);
});

test("FA-E-23: any ist sichtbar, sobald eine Bedingung erfüllt ist", () => {
  assert.equal(visible(world([], { kerze: 1 })).eines, true);
  assert.equal(visible(world([], { kerze: 0 })).eines, false);
});

test("FA-E-23: Teile ohne Eintrag in parts fehlen, ein Raum ohne parts liefert nichts", () => {
  assert.equal(partVisibility({}, world()).size, 0);
  assert.equal(partVisibility({ parts: PARTS }, world()).has("flamme"), false);
});

test("FA-E-23: partChanges meldet nur Teile, deren Sichtbarkeit wechselt", () => {
  const before = partVisibility({ parts: PARTS }, world());
  const after = partVisibility({ parts: PARTS }, world(["offen"]));
  assert.deepEqual(partChanges(before, after), [
    { part: "zu", visible: false },
    { part: "auf", visible: true },
    { part: "eines", visible: true },
  ]);
  assert.deepEqual(partChanges(after, after), []);
});

function contentWithParts(parts) {
  const def = {
    id: "r",
    walkable: { outer: [[0, 0], [1000, 0], [1000, 1000], [0, 1000]] },
    depth: { far: { y: 0, scale: 1 }, near: { y: 1080, scale: 1 } },
    spawns: { start: { x: 500, y: 500, facing: "front" } },
    parts,
  };
  return {
    game: { player: "figur-a" },
    rooms: new Map([["r", { def, svg: "", file: "content/rooms/r/room.json" }]]),
    characters: new Map([["figur-a", { def: { id: "figur-a", speed: 300 }, file: "" }]]),
    items: new Map(), dialogs: new Map(), clocks: new Map(), rounds: new Map(), cutscenes: new Map(),
  };
}

function runtimeWithParts() {
  const rt = createRuntime(contentWithParts(PARTS), { room: "r", spawn: "start" });
  const seen = [];
  rt.events.on("partVisibilityChanged", (e) => seen.push(e));
  return { rt, seen };
}

test("FA-E-23: setFlag setzt das Flag und meldet partVisibilityChanged je wechselndem Teil", () => {
  const { rt, seen } = runtimeWithParts();
  rt.setFlag("offen");
  assert.equal(rt.state.flags.has("offen"), true);
  assert.deepEqual(seen, [
    { part: "zu", visible: false },
    { part: "auf", visible: true },
    { part: "eines", visible: true },
  ]);
});

test("FA-E-23: erneutes Setzen meldet nichts, Löschen meldet den Rückwechsel", () => {
  const { rt, seen } = runtimeWithParts();
  rt.setFlag("offen");
  seen.length = 0;
  rt.setFlag("offen");
  assert.deepEqual(seen, []);
  rt.setFlag("offen", false);
  assert.equal(rt.state.flags.has("offen"), false);
  assert.deepEqual(seen, [
    { part: "zu", visible: true },
    { part: "auf", visible: false },
    { part: "eines", visible: false },
  ]);
});

test("FA-E-23: ein Flag ohne Einfluss auf Teile meldet nichts", () => {
  const { rt, seen } = runtimeWithParts();
  rt.setFlag("licht");
  assert.equal(rt.state.flags.has("licht"), true);
  assert.deepEqual(seen, []);
});

test("FA-E-23: nach replaceContent meldet setFlag die Sichtbarkeit nach den neuen parts (FA-DEV-08)", () => {
  const { rt, seen } = runtimeWithParts();
  rt.replaceContent(contentWithParts({ neu: { visibleIf: { flag: "licht" } } }));
  rt.setFlag("offen");
  assert.deepEqual(seen, [], "Teile aus dem alten Inhalt melden nichts mehr");
  rt.setFlag("licht");
  assert.deepEqual(seen, [{ part: "neu", visible: true }]);
});

// FA-E-24 Raumanimation: Das System muss jede Raumanimation in Schleife abspielen, solange ihr Teil sichtbar ist.
const ANIMATIONS = [
  { part: "flamme", duration: 1, keyframes: [{ t: 0, y: 0 }] },
  { part: "zu", duration: 1, keyframes: [{ t: 0, y: 0 }] },
  { part: "auf", duration: 1, keyframes: [{ t: 0, y: 0 }] },
];
const running = (state, animations = ANIMATIONS) => runningAnimations({ parts: PARTS, animations }, state);

test("FA-E-24: Animationen auf Teilen ohne Eintrag in parts laufen immer, auf ausgeblendeten Teilen nie", () => {
  assert.deepEqual(running(world()), [0, 1]);
  assert.deepEqual(running(world(["offen"])), [0, 2]);
});

test("FA-E-24: ohne animations läuft nichts, auch nicht ohne parts", () => {
  assert.deepEqual(runningAnimations({ parts: PARTS }, world()), []);
  assert.deepEqual(runningAnimations({ animations: ANIMATIONS.slice(0, 1) }, world()), [0]);
});

test("FA-E-24: je Teil läuft höchstens eine Animation, die erste in animations", () => {
  const doppelt = [...ANIMATIONS, { ...ANIMATIONS[0], duration: 2 }, { ...ANIMATIONS[1], duration: 2 }];
  assert.deepEqual(running(world(), doppelt), [0, 1]);
  assert.deepEqual(running(world(["offen"]), doppelt), [0, 2]);
});
