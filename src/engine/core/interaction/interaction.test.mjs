// Tests der Interaktionsziele (FA-E-05 Hotspots, FA-E-06 Kontextmenü): Ziele finden, Menüeinträge als reine Funktion,
// Linksklick, Befehl `interact` (hinlaufen, dann Effekte), Abbruch durch neuen Befehl oder Raumwechsel und
// `command.busy`. Ohne Browser.
import test from "node:test";
import assert from "node:assert/strict";
import { room as roomSchema } from "../schema/room.ts";
import { createRuntime } from "../runtime/runtime.ts";
import { snapshotState } from "../runtime/state.ts";
import { createApproach } from "./approach.ts";
import { interact } from "./interact.ts";
import { displayName } from "./displayName.ts";
import { clickCommand, menuFor, VERB_LABELS } from "./menu.ts";
import { findTarget, VERBS } from "./targets.ts";

const say = (text) => ({ type: "say", text });
const set = (flag) => ({ type: "setFlag", flag });
const at = (x, y) => ({ x, y });

function content() {
  const def = {
    id: "r",
    walkable: { outer: [[100, 700], [1820, 700], [1820, 1060], [100, 1060]] },
    depth: { far: { y: 0, scale: 1 }, near: { y: 1080, scale: 1 } },
    spawns: { start: { x: 300, y: 950, facing: "right" } },
    hotspots: {
      "hotspot-kiste": { name: "Kiste", walkTo: at(600, 800), facing: "back", verbs: { look: [say("Eine Kiste.")], open: [set("kiste-offen")] } },
      "hotspot-fach": { name: "Fach", visibleIf: { flag: "fach-gefunden" }, walkTo: at(900, 750), verbs: { look: [say("Ein Fach.")] } },
      "hotspot-tuer": { name: "Tür", walkTo: at(1750, 880), exit: { room: "r", spawn: "start" }, verbs: { look: [say("Eine Tür.")] } },
    },
    items: [
      { item: "kugel", x: 1200, y: 800, walkTo: at(1150, 820) },
      { item: "stein", x: 500, y: 1000, walkTo: at(500, 1000), verbs: { use: [set("stein-benutzt")] } },
    ],
    characters: [
      { character: "figur-b", x: 1400, y: 980, facing: "left", walkTo: at(1300, 980), verbs: { look: [say("Figur B.")], talk: [set("geredet")] } },
    ],
  };
  return {
    game: { player: "figur-a", defaults: { look: "Nichts Besonderes." }, text: { minMs: 1500, msPerChar: 70 } },
    rooms: new Map([["r", { def, svg: "", file: "content/rooms/r/room.json" }]]),
    characters: new Map([
      ["figur-a", { def: { id: "figur-a", name: "Figur A", speed: 300, height: 300, textColor: "#ffffff" }, file: "" }],
      ["figur-b", { def: { id: "figur-b", name: "Figur B", speed: 300, height: 300, textColor: "#ffd84a" }, file: "" }],
    ]),
    // `stein` ohne item.json: Titel ist die ID, Ansehen sagt defaults.look.
    items: new Map([["kugel", { def: { id: "kugel", name: "Kugel", description: "Eine rote Kugel.", type: "quest", maxCount: 1 }, file: "" }]]),
    dialogs: new Map(), clocks: new Map(), rounds: new Map(), cutscenes: new Map(),
  };
}

const START = { room: "r", spawn: "start" };
const world = (flags = [], inventory = {}) => ({ room: "r", flags: new Set(flags), inventory: new Map(Object.entries(inventory)) });
const labels = (menu) => menu.entries.map((e) => e.label);

function setup() {
  const rt = createRuntime(content(), START);
  const log = [];
  rt.events.on("error", (e) => log.push(e.code));
  rt.events.on("flagChanged", (e) => log.push(`+${e.flag}`));
  return { rt, log };
}

/** Tickt in Schritten, bis die Figur steht. */
function walkUntilStill(rt, stepMs = 50) {
  for (let i = 0; i < 10_000 && rt.state.player.path.length > 0; i++) rt.tick(stepMs);
  assert.equal(rt.state.player.path.length, 0, "Figur steht nicht");
}

test("FA-E-06: Menüeinträge je Ziel: Ansehen, definierte Verben in Vertragsreihenfolge, Titel ist der Anzeigename", () => {
  const c = content();
  assert.deepEqual(labels(menuFor(c, world(), "hotspot-kiste")), ["Ansehen", "Öffnen"]);
  assert.equal(menuFor(c, world(), "hotspot-kiste").title, "Kiste");
  assert.deepEqual(labels(menuFor(c, world(), "figur-b")), ["Ansehen", "Reden"]);
  assert.equal(menuFor(c, world(), "figur-b").title, "Figur B");
  assert.deepEqual(labels(menuFor(c, world(), "kugel")), ["Ansehen", "Nehmen"], "Gegenstand ohne verbs: Vorgaben");
  assert.equal(menuFor(c, world(), "kugel").title, "Kugel", "name aus item.json");
  assert.equal(menuFor(c, world(), "stein").title, "stein", "ohne item.json: die ID");
  assert.deepEqual(labels(menuFor(c, world(), "stein")), ["Ansehen", "Benutzen"], "eigene verbs ohne look: Ansehen bleibt");
  assert.deepEqual(menuFor(c, world(), "hotspot-kiste").entries[1], { kind: "verb", verb: "open", label: "Öffnen" });
});

test("FA-E-06: bei nichtleerem Inventar „Gegenstand benutzen …“, bei Figuren „Geben …“, auch ohne passende Aktion", () => {
  const c = content();
  const full = world([], { wuerfel: 1 });
  assert.deepEqual(labels(menuFor(c, full, "hotspot-kiste")), ["Ansehen", "Öffnen", "Gegenstand benutzen …"]);
  assert.deepEqual(labels(menuFor(c, full, "kugel")), ["Ansehen", "Nehmen", "Gegenstand benutzen …"]);
  assert.deepEqual(labels(menuFor(c, full, "figur-b")), ["Ansehen", "Reden", "Geben …"]);
  assert.deepEqual(menuFor(c, full, "figur-b").entries.at(-1), { kind: "item", action: "give", label: "Geben …" });
  assert.deepEqual(labels(menuFor(c, world([], { wuerfel: 0 }), "hotspot-kiste")), ["Ansehen", "Öffnen"], "Anzahl 0 zählt nicht");
});

test("FA-E-05: Ziele nach ID, unsichtbare, aufgenommene und unbekannte Ziele haben kein Menü", () => {
  const c = content();
  assert.equal(findTarget(c, world(), "hotspot-kiste").kind, "hotspot");
  assert.equal(findTarget(c, world(), "figur-b").kind, "character");
  assert.equal(findTarget(c, world(), "kugel").kind, "item");
  assert.equal(menuFor(c, world(), "hotspot-fach"), undefined, "visibleIf nicht erfüllt");
  assert.equal(menuFor(c, world(["fach-gefunden"]), "hotspot-fach").title, "Fach");
  assert.equal(menuFor(c, world(["item.r.kugel.taken"]), "kugel"), undefined, "schon aufgenommen");
  assert.equal(menuFor(c, world(), "hotspot-gibts-nicht"), undefined);
  assert.equal(menuFor(c, world(), "figur-a"), undefined, "die Spielfigur ist kein Ziel");
});

test("FA-E-06: Ansehen ohne look-Eintrag sagt description aus item.json, Nehmen ohne verbs führt pickUp aus", () => {
  const { verbs } = findTarget(content(), world(), "kugel");
  assert.deepEqual(verbs.look, [say("Eine rote Kugel.")]);
  assert.deepEqual(verbs.take, [{ type: "pickUp", item: "kugel" }]);
  assert.deepEqual(findTarget(content(), world(), "stein").verbs.look, [say("Nichts Besonderes.")], "ohne item.json: defaults.look");
});

test("FA-E-06: VERBS deckt genau die Verben des Raum-Schemas ab, jedes hat eine Beschriftung", () => {
  const { hotspots, items, characters } = roomSchema.shape;
  const keys = (shape) => Object.keys(shape).sort();
  const expected = [...VERBS].sort();
  assert.deepEqual(keys(hotspots.unwrap().valueType.shape.verbs.shape), expected, "Hotspot");
  assert.deepEqual(keys(items.unwrap().element.shape.verbs.unwrap().shape), expected, "Gegenstand");
  assert.deepEqual(keys(characters.unwrap().element.shape.verbs.shape), expected, "Figur");
  assert.deepEqual(Object.keys(VERB_LABELS).sort(), expected);
});

test("FA-E-06: Linksklick auf ein Ziel läuft zu dessen walkTo, sonst zum Klickpunkt, auf einen Ausgang exit (FA-E-16)", () => {
  const c = content();
  assert.deepEqual(clickCommand(c, world(), "hotspot-kiste", [610, 650]), { type: "walkTo", point: [600, 800] });
  assert.deepEqual(clickCommand(c, world(), "figur-b", [1400, 900]), { type: "walkTo", point: [1300, 980] });
  assert.deepEqual(clickCommand(c, world(), undefined, [1500, 800]), { type: "walkTo", point: [1500, 800] });
  assert.deepEqual(clickCommand(c, world(), "hotspot-fach", [900, 600]), { type: "walkTo", point: [900, 600] }, "unsichtbar");
  assert.deepEqual(clickCommand(c, world(), "hotspot-tuer", [1760, 600]), { type: "exit", target: "hotspot-tuer" }, "Ausgang: FA-E-16");
});

test("FA-E-06: interact läuft zuerst zum walkTo-Punkt, erst bei Ankunft laufen die Effekte, Blickrichtung des Hotspots", () => {
  const { rt, log } = setup();
  const moved = [];
  rt.events.on("actorMoved", (e) => moved.push(e));
  assert.deepEqual(rt.dispatch({ type: "interact", target: "hotspot-kiste", verb: "open" }), { ok: true });
  assert.ok(rt.state.player.path.length > 0, "Figur läuft los");
  assert.equal(rt.busy, false, "Anlaufweg zählt nicht als busy");
  rt.tick(100);
  assert.deepEqual(log, [], "unterwegs noch keine Effekte");
  walkUntilStill(rt);
  assert.deepEqual([rt.state.player.x, rt.state.player.y], [600, 800]);
  assert.deepEqual(log, ["+kiste-offen"]);
  assert.equal(rt.state.player.facing, "back");
  assert.deepEqual(moved.at(-1), { actor: "player", x: 600, y: 800, facing: "back", moving: false });
  rt.tick(1000);
  assert.deepEqual(log, ["+kiste-offen"], "die Aktion läuft genau einmal");
});

test("FA-E-06: steht die Figur schon am walkTo-Punkt, laufen die Effekte sofort, ohne tick", () => {
  const { rt, log } = setup();
  rt.dispatch({ type: "interact", target: "figur-b", verb: "talk" });
  walkUntilStill(rt);
  log.length = 0;
  rt.dispatch({ type: "interact", target: "figur-b", verb: "talk" });
  assert.deepEqual(log, [], "geredet ist schon gesetzt, kein neuer Wechsel");
  rt.setFlag("geredet", false);
  log.length = 0;
  assert.deepEqual(rt.dispatch({ type: "interact", target: "figur-b", verb: "talk" }), { ok: true });
  assert.deepEqual(log, ["+geredet"]);
});

test("FA-E-06: interact startet genau die Effektliste des Verbs, Ansehen ohne Eintrag mit description", () => {
  const c = content();
  const state = createRuntime(c, START).state;
  const started = [];
  const approach = createApproach({ content: c, state, face: () => {} });
  const ctx = { content: c, state, approach, runEffects: (list) => started.push(list) };
  state.player.x = 1150;
  state.player.y = 820;
  assert.deepEqual(interact(ctx, { target: "kugel", verb: "look" }), { ok: true });
  assert.deepEqual(started, [[say("Eine rote Kugel.")]]);
  state.player.x = 600;
  state.player.y = 800;
  interact(ctx, { target: "hotspot-kiste", verb: "look" });
  assert.deepEqual(started.at(-1), [say("Eine Kiste.")]);
});

test("FA-E-06: unbekanntes Ziel, unsichtbares Ziel und fehlendes Verb liefern Fehlercodes, die Figur bleibt stehen", () => {
  const { rt, log } = setup();
  const before = snapshotState(rt.state);
  const code = (cmd) => {
    const r = rt.dispatch({ type: "interact", ...cmd });
    return r.ok ? "ok" : r.error.code;
  };
  assert.equal(code({ target: "hotspot-gibts-nicht", verb: "look" }), "command.target-unknown");
  assert.equal(code({ target: "hotspot-fach", verb: "look" }), "command.target-unknown");
  assert.equal(code({ target: "hotspot-kiste", verb: "talk" }), "command.verb-unknown");
  assert.equal(code({ target: "kugel", verb: "use" }), "command.verb-unknown");
  assert.equal(code({ target: "hotspot-kiste", verb: "fliegen" }), "command.invalid");
  assert.deepEqual(snapshotState(rt.state), before);
  assert.deepEqual(log, ["command.target-unknown", "command.target-unknown", "command.verb-unknown", "command.verb-unknown", "command.invalid"]);
});

test("FA-E-06: ein neuer Befehl auf dem Anlaufweg verwirft die vorgemerkte Aktion", () => {
  const { rt, log } = setup();
  rt.dispatch({ type: "interact", target: "hotspot-kiste", verb: "open" });
  rt.tick(200);
  assert.deepEqual(rt.dispatch({ type: "walkTo", point: [600, 800] }), { ok: true }, "auf dem Anlaufweg nimmt der Kern Befehle an");
  walkUntilStill(rt);
  assert.deepEqual([rt.state.player.x, rt.state.player.y], [600, 800]);
  assert.deepEqual(log, [], "trotz Ankunft am selben Punkt keine Effekte");

  rt.dispatch({ type: "interact", target: "hotspot-kiste", verb: "open" });
  assert.deepEqual(log, ["+kiste-offen"], "schon dort: sofort");
  rt.dispatch({ type: "interact", target: "figur-b", verb: "talk" });
  rt.tick(100);
  rt.dispatch({ type: "interact", target: "stein", verb: "use" });
  walkUntilStill(rt);
  assert.deepEqual(log, ["+kiste-offen", "+stein-benutzt"], "das zweite interact ersetzt das erste");
});

test("FA-E-06: solange ein Skript läuft, lehnt dispatch Befehle mit command.busy ab, danach wieder angenommen", () => {
  const { rt, log } = setup();
  rt.runEffects([{ type: "wait", ms: 500 }, set("fertig")]);
  assert.equal(rt.busy, true);
  const walk = rt.dispatch({ type: "walkTo", point: [1500, 800] });
  assert.equal(!walk.ok && walk.error.code, "command.busy");
  const act = rt.dispatch({ type: "interact", target: "hotspot-kiste", verb: "open" });
  assert.equal(!act.ok && act.error.code, "command.busy");
  assert.deepEqual(rt.state.player.path, [], "abgelehnt heißt: die Figur läuft nicht los");
  const invalid = rt.dispatch({ type: "fliegen" });
  assert.equal(!invalid.ok && invalid.error.code, "command.invalid", "ungültig bleibt ungültig");
  rt.tick(500);
  assert.equal(rt.busy, false);
  assert.deepEqual(rt.dispatch({ type: "walkTo", point: [1500, 800] }), { ok: true });
  assert.deepEqual(log, ["command.busy", "command.busy", "command.invalid", "+fertig"]);
});

test("FA-E-06: ein Skript, das bei Ankunft startet, macht busy, bis es fertig ist", () => {
  const c = content();
  c.rooms.get("r").def.hotspots["hotspot-kiste"].verbs.use = [{ type: "wait", ms: 300 }, set("benutzt")];
  const rt = createRuntime(c, START);
  rt.dispatch({ type: "interact", target: "hotspot-kiste", verb: "use" });
  walkUntilStill(rt);
  assert.equal(rt.busy, true);
  assert.equal(rt.dispatch({ type: "walkTo", point: [300, 950] }).ok, false);
  rt.tick(300);
  assert.equal(rt.busy, false);
  assert.ok(rt.state.flags.has("benutzt"));
});

test("FA-E-06: skip ist während eines Skripts erlaubt und lässt eine vorgemerkte Aktion stehen", () => {
  const { rt, log } = setup();
  rt.runEffects([say("Moment.")]);
  assert.equal(rt.busy, true);
  assert.deepEqual(rt.dispatch({ type: "skip" }), { ok: true });
  assert.equal(rt.busy, false);
  rt.dispatch({ type: "interact", target: "hotspot-kiste", verb: "open" });
  rt.tick(100);
  assert.deepEqual(rt.dispatch({ type: "skip" }), { ok: true }, "ohne Sprechtext passiert nichts");
  walkUntilStill(rt);
  assert.deepEqual(log, ["+kiste-offen"]);
});

test("FA-E-06: ein Raumwechsel (roomEntered) verwirft die vorgemerkte Aktion", () => {
  const { rt, log } = setup();
  rt.dispatch({ type: "interact", target: "hotspot-kiste", verb: "open" });
  rt.tick(100);
  rt.events.emit("roomEntered", { room: "r" }); // wie nach changeRoom (FA-E-16)
  walkUntilStill(rt);
  assert.deepEqual([rt.state.player.x, rt.state.player.y], [600, 800], "die Figur läuft weiter");
  assert.deepEqual(log, [], "keine Aktion aus dem alten Raum");
});

test("FA-E-06: ein say bei Ankunft meldet talk im selben Tick, ohne idle dazwischen", () => {
  const rt = createRuntime(content(), START);
  const activities = [];
  rt.events.on("actorActivityChanged", (e) => e.actor === "player" && activities.push(e.activity));
  rt.dispatch({ type: "interact", target: "hotspot-kiste", verb: "look" });
  assert.deepEqual(activities, ["walk"]);
  while (rt.state.player.path.length > 0) rt.tick(50);
  assert.deepEqual(activities, ["walk", "talk"], "Ankunft und Sprechbeginn im selben Tick");
  assert.equal(rt.state.speech?.text, "Eine Kiste.");
});

test("FA-E-22: das Spielende verwirft die vorgemerkte Aktion, obwohl endGame den Weg leert", () => {
  const rt = createRuntime(content(), START);
  const facings = [];
  rt.events.on("actorMoved", (e) => facings.push(e.facing));
  rt.dispatch({ type: "interact", target: "hotspot-kiste", verb: "open" });
  rt.runEffects([{ type: "wait", ms: 100 }, { type: "endGame" }]);
  rt.tick(200); // Weg läuft, dann endet das Spiel im selben Tick
  assert.equal(rt.state.ended, true);
  assert.deepEqual(rt.state.player.path, [], "endGame leert den Weg, das sähe wie eine Ankunft aus");
  assert.ok(!facings.includes("back"), `keine Drehung zur Kiste: ${facings}`);
  assert.equal(rt.state.flags.has("kiste-offen"), false);
});

test("FA-E-48: Name vor und nach dem Kennenlernen, im Menü und in jeder anderen Anzeige derselbe", () => {
  const c = content(), { def } = c.characters.get("figur-b");
  def.unknown = { name: "Blei", until: { flag: "vorgestellt" } };
  const names = (flags) => [findTarget(c, world(flags), "figur-b").name, menuFor(c, world(flags), "figur-b").title, displayName(c, "figur-b", world(flags))];
  assert.deepEqual(names([]), ["Blei", "Blei", "Blei"]);
  assert.deepEqual(names(["vorgestellt"]), ["Figur B", "Figur B", "Figur B"]);
  assert.equal(displayName(c, "figur-a", world()), "Figur A", "ohne unknown immer der Name");
  assert.equal(displayName(c, "niemand", world()), "niemand");
});
