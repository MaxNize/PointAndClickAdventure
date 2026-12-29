// Tests für FA-DEV-13 (Dialog starten) im Kern: `runtime.startDialogAt` startet einen Dialog an einem Knoten, unbekannter
// Dialog oder Knoten liefert `content.ref-missing`. Das Akzeptanzkriterium (angezeigter Knoten, sichtbarer Fehlercode)
// prüft e2e/dialog-start.spec.ts. Ohne Browser, deterministisch mit `tick`.
import test from "node:test";
import assert from "node:assert/strict";
import { createRuntime } from "../runtime/runtime.ts";
import { snapshotState } from "../runtime/state.ts";

const line = (speaker, text) => ({ speaker, text });
const DIALOG = {
  schemaVersion: 1,
  id: "test-dialog",
  start: "hallo",
  nodes: {
    hallo: { lines: [line("figur-b", "Hallo.")], options: [{ id: "frage", text: "Frage?", next: "kiste" }] },
    kiste: { lines: [line("figur-b", "Ein Würfel.")], effects: [{ type: "setFlag", flag: "kiste-gehoert" }], options: [{ id: "danke", text: "Danke.", end: true }] },
  },
};

function setup(onEnter) {
  const def = {
    id: "r",
    walkable: { outer: [[100, 700], [1820, 700], [1820, 1060], [100, 1060]] },
    depth: { far: { y: 700, scale: 1 }, near: { y: 1060, scale: 1 } },
    spawns: { start: { x: 300, y: 1000, facing: "right" } },
    characters: [{ character: "figur-b", x: 1400, y: 980, facing: "left" }],
    ...(onEnter ? { onEnter } : {}),
  };
  const character = (id) => [id, { def: { id, name: id, speed: 300, height: 300, textColor: "#ffffff" }, file: "" }];
  const rt = createRuntime({
    game: { player: "figur-a", text: { minMs: 1000, msPerChar: 10 } },
    rooms: new Map([["r", { def, svg: "", file: "content/rooms/r/room.json" }]]),
    characters: new Map([character("figur-a"), character("figur-b")]),
    items: new Map(),
    dialogs: new Map([[DIALOG.id, DIALOG]]),
    clocks: new Map(), rounds: new Map(), cutscenes: new Map(),
  }, { room: "r", spawn: "start" });
  const log = [];
  rt.events.on("dialogOpened", (e) => log.push(`open ${e.dialog} ${e.node}`));
  rt.events.on("say", (e) => log.push(`say ${e.text}`));
  rt.events.on("flagChanged", (e) => log.push(`+${e.flag}`));
  rt.events.on("error", (e) => log.push(e.code));
  return { rt, log };
}

test("FA-DEV-13: startDialogAt startet am angegebenen Knoten, ohne Knoten am Startknoten", () => {
  const { rt, log } = setup();
  assert.deepEqual(rt.startDialogAt("test-dialog", "kiste"), { ok: true });
  assert.equal(rt.state.dialog?.node, "kiste");
  rt.tick(10_000);
  assert.deepEqual(log, ["open test-dialog kiste", "say Ein Würfel.", "+kiste-gehoert"]);
  assert.deepEqual(rt.state.dialog.options.map((o) => o.id), ["danke"]);
  assert.deepEqual(rt.dispatch({ type: "choose", option: "danke" }), { ok: true });
  assert.equal(rt.state.dialog, undefined);

  const other = setup();
  assert.deepEqual(other.rt.startDialogAt("test-dialog"), { ok: true });
  assert.equal(other.rt.state.dialog?.node, "hallo");
});

test("FA-DEV-13: unbekannter Dialog oder Knoten liefert und meldet content.ref-missing, nichts startet", () => {
  for (const [dialog, node] of [["gibt-es-nicht", undefined], ["gibt-es-nicht", "kiste"], ["test-dialog", "gibt-es-nicht"]]) {
    const { rt, log } = setup();
    const before = snapshotState(rt.state);
    const result = rt.startDialogAt(dialog, node);
    assert.equal(result.ok, false);
    assert.equal(result.error.code, "content.ref-missing", result.error.message);
    assert.deepEqual(log, ["content.ref-missing"]);
    assert.equal(rt.state.dialog, undefined);
    assert.equal(rt.busy, false);
    assert.deepEqual(snapshotState(rt.state), before);
  }
});

test("FA-DEV-13: läuft schon ein Skript (onEnter), öffnet sich der Dialog danach", () => {
  const { rt, log } = setup([{ type: "say", text: "Willkommen." }, { type: "setFlag", flag: "betreten" }]);
  rt.start();
  assert.deepEqual(rt.startDialogAt("test-dialog", "kiste"), { ok: true });
  assert.equal(rt.state.dialog, undefined, "wartet auf onEnter");
  rt.tick(10_000);
  assert.ok(log.indexOf("+betreten") < log.indexOf("open test-dialog kiste"), log.join(", "));
});

test("FA-DEV-13: nach dem Spielende lehnt startDialogAt mit game.ended ab wie andere Befehle", () => {
  const { rt, log } = setup();
  rt.runEffects([{ type: "endGame" }]);
  assert.equal(rt.startDialogAt("test-dialog", "kiste").error?.code, "game.ended");
  assert.deepEqual(log, ["game.ended"]);
  assert.equal(rt.state.dialog, undefined);
});
