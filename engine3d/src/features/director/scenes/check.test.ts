// Prüfregeln für szenen.json (FA-E-41): je Fehlercode eine fehlerhafte Szene, und genau dieser Code.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import type { ContentIndex } from "@engine/core/content/load.ts";
import { ROOT } from "../../../../tools/lib/alias.mjs";
import { GAMES } from "../../../../tools/lib/games.mjs";
import { loadGame } from "../../../world/loadGame.ts";
import { composeRooms } from "../../../world/room3d.ts";
import { give } from "../../../world/sceneSchema.ts";
import { checkScenes, type SceneCheckOptions } from "./check.ts";
import { liveShots, paces } from "./checkCalm.ts";
import { placeAt } from "./plays/walk.ts";
import { flowsOf } from "./flow.ts";

const say = (speaker: string, text = "Zwanzig Zeichen hier.") => ({ type: "say", speaker, text }), wait = (ms: number) => ({ type: "wait", ms }), flag = (name: string) => ({ type: "setFlag", flag: name });
const p = (t: number, x: number, z: number) => ({ t, position: [x, 1.5, z], target: [2, 1.2, 0], fov: 30 });
const near = { path: [p(0, 2.2, 5.4)] };
type Json = Record<string, unknown>;
/** Einträge der Mutter in room.json, ohne Angabe ein einziger */
const mother = (places: object[] = [{ x: 600, y: 300, visibleIf: { not: { flag: "mutter.weg" } } }]) => places.map((place) => ({ character: "mutter", walkTo: { x: 600, y: 450 }, ...place }));
/** Eine Stube mit Mutter und Spielfigur. `gruss`: Sequenz von 6 s, `nebenbei`: setzt das Flag `a` und gibt die Brosche, `ende`: Gespräch, nach dem das Spiel endet, `frage`: Gespräch mit Auswahl */
function check({ scenes = {}, gives = {}, more = {}, effects = {}, others = {} as { cutscenes?: object; dialogs?: object; places?: object[]; counters?: object; scales?: object; clocks?: object; boards?: object; rounds?: object; epilogs?: object }, steps = [wait(3000), say("mutter"), wait(1500)] as object[], endWait = 9600, after = [] as object[], options = {} as SceneCheckOptions }) {
  const cutscenes = { gruss: { steps }, zweite: { steps: [{ type: "startDialog", dialog: "frage" }, wait(1000)] }, nebenbei: { steps: [flag("a"), { type: "addItem", item: "brosche" }] }, ...others.cutscenes };
  const dialogs = {
    ende: { start: "a", nodes: { a: { lines: [{ speaker: "mutter", text: "Mit Splittern schaffst du alles!" }], effects: [flag("prolog.ende"), wait(endWait), { type: "endGame" }] } } },
    frage: { start: "a", nodes: { a: { lines: [{ speaker: "player", text: "Und?" }], options: [{ id: "ja", text: "Ja", next: "b" }, { id: "nein", text: "Nein", end: true }] }, b: { lines: [{ speaker: "mutter", text: "Eins" }, { speaker: "mutter", text: "Zwei" }] } } },
    ...others.dialogs,
  };
  const def = { spawns: { start: { x: 400, y: 400, facing: "front" } }, characters: mother(others.places), onEnter: [{ type: "startCutscene", cutscene: "gruss" }, ...after] };
  const map = (o: object) => new Map(Object.entries(o)), content = { rooms: map({ stube: { def, file: "" } }), boards: map({ ...others.boards }), rounds: map({ ...others.rounds }), epilogs: map({ ...others.epilogs }), timings: new Map(), cutscenes: map(cutscenes), dialogs: map(dialogs), items: new Map(), recipes: new Map(), counters: map({ ...others.counters }), clocks: map({ ...others.clocks }), scales: map({ ...others.scales }), characters: new Map(), game: { player: "vita", text: { minMs: 1500, msPerChar: 70 } } } as unknown as ContentIndex;
  const { rooms, issues } = composeRooms({
    "world3d/stube/base.json": { schemaVersion: 1, id: "stube", passages: { keller: { how: "schnitt" } }, frame: { position: [0, 0, 0], rotationY: 0, height: 3 }, assets: [{ id: "kiste" }, { id: "tuer" }], doors: { "hotspot-tuer": { asset: "tuer", leaf: 90 } }, cameras: { standard: { position: [2, 1.8, 7], target: [2, 1.2, 0], fov: 32 }, nah: { position: [2.2, 1.5, 5.6], target: [2, 1.2, 0], fov: 30 } }, ...more },
    "world3d/stube/szenen.json": { schemaVersion: 1, scenes, gives }, "world3d/stube/effekte.json": { schemaVersion: 1, ...effects },
  });
  assert.deepEqual(issues, []);
  return checkScenes(rooms, content, options).map((i) => ({ code: i.code, file: i.file, path: i.path, message: i.message, level: i.level }));
}
const gruss = (more: Json) => ({ scenes: { gruss: { on: "cutscene", back: 3, shots: [near], ...more } } });
const only = (found: ReturnType<typeof check>, code: string, path: string, message?: RegExp) => {
  assert.deepEqual(found.map((i) => [i.code, i.path]), [[code, path]], JSON.stringify(found));
  if (message) assert.match(found[0]!.message, message);
};
const walks = (points: number[][], go = [[0, 3]]) => ({ do: "figure", who: "mutter", points, speed: 1, go });

/** Gespräch mit einem Satz der Mutter von `sec` Sekunden, danach `effects` */
const talk = (sec: number, ...effects: object[]) => ({ start: "a", nodes: { a: { lines: [{ speaker: "mutter", text: "x".repeat((sec * 1000) / 70) }], effects } } });

test("FA-E-41: „turn“ nennt eine Marke, die es gibt, und ist fertig, bevor die Szene endet", () => {
  const turning = (turn: object) => check(gruss({ plays: [{ do: "figure", who: "player", points: [[2, 2]], turn }] }));
  only(turning({ mark: "nie", keys: [[0, 0]] }), "scene.mark-missing", "scenes.gruss.plays[0].turn.mark");
  only(turning([[0, 0], [500, 40]]), "scene.too-long", "scenes.gruss.plays[0].turn");
});

test("FA-E-41: eine vollständige Szene hat keine Funde", () => {
  const blocks = { licht: { room: "stube", story: "FA-E-41", curves: { hell: { min: 0, max: 1, rest: 0 } } } };
  assert.deepEqual(check({
    ...gruss({
      marks: { satz: { when: { says: "mutter" } }, blitz: { mark: "satz", after: 0.5 } }, shots: [near, { mark: "satz", path: "nah" }, { mark: "blitz", after: 0.5, path: "standard" }], look: { letterbox: [[0, 0], [2, 1]] },
      plays: [{ do: "text", lines: ["Eins"], at: [1], until: 4 }, { do: "door", door: "tuer", open: [[0, 0], [2, 1], [4, 0]] }, walks([[1, 1.5], [3, 1.5]]), { do: "own", block: "licht", curves: { hell: { mark: "blitz", keys: [[0, 0], [1, 1]] } } }],
    }),
    steps: [wait(3000), say("mutter"), wait(2900)], gives: { box: { asset: "box", from: "mutter", to: "player", hands: "beide", given: { flag: "szene.gruss.blitz" } } }, options: { blocks, nodes: new Map([["box", []]]), clips: new Map([["mutter", ["winken"]]]) },
  }), []);
});

test("FA-E-41: scene.unknown nennt, was es stattdessen gibt", () => {
  only(check({ scenes: { grus: { on: "cutscene", shots: [near] } } }), "scene.unknown", "scenes.grus", /Meintest du „gruss“/);
  only(check({ scenes: { ende: { on: "cutscene", shots: [near] } } }), "scene.unknown", "scenes.ende", /„on“ ist hier „dialog“/);
  only(check(gruss({ marks: { a: { when: { runs: "zweit" } } } })), "scene.unknown", "scenes.gruss.marks.a.when.runs", /Meintest du „zweite“/);
});

test("FA-E-41: scene.nested, auch über ein Gespräch ohne eigene Szene", () => {
  only(check({ scenes: { ...gruss({}).scenes, ende: { on: "dialog", back: 3, shots: [near] } }, steps: [{ type: "startDialog", dialog: "ende" }] }), "scene.nested", "scenes.gruss", /startet „ende“/);
});

test("FA-E-41: scene.nested auch für ein Gespräch, bis es beim Raumwechsel schließt", () => {
  const scenes = { ...gruss({}).scenes, plausch: { on: "dialog", back: 3, shots: [near] } }, start = { type: "startCutscene", cutscene: "gruss" }, dialogs = (...effects: object[]) => ({ others: { dialogs: { plausch: talk(1.4, ...effects) } } });
  only(check({ scenes, ...dialogs(start) }), "scene.nested", "scenes.plausch", /das Gespräch startet „gruss“/);
  assert.deepEqual(check({ scenes, ...dialogs({ type: "changeRoom", room: "keller", spawn: "x" }, start) }), []);
});

test("FA-E-41: ein Zweig, dem der Ablauf selbst widerspricht, kommt nicht vor", () => {
  const scenes = { ...gruss({}).scenes, ende: { on: "dialog", back: 3, shots: [near] } }, start = { type: "startDialog", dialog: "ende" }, branch = (cond: object, first: object) => check({ scenes, steps: [first, { type: "if", cond, then: [start] }, wait(6000)] }).map((i) => i.code);
  assert.deepEqual(branch({ not: { flag: "a" } }, flag("a")), []);
  assert.deepEqual(branch({ all: [{ flag: "a" }, { hasItem: "b" }] }, { type: "clearFlag", flag: "a" }), []);
  assert.deepEqual(branch({ flag: "a" }, flag("a")), ["scene.nested"]);
  assert.deepEqual(branch({ flag: "b" }, flag("a")), ["scene.nested"], "b kann schon vorher gelten");
});

test("FA-E-46: eine Antwort, die der Ablauf selbst sperrt, wählt niemand", () => {
  const scenes = { ...gruss({}).scenes, ende: { on: "dialog", back: 3, shots: [near] } };
  const ask = { start: "a", nodes: { a: { lines: [{ speaker: "player", text: "Und?" }], options: [{ id: "ja", text: "Ja", lockedIf: { flag: "zu" }, effects: [{ type: "startCutscene", cutscene: "gruss" }], end: true }, { id: "nein", text: "Nein", end: true }] } } };
  const codes = (first: object) => check({ scenes: { ...scenes, wahl: { on: "dialog", back: 3, shots: [near] } }, others: { dialogs: { wahl: { ...ask, nodes: { a: { ...ask.nodes.a, effects: [first] } } } } } }).map((i) => i.code);
  assert.deepEqual(codes({ type: "clearFlag", flag: "zu" }), ["scene.nested"]);
  assert.deepEqual(codes(flag("zu")), []);
});

test("FA-E-41: scene.never, wenn nichts die Marke auslöst", () => {
  const marks = (when: object) => ({ a: { when } }), at = (when: object, more: Partial<Parameters<typeof check>[0]> = {}) => check({ ...gruss({ marks: marks(when) }), steps: [wait(3000), flag("tor.auf"), wait(3000)], ...more });
  only(at({ flag: "tor.auv" }), "scene.never", "scenes.gruss.marks.a.when", /nie erreicht\. Meintest du „tor\.auf“/);
  only(at({ all: [{ flag: "tor.auf" }, { hasItem: "seil" }] }), "scene.never", "scenes.gruss.marks.a.when");
  only(at({ runs: "zweite" }), "scene.never", "scenes.gruss.marks.a.when.runs");
  for (const when of [{ flag: "tor.auf" }, { not: { flag: "x" } }, { flag: "prolog.ende" }, { all: [{ flag: "tor.auf" }, { flag: "prolog.ende" }] }, { runs: "gruss" }]) assert.deepEqual(at(when), [], JSON.stringify(when));
  // `rahmen` startet die Sequenz, läuft also daneben.
  assert.deepEqual(at({ runs: "rahmen" }, { others: { cutscenes: { rahmen: { steps: [{ type: "startCutscene", cutscene: "gruss" }] } } } }), []);
  const [open, ...rest] = check({ scenes: { frage: { on: "dialog", back: 3, shots: [near], marks: marks({ flag: "tor.auv" }) } } });
  assert.deepEqual([open!.code, open!.level, rest], ["scene.never", "open", []], "mit Auswahl steht der Ablauf nicht fest");
});

test("FA-E-41: scene.camera-missing und scene.target-missing", () => {
  only(check(gruss({ shots: [{ path: "nahh" }] })), "scene.camera-missing", "scenes.gruss.shots[0].path", /Meintest du „nah“/);
  only(check(gruss({ plays: [{ do: "door", door: "tor", open: [[0, 0]] }] })), "scene.target-missing", "scenes.gruss.plays[0].door");
  only(check({ ...gruss({ plays: [{ do: "figure", who: "mutter", points: [[3, 1.5]], clips: [["winke", 1, 2]] }] }), options: { clips: new Map([["mutter", ["winken"]]]) } }), "scene.target-missing", "scenes.gruss.plays[0].clips[0]", /Meintest du „winken“/);
  const [box] = check({ gives: { box: { asset: "box", from: "mutter", to: "player", hands: "beide", given: { flag: "a" } } }, options: { nodes: new Map() } });
  assert.deepEqual([box!.code, box!.level], ["scene.target-missing", "open"], "ein Modell darf noch fehlen");
});

test("FA-E-41: scene.figure-missing und scene.speaker-missing", () => {
  only(check(gruss({ plays: [{ do: "figure", who: "player", points: [[2, 2]], faces: "vater" }] })), "scene.figure-missing", "scenes.gruss.plays[0].faces");
  only(check({ gives: { box: { asset: "box", from: "vita", to: "player", hands: "links", given: { flag: "a" } } } }), "scene.figure-missing", "gives.box.from");
  only(check(gruss({ marks: { a: { when: { says: "mutter", nth: 2 } } } })), "scene.speaker-missing", "scenes.gruss.marks.a.when.nth", /höchstens 1 Sätze/);
  // Im Zweig „ja“ sagt sie zwei.
  assert.deepEqual(check({ scenes: { frage: { on: "dialog", back: 3, shots: [near], marks: { a: { when: { says: "mutter", nth: 2 } } } } } }), []);
});

test("FA-E-41: scene.mark-missing für Marken in der Szene und für Flags irgendwo im Raum", () => {
  only(check(gruss({ marks: { satz: 2 }, look: { exposure: { mark: "saz", keys: [[0, 1]] } } })), "scene.mark-missing", "scenes.gruss.look.exposure.mark", /Meintest du „satz“/);
  only(check({ ...gruss({ marks: { satz: 2 } }), more: { signals: { glas: { when: { all: [{ flag: "szene.gruss.sats" }, { flag: "szene.gruss" }] }, drives: [{ do: "light", light: "l" }] } } } }), "scene.mark-missing", "signals.glas.when.all[0]", /„szene\.gruss\.sats“/);
});

test("FA-E-42: Marken unter `floor.wet` prüft dieselbe Regel, mit Fundstelle und Datei", () => {
  const wet = (mark: string) => check({ ...gruss({ marks: { gewischt: 2 } }), effects: { floor: { polish: 0.8, reflect: "alles", wet: { when: { flag: "tag" }, dry: { when: { not: { flag: `szene.gruss.${mark}` } }, area: [[100, 100], [300, 100], [300, 300]] } } } } });
  assert.deepEqual(wet("gewischt"), check(gruss({ marks: { gewischt: 2 } })));
  only(wet("gewicht"), "scene.mark-missing", "floor.wet.dry.when.not", /„szene.gruss.gewischt“/);
  assert.equal(wet("gewicht")[0]!.file, "world3d/stube/effekte.json");
});

test("FA-E-41: scene.block-unknown, scene.curve-unknown und scene.curve-range", () => {
  const own = (curves: Json, room = "stube", block = "licht") => check({ ...gruss({ plays: [{ do: "own", block, curves }] }), options: { blocks: { licht: { room, story: "FA-E-41", curves: { hell: { min: 0, max: 1, rest: 0 } } } } } });
  only(own({}, "stube", "lich"), "scene.block-unknown", "scenes.gruss.plays[0].block", /Meintest du „licht“/);
  only(own({}, "keller"), "scene.block-unknown", "scenes.gruss.plays[0].block");
  only(own({ hel: [[0, 1]] }), "scene.curve-unknown", "scenes.gruss.plays[0].curves.hel");
  only(own({ hell: [[0, 1], [2, 1.2]] }), "scene.curve-range", "scenes.gruss.plays[0].curves.hell", /Wert 1\.2 bei 2 s liegt außerhalb von 0 bis 1/);
});

test("FA-E-41: scene.jerky für Einstellung, Übergang, Rückfahrt und zwei Schnitte", () => {
  only(check(gruss({ shots: [{ how: "schnitt", path: [p(0, 2.2, 5.4), p(1, 2.6, 5)] }] })), "scene.jerky", "scenes.gruss.shots[0]", /ruckt bei \d\.\d s: .* erlaubt sind/);
  only(check(gruss({ shots: [near, { after: 2, sec: 0.8, path: "standard" }] })), "scene.jerky", "scenes.gruss.shots[1]");
  assert.deepEqual(check({ scenes: { gruss: { on: "cutscene", shots: [near] } } }), [], "ohne „back“ rechnet die Engine die Dauer");
  only(check(gruss({ shots: [near], back: 0.5 })), "scene.jerky", "scenes.gruss.back", /Beschleunigung .* m\/s², erlaubt sind 2\./);
  only(check(gruss({ shots: [{ how: "schnitt", path: "nah" }, { after: 0.5, how: "schnitt", path: [p(0, 2, 5.5)] }] })), "scene.jerky", "scenes.gruss.shots[1]", /0\.5 s nach dem vorigen/);
  // Der Schnitt selbst zählt nicht, und vor einem Raumwechsel fährt nichts zurück.
  assert.deepEqual(check(gruss({ shots: [{ how: "schnitt", path: [p(0, -2, 3)] }, { after: 3, how: "schnitt", path: "standard" }] })), []);
  assert.deepEqual(check({ ...gruss({ back: 0.5 }), after: [{ type: "changeRoom", room: "keller", spawn: "x" }] }), []);
});

test("FA-E-41: scene.end-jump, außer die Figur ist weg oder der Raum wechselt", () => {
  const off = gruss({ plays: [walks([[1, 1.5], [2.8, 1.5]])] });
  only(check(off), "scene.end-jump", "scenes.gruss.plays[0].points", /„mutter“ steht am Ende bei \[2\.80, 1\.50\], das sind 0\.20 m neben/);
  assert.deepEqual(check({ ...off, steps: [wait(3000), flag("mutter.weg"), wait(3000)] }), []);
  assert.deepEqual(check({ ...off, after: [{ type: "changeRoom", room: "keller", spawn: "x" }] }), []);
  assert.deepEqual(check(gruss({ plays: [{ do: "figure", who: "player", points: [[2, 2.05]] }] })), [], "5 cm neben dem Startpunkt");
});

test("FA-E-49: scene.end-jump, wenn die Szene das Flag für einen anderen Platz setzt und am alten endet", () => {
  const second = { x: 400, y: 300, visibleIf: { flag: "platz.zwei" } }, first = { x: 600, y: 300 }, moves = [wait(3000), flag("platz.zwei"), wait(3000)], back = [wait(3000), { type: "clearFlag", flag: "platz.zwei" }, wait(3000)];
  const ends = (x: number, steps: object[], places = [second, first]) => check({ ...gruss({ plays: [walks([[1, 1.5], [x, 1.5]])] }), steps, others: { places } });
  only(ends(3, moves), "scene.end-jump", "scenes.gruss.plays[0].points", /„mutter“ steht am Ende bei \[3\.00, 1\.50\], das sind 1\.00 m neben/);
  assert.deepEqual(ends(2, moves), []);
  only(ends(2, back), "scene.end-jump", "scenes.gruss.plays[0].points");
  assert.deepEqual(ends(3, back), []);
  for (const x of [2, 3]) assert.deepEqual(ends(x, [wait(6000)]), [], "Setzt die Szene nichts, kann jeder Platz gelten");
  // Jeder Zweig zählt für sich.
  only(ends(3, [wait(6000), { type: "if", cond: { flag: "a" }, then: [flag("platz.zwei")] }]), "scene.end-jump", "scenes.gruss.plays[0].points");
  assert.deepEqual(ends(3, moves, [first]), [], "ein Eintrag ohne Bedingung");
});

test("FA-E-41: scene.end-jump rechnet mit dem letzten Weg, den die Figur in diesem Ablauf wirklich geht", () => {
  const go = (x: number, character?: string) => ({ type: "walkTo", x: x * 200, y: 300, ...(character && { character }) }), jump = ["scene.end-jump", "scenes.gruss.plays[0].points"] as const;
  const ends = (x: number, steps: object[], who = "mutter", others = {}) => check({ ...gruss({ plays: [{ ...walks([[1, 1.5], [x, 1.5]]), who }] }), steps: [...steps, wait(6000)], others });
  // Mutter steht in room.json bei x = 3.
  assert.deepEqual(ends(2, [go(1.5, "mutter"), go(2, "mutter")]), []);
  only(ends(3, [go(2, "mutter")]), ...jump, /das sind 1\.00 m neben/);
  only(ends(1.5, [go(1.5, "mutter"), go(2, "mutter")]), ...jump);
  assert.deepEqual(ends(3, [go(2)]), [], "ein Weg der Spielfigur bewegt die Mutter nicht");
  for (const character of [undefined, "vita"]) assert.deepEqual(ends(2.5, [go(2.5, character)], "player"), []);
  // Ein Weg nach einem Zweig ist der letzte, auch wenn im Zweig selbst einer steht.
  const inside = { type: "if", cond: { flag: "a" }, then: [go(1.5, "mutter")] };
  assert.deepEqual(ends(2, [inside, go(2, "mutter")]), []);
  only(ends(1.5, [inside, go(2, "mutter")]), ...jump);
  // Ohne den Zweig steht sie an ihrem Platz: Bei 1,5 m spränge sie dann.
  only(ends(1.5, [inside]), ...jump, /das sind 1\.50 m neben/);
  // Der Weg steht in einem Gespräch, das die Sequenz startet.
  const dialogs = { weg: talk(1.4, go(2, "mutter")) }, started = [{ type: "startDialog", dialog: "weg" }];
  assert.deepEqual(ends(2, started, "mutter", { dialogs }), []);
  only(ends(3, started, "mutter", { dialogs }), ...jump);
});

test("FA-E-49: scene.end-jump, wenn die Figur nach ihrem Weg einen anderen Platz bekommt", () => {
  const places = [{ x: 400, y: 300, visibleIf: { flag: "platz.zwei" } }, { x: 600, y: 300 }], go = { type: "walkTo", character: "mutter", x: 500, y: 300 };
  const ends = (x: number, steps: object[]) => check({ ...gruss({ plays: [walks([[1, 1.5], [x, 1.5]])] }), steps: [...steps, wait(6000)], others: { places } });
  assert.deepEqual(ends(2, [go, flag("platz.zwei")]), []);
  only(ends(2.5, [go, flag("platz.zwei")]), "scene.end-jump", "scenes.gruss.plays[0].points", /das sind 0\.50 m neben/);
  assert.deepEqual(ends(2.5, [flag("platz.zwei"), go]), [], "Der Weg kommt nach dem Wechsel");
  only(ends(2, [flag("platz.zwei"), go]), "scene.end-jump", "scenes.gruss.plays[0].points");
  assert.deepEqual(ends(2.5, [go, flag("etwas.anderes")]), []);
});

test("FA-E-41: scene.end-jump, wenn eine Tür am Ende offen steht und man es sieht", () => {
  const door = (...open: number[][]) => ({ do: "door", door: "tuer", open }), wide = { ...gruss({ plays: [door([0, 0], [2, 1])] }).scenes };
  only(check({ scenes: wide }), "scene.end-jump", "scenes.gruss.plays[0].open", /„tuer“ steht am Ende bei 1 offen .* \[3\.5, 0\]/);
  assert.deepEqual(check(gruss({ plays: [door([0, 0], [2, 1], [4, 0])] })), []);
  // Ohne Tür zum Ziel gibt es Blende oder Schnitt (`passages`), durch eine Tür fährt die Kamera und sähe den Sprung.
  const leaves = (room: string) => check({ scenes: wide, after: [{ type: "changeRoom", room, spawn: "x" }] });
  only(leaves("flur"), "scene.end-jump", "scenes.gruss.plays[0].open");
  assert.deepEqual(leaves("keller"), []);
  const goesOn = (id: string, steps: object[], after: object) => ({ scenes: { ...wide, [id]: { on: "cutscene", back: 3, shots: [near], plays: [after] } }, others: { cutscenes: { [id]: { steps } } }, after: [{ type: "startCutscene", cutscene: id }] });
  assert.deepEqual(check(goesOn("weiter", [wait(5000)], door([0, 1], [2, 0]))), [], "die nächste Szene schließt sie");
  only(check(goesOn("weiter", [wait(5000)], { do: "text", lines: ["Eins"], at: [1] })), "scene.end-jump", "scenes.gruss.plays[0].open");
});

test("FA-E-41: Im Gespräch muss eine Tür zu sein, gleich wie schnell jemand weiterklickt", () => {
  const talks = (...effects: object[]) => check({ scenes: { plausch: { on: "dialog", back: 3, shots: [near], plays: [{ do: "door", door: "tuer", open: [[0, 0], [1, 1], [3, 0]] }] } }, others: { dialogs: { plausch: talk(7, ...effects) } } });
  only(talks(), "scene.too-long", "scenes.plausch.plays[0].open", /Sätze lassen sich wegklicken/);
  assert.deepEqual(talks(wait(3000)), []);
});

test("FA-E-41: scene.too-long: Sätze zählen in Sequenzen voll, in Gesprächen gar nicht", () => {
  assert.deepEqual(check(gruss({ look: { letterbox: [[0, 0], [5.9, 1]] } })), []);
  only(check(gruss({ look: { letterbox: [[0, 0], [6.5, 1]] } })), "scene.too-long", "scenes.gruss.look.letterbox", /endet bei 6\.5 s, die Szene dauert mindestens 6\.0 s/);
  const end = { ende: { on: "dialog", back: "stay", marks: { schluss: { when: { flag: "prolog.ende" }, after: 5.6 } }, shots: [{ path: [p(0, 2.2, 6), p(4.5, 2.4, 5.6), p(9, 2.5, 5)] }], plays: [{ do: "text", mark: "schluss", lines: ["Ende des Prologs"], at: [2.6] }] } };
  assert.deepEqual(check({ scenes: end }), [], "9,6 s genügen");
  only(check({ scenes: end, endWait: 8500 }), "scene.too-long", "scenes.ende.shots[0]", /mindestens 8\.5 s\. Sätze lassen sich wegklicken/);
  assert.deepEqual(check({ scenes: end, endWait: 4200 }).map((i) => [i.code, i.path]), [["scene.too-long", "scenes.ende.plays[0].at"], ["scene.too-long", "scenes.ende.shots[0]"]]);
});

test("FA-E-78: Wie lange jemand liest, weiß niemand, eine Szene mit Buch hat deshalb keine feste Dauer", () => {
  const book = { type: "openBook", book: "chronik" }, moves = { look: { letterbox: [[0, 0], [8, 1]] } };
  const scene = (...read: object[]) => check({ ...gruss(moves), steps: [wait(1000), ...read, wait(1000)] });
  assert.deepEqual(scene().filter((i) => i.code === "scene.too-long").map((i) => i.path), ["scenes.gruss.look.letterbox", "scenes.gruss.shots[0]"], "ohne Buch dauert sie 2 s");
  assert.deepEqual(scene(book).filter((i) => i.code === "scene.too-long"), []);
  const content = { rooms: new Map(), characters: new Map(), dialogs: new Map(), cutscenes: new Map([["s", { steps: [wait(1000), book, wait(1000)] }], ["ohne", { steps: [wait(2000)] }]]) } as unknown as ContentIndex;
  assert.deepEqual(["s", "ohne"].map((id) => flowsOf(content, "cutscene", id).map((f) => [f.t, f.open])), [[[2, true]], [[2, false]]]);
  // Die Kamera rechnet dann mit jedem Klicktempo statt mit einer festen Zeit.
  const camera = { on: "cutscene", shots: [near] } as unknown as Parameters<typeof paces>[0];
  assert.deepEqual(["s", "ohne"].map((id) => paces(camera, flowsOf(content, "cutscene", id)).length > 1), [true, false]);
});

test("FA-E-68: Wie lange ein Brett offen bleibt, weiß niemand, und „resetBoard“ löscht im Ablauf alle seine Flags", () => {
  const boards = new Map([["ablage", { def: { id: "ablage", pieces: { z1: {} }, places: [{ id: "p1" }], solved: [], wrong: [] } }]]);
  const flows = (...steps: object[]) => flowsOf({ rooms: new Map(), characters: new Map(), dialogs: new Map(), boards, cutscenes: new Map([["s", { steps: [wait(1000), ...steps] }]]) } as unknown as ContentIndex, "cutscene", "s");
  assert.deepEqual([flows(), flows({ type: "openBoard", board: "ablage" })].map((all) => all.map((f) => [f.t, f.open])), [[[1, false]], [[1, true]]]);
  const cleared = flows({ type: "resetBoard", board: "ablage" }).map((f) => f.events.map((e) => `${e.kind} ${e.name}`));
  assert.deepEqual(cleared, [["at.z1.p1", "wrong.1", "solved"].map((name) => `clear board.ablage.${name}`)]);
});

test("FA-E-71: Wie lange die Figuren einer Schrittrunde gehen und welche Folge kommt, weiß niemand: Jede ist ein eigener Ablauf", () => {
  const rounds = new Map([["gang", { def: { id: "gang", rule: "walk", tasks: {}, bell: { after: 3 }, onTime: [{ type: "setFlag", flag: "da" }], late: [] } }]]);
  const all = flowsOf({ rooms: new Map(), characters: new Map(), dialogs: new Map(), rounds, cutscenes: new Map([["s", { steps: [{ type: "stepRound", round: "gang" }] }]]) } as unknown as ContentIndex, "cutscene", "s");
  assert.ok(all.every((f) => f.open));
  assert.deepEqual([...new Set(all.map((f) => f.events.map((e) => `${e.kind} ${e.name}`).join()))], ["", "set da"]);
});

test("FA-E-41: Was ein Klick überspringt, ohne dass die Szene endet, zählt 0 s", () => {
  const content = { rooms: new Map(), characters: new Map(), game: { player: "vita", text: { minMs: 1500, msPerChar: 70 } }, dialogs: new Map([["plausch", talk(7, wait(1000))], ["rahmen", talk(7, { type: "startCutscene", cutscene: "pause" }, wait(2000))]]), cutscenes: new Map([["s", { steps: [{ type: "startDialog", dialog: "plausch" }, wait(500)] }], ["pause", { steps: [say("mutter"), wait(4000)] }]]) } as unknown as ContentIndex;
  const long = (on: "cutscene" | "dialog", id: string) => flowsOf(content, on, id).map((f) => f.t);
  assert.deepEqual(long("cutscene", "s"), [8.5], "in einer Sequenz überspringt der Klick die ganze Szene, Sätze zählen voll");
  assert.deepEqual(long("dialog", "plausch"), [1], "im Gespräch nur den Satz");
  assert.deepEqual(long("dialog", "rahmen"), [2], "und eine Sequenz darin ganz");
});

test("FA-E-41: scene.too-long: Eine Einstellung ist fertig, wenn Gleiten und Weg fertig sind", () => {
  const slow = { path: [p(0, 2.2, 6), p(9, 2.4, 5)] };
  only(check(gruss({ shots: [{ ...slow, sec: 4 }] })), "scene.too-long", "scenes.gruss.shots[0]", /endet bei 9\.0 s/);
  only(check(gruss({ shots: [near, { after: 3.5, path: "nah" }] })), "scene.too-long", "scenes.gruss.shots[1]", /endet bei 6\.3 s/);
  assert.deepEqual(check(gruss({ shots: [near, { after: 3, path: "nah" }] })), []);
  assert.deepEqual(check(gruss({ shots: [near, { after: 5.5, how: "schnitt", path: "nah" }] })), [], "ein Schnitt ist sofort fertig");
});

test("FA-E-41: Ein Weg nimmt die Höhe des Bodens mit, ohne Angabe 0", () => {
  const way = { points: [[0, 0, 1], [3, 4, -1], [3, 6]] as [number, number, number?][], speed: 1, go: [[1, 20]] as [number, number][] };
  assert.deepEqual([0, 3.5, 7, 30].map((t) => placeAt(way, t)), [[0, 0, 1], [1.5, 2, 0], [3, 5, -0.5], [3, 6, 0]]);
});

test("FA-E-41: scene.give-twice, wenn der Gegenstand auch im Raum steht", () => {
  only(check({ gives: { box: { asset: "kiste", from: "mutter", to: "player", hands: "rechts", given: { flag: "a" } } } }), "scene.give-twice", "gives.box.asset");
});

test("FA-E-41: scene.give-far, wenn Geber und Nehmer bei der Übergabe zu weit auseinander stehen", () => {
  const gives = { box: { asset: "box", from: "mutter", to: "player", hands: "links", given: { flag: "a" } } }, steps = [wait(3000), flag("a"), wait(3000)], still = (x: number, z: number) => ({ do: "figure", who: "player", points: [[x, z]] });
  only(check({ ...gruss({ plays: [still(2, 2)] }), gives, steps }), "scene.give-far", "gives.box", /in „gruss“ stehen „mutter“ und „player“ bei der Übergabe 1\.12 m auseinander/);
  assert.deepEqual(check({ ...gruss({ plays: [still(3, 2.3)] }), gives, steps }), []);
  // Sie geht heran: Es zählt der Augenblick, in dem ihn beide halten, 0,75 s nach dem Flag oder der Marke.
  const comes = (start: number, end = start + 2.5) => gruss({ marks: { nimm: 1 }, plays: [{ ...still(0, 0), points: [[3, 4], [3, 2.25]], speed: 0.7, go: [[start, end]] }] });
  assert.deepEqual(check({ ...comes(1), gives, steps }), []);
  only(check({ ...comes(2.5), gives, steps }), "scene.give-far", "gives.box");
  only(check({ ...comes(1), gives: { box: { ...gives.box, given: { flag: "szene.gruss.nimm" } } }, steps }), "scene.give-far", "gives.box");
  // Ohne Szene zählt, wo der Spielkern beide hat.
  const goes = (y: number) => check({ gives, steps: [{ type: "walkTo", x: 600, y }, ...steps] });
  assert.deepEqual(goes(450), []);
  only(goes(500), "scene.give-far", "gives.box");
  // Im Gespräch steht nicht fest, wie weit sie schon ist.
  const talks = (z: number) => check({ scenes: { plausch: { on: "dialog", back: 3, shots: [near], plays: [{ ...still(0, 0), points: [[3, 4], [3, z], [3, 4]], speed: 1, go: [[0, 9]] }] } }, others: { dialogs: { plausch: talk(1.4, flag("a")) } }, gives }).map((i) => i.code).filter((c) => c === "scene.give-far");
  assert.deepEqual([talks(2.3), talks(2.8)], [[], ["scene.give-far"]]);
});

test("FA-E-41: scene.never für jede Bedingung einer Übergabe, die nichts im Inhalt je erfüllt", () => {
  const a = { flag: "a" }, broken = (more: Json) => check({ gives: { box: { asset: "box", from: "mutter", to: "player", hands: "links", held: a, offers: a, given: a, stowed: a, ...more } } });
  assert.deepEqual(broken({}), []);
  for (const field of ["held", "offers", "given", "stowed"]) {
    only(broken({ [field]: { flag: "prolog.end" } }), "scene.never", `gives.box.${field}`, /Kein Effekt setzt das Flag „prolog\.end“\. Meintest du „prolog\.ende“/);
    only(broken({ [field]: { hasItem: "broche" } }), "scene.never", `gives.box.${field}`, /bekommt man den Gegenstand „broche“\. Meintest du „brosche“/);
    assert.deepEqual(broken({ [field]: { any: [{ hasItem: "brosche" }, { flag: "prolog.ende" }] } }), []);
  }
  only(broken({ held: { flag: "szene.grus" } }), "scene.never", "gives.box.held", /Meintest du „szene\.gruss“/);
  assert.deepEqual([broken({ held: { flag: "szene.gruss" } }), broken({ held: { not: a }, stowed: 3 })], [[], []]);
});

test("FA-E-41: „hands“ nennt eine Hand, beide oder ein Paar, und ohne „to“ trägt ihn jemand nur", () => {
  const ok = (more: Json) => give.safeParse({ asset: "a", from: "mutter", hands: "links", ...more }).success, a = { flag: "a" }, passes = { to: "player", given: a };
  assert.deepEqual(["beide", "links", ["rechts", "links"], ["beide", "links"], ["links"], "oben"].map((hands) => ok({ ...passes, hands })), [true, true, true, false, false, false]);
  assert.deepEqual([{ held: a }, { held: a, hands: "beide" }, { held: a, hands: ["links", "rechts"] }, { held: a, stowed: 3 }, {}, { to: "player", held: a }, { given: a, held: a }, { ...passes, to: "mutter" }, { ...passes, held: a, offers: a }, { ...passes, offers: a }, { held: a, offers: a }].map(ok), [true, true, false, false, false, false, false, false, true, false, false]);
  assert.deepEqual(check({ gives: { box: { asset: "box", from: "player", hands: "links", held: a } } }), []);
  only(check({ gives: { box: { asset: "box", from: "vater", hands: "links", held: a } } }), "scene.figure-missing", "gives.box.from");
});

test("FA-E-41: Abläufe kennen Zweige, Auswahl und Kreise, überholte Einstellungen entfallen", () => {
  const content = { rooms: new Map(), dialogs: new Map([["kreis", { start: "a", nodes: { a: { lines: [{ speaker: "m", text: "x" }], options: [{ id: "o", text: "o", next: "a" }] } } }]]), cutscenes: new Map([["s", { steps: [{ type: "if", cond: { flag: "f" }, then: [wait(1000)], else: [wait(3000), { type: "walkTo", x: 1, y: 1 }] }, flag("g")] }]]), characters: new Map() } as unknown as ContentIndex;
  assert.deepEqual(flowsOf(content, "cutscene", "s").map((f) => [f.t, f.open, f.events.length]), [[1, false, 1], [3, true, 2]]);
  assert.deepEqual(flowsOf(content, "dialog", "kreis").map((f) => [f.loops, f.open]), [[true, true]]);
  assert.deepEqual(liveShots([0, 5, 3, undefined]), [{ i: 0, start: 0 }, { i: 2, start: 3 }]);
});

test("FA-E-41: das Beispiel im Vertrag besteht die Prüfung am Vorplatz des Hauptspiels", () => {
  const [, text] = /^```json szenen\n([^]*?)^```/m.exec(fs.readFileSync(path.join(ROOT, "docs/vertrag/szene.md"), "utf8").replaceAll("\r\n", "\n"))!, { content, world } = loadGame(GAMES.hauptspiel);
  const steps = [wait(6000), say("cura-lana-adoptivmutter"), wait(1500)] as never, at = (more: Json) => composeRooms({ "world3d/vorplatz/base.json": { ...(world.files["world3d/vorplatz/base.json"] as object) }, "world3d/vorplatz/szenen.json": { ...JSON.parse(text!), ...more } });
  const { rooms, issues } = at({}), run = (ms: number) => checkScenes(rooms, { ...content, cutscenes: new Map([["box-geben", { schemaVersion: 1, id: "box-geben", steps: ms ? steps : ([say("cura-lana-adoptivmutter")] as never) }]]) }).map((i) => i.message);
  assert.deepEqual([issues, run(1)], [[], []]);
  assert.ok(run(0).length > 0, "zu kurz fällt auf");
});

test("FA-E-69: Abläufe sehen in „arrived“ eines Handlungszählers hinein, auch einen Raumwechsel darin", () => {
  const count = { type: "advance", counter: "runde" }, reset = { type: "resetCounter", counter: "runde" };
  const arrived = [say("mutter"), { type: "changeRoom", room: "flur", spawn: "start" }];
  const flows = (steps: object[], more: object = {}) => flowsOf({
    rooms: new Map(), characters: new Map(), dialogs: new Map(), cutscenes: new Map([["s", { steps }]]),
    counters: new Map([["runde", { def: { id: "runde", stations: 3, arrived, ...more } }]]),
  } as unknown as ContentIndex, "cutscene", "s");
  const told = (steps: object[], more?: object) => flows(steps, more).map((f) => f.events.map((e) => `${e.kind} ${e.name}`).join(", "));
  const last = "set counter.runde.3, say mutter, room flur, room flur", cleared = [1, 2, 3].map((n) => `clear counter.runde.${n}`).join(", ");
  assert.deepEqual(told([count]).map((t) => t.replace(/(, room flur)+$/, "")), [last.replace(/(, room flur)+$/, ""), "set counter.runde.2", "set counter.runde.1", ""]);
  assert.ok(flows([count])[0]!.events.some((e) => e.kind === "room" && e.name === "flur"), "der Wechsel steht im Ablauf");
  assert.deepEqual(told([reset, count, count]), [`${cleared}, set counter.runde.1, set counter.runde.2`], "ab null steht jede Station fest");
  assert.deepEqual([flows([count]), flows([count], { figure: "mutter" })].map((all) => all.at(-2)!.open), [false, true], "die Figur geht, wie lange, weiß niemand");
  assert.ok(flows([reset, count, count, count], { arrived: [reset, count, count, count] })[0]!.loops, "ein Kreis endet");
});

/** Dieselbe Liste als „angekommen“ eines Handlungszählers, als Gleichstand und als zu viel einer Waage als „abgelaufen“ einer Sanduhr und als „gelöst“ eines Bretts */
const LISTS: Record<string, (list: object[]) => object> = {
  arrived: (arrived) => ({ counters: { runde: { def: { id: "runde", stations: 1, arrived } } } }),
  balanced: (balanced) => ({ scales: { w: { def: { id: "w", target: 10, values: { zehn: 10, vier: 4 }, balanced, tooMuch: [] } } } }),
  tooMuch: (tooMuch) => ({ scales: { w: { def: { id: "w", target: 3, values: { zehn: 10, drei: 3 }, balanced: [], tooMuch } } } }),
  elapsed: (elapsed) => ({ clocks: { glas: { def: { id: "glas", seconds: 60, elapsed } } } }),
  solved: (solved) => ({ boards: { ablage: { def: { id: "ablage", pieces: {}, places: [], solved, wrong: [] } } } }),
  late: (late) => ({ rounds: { gang: { def: { id: "gang", rule: "walk", path: [], tasks: {}, bell: { after: 3 }, onTime: [], late } } } }),
  after: (after) => ({ epilogs: { bilder: { def: { id: "bilder", pictures: {}, steps: [], after } } } }),
};
const CAUSES: Record<string, object> = { arrived: { type: "advance", counter: "runde" }, elapsed: { type: "startClock", clock: "glas" }, solved: { type: "openBoard", board: "ablage" }, late: { type: "stepRound", round: "gang" }, after: { type: "startEpilog", epilog: "bilder" } };
const JUMP = ["scene.end-jump", "scenes.gruss.plays[0].points"] as const;

for (const [name, others] of Object.entries(LISTS)) {
  test(`FA-E-65, FA-E-67, FA-E-68, FA-E-69, FA-E-72, FA-E-79: die Prüfung der Szenen liest „${name}“: was dort auf eine Szene folgt und wohin dort jemand geht`, () => {
    const ends = (list: object[]) => check({ ...gruss({ plays: [walks([[1, 1.5], [2, 1.5]])] }), others: others(list) }), walk = (x: number) => ({ type: "walkTo", character: "mutter", x, y: 300 });
    only(ends([]), ...JUMP);
    assert.deepEqual(ends([{ type: "startCutscene", cutscene: "gruss" }, { type: "changeRoom", room: "keller", spawn: "x" }]), [], "danach wechselt der Raum");
    assert.deepEqual(ends([walk(400)]), [], "dort kann sie schon stehen");
    only(ends([walk(500)]), ...JUMP);
  });

  test(`FA-E-65, FA-E-67, FA-E-68, FA-E-69: scene.give-far auch bei einer Übergabe, die der Raum über „${name}“ startet`, () => {
    const gives = { box: { asset: "box", from: "mutter", to: "player", hands: "links", given: { flag: "a" } } }, effect = CAUSES[name] ?? { type: "putOn", scale: "w", item: "zehn" };
    const passes = (y: number, ...after: object[]) => check({ gives, after, others: { ...others([{ type: "startCutscene", cutscene: "nah" }]), cutscenes: { nah: { steps: [{ type: "walkTo", x: 600, y }, wait(3000), flag("a"), wait(3000)] } }, dialogs: { wiegen: talk(1.4, effect) } } });
    const cutscene = (id: string) => ({ type: "startCutscene", cutscene: id });
    assert.deepEqual([passes(450, effect), passes(500)], [[], []], "nah genug, und ohne Anlass startet sie nicht");
    only(passes(500, effect), "scene.give-far", "gives.box", /in „nah“ stehen/);
    // Was in einem Gespräch oder einer Szene beginnt und erst danach kommt, zählt auch.
    if (name === "elapsed") only(check({ gives, after: [cutscene("los")], others: { ...others([cutscene("nah")]), cutscenes: { los: { steps: [effect] }, nah: { steps: [{ type: "walkTo", x: 600, y: 500 }, wait(3000), flag("a"), wait(3000)] } } } }), "scene.give-far", "gives.box", /in „nah“ stehen/);
    if (name === "elapsed") only(check({ gives, after: [cutscene("vor")], others: { ...others([cutscene("nah")]), cutscenes: { vor: { steps: [cutscene("los")] }, los: { steps: [effect] }, nah: { steps: [{ type: "walkTo", x: 600, y: 500 }, wait(3000), flag("a"), wait(3000)] } } } }), "scene.give-far", "gives.box", /in „nah“ stehen/);
    if (name === "balanced" || name === "elapsed") only(passes(500, { type: "startDialog", dialog: "wiegen" }), "scene.give-far", "gives.box", /in „nah“ stehen/);
  });
}
