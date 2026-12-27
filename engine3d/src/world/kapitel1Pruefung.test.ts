// Prüfung in Woche 19 (Raum des Prologs mit Beigaben) und Noten in Woche 20 (docs/vertrag/schicht.md).
import assert from "node:assert/strict";
import test from "node:test";
import { exitEffects } from "@engine/core/effects/room/exit.ts";
import { isVisible } from "@engine/core/state/conditions.ts";
import { talksOf } from "../features/director/dialogShots.ts";
import { badShot, blockedFloor, content, crowded, leavesPicture, play, roomOf, speakersOf, targetsOf, worlds, writtenOn } from "./kapitel1Stage.ts";
import { goalAt } from "./viewCamera.ts";

const PRUEFER = "statist-pruefer", GLORIA = "gloria-vitrum-ehrgeiziger-mitschueler", HONOR = "honor-plumbum-mitschueler", ORDO = "ordo-cera-kommunikator", SAL = "iuvare-sal-professor-alchemie";
const EXAM = ["zeit.s1w19", "k1.r05.begonnen"], NOTES = ["vorlesung.vorbei", "k1.r01.geloest", "zeit.s1w20", "rettung.salus"];
/** Nach Ordos Lob: Die Prüfung ist vorbei, Vita kann sich umsehen */
const DONE = [...EXAM, "k1.r05.geloest", "k1.r05.leer", "k1.r05.lob"];
const THINGS = ["hotspot-aufgabe", "hotspot-sanduhr"];
const CLASS = [SAL, HONOR, GLORIA, "dominae-feroces-klassenclown", "venia-argilla-armes-maedchen", "salus-herba-schueler-mit-kranker-mutter", "plus-argentum-schulbully"];
const textOf = (...ids: string[]) => JSON.stringify(ids.map((id) => content.dialogs.get(id) ?? content.cutscenes.get(id)));

test("FA-E-40: In der Prüfung sind Aufgabe, Sanduhr und alle vier Personen zu treffen, von jedem Laufziel aus", (t) => {
  const game = play(t);
  game.enter("pruefungssaal", EXAM);
  const { frame, world } = game.stage.active, targets = targetsOf("pruefungssaal", game.state), { hotspots = {}, characters = [] } = roomOf("pruefungssaal");
  assert.deepEqual([...targets].sort(), [...THINGS, "hotspot-bindeleim", "hotspot-klaerwasser", "hotspot-tuer-korridor", "hotspot-zinnfigur", PRUEFER, GLORIA, HONOR, ORDO].sort());
  for (const target of [...THINGS, PRUEFER, GLORIA, HONOR, ORDO]) for (const from of [target, "hotspot-klaerwasser"]) {
    const { walkTo } = hotspots[from] ?? characters.find((c) => c.character === from)!;
    game.look(goalAt(frame, world, [walkTo.x, walkTo.y]));
    const { share, instead } = game.clickable(target);
    assert.ok(share > 0.4, `${target} von ${from}: ${share.toFixed(2)}, dort ${instead.join()}`);
  }
});

test("FA-E-40: Nichts aus der Prüfung steht im Weg, und Vita bleibt im Bild", (t) => {
  const own = /pruefungsaufgaben|sanduhr|Laufziel/;
  assert.deepEqual(blockedFloor("pruefungssaal").filter((line) => own.test(line)), []);
  const game = play(t);
  game.enter("pruefungssaal", EXAM);
  assert.deepEqual(leavesPicture(game, "pruefungssaal", "von-korridor"), []);
  assert.deepEqual(crowded(game, "pruefungssaal").filter((line) => line.startsWith("gespraech-")), []);
});

test("FA-E-41: Im Gespräch mit Honor vor der Prüfung ist jedes Gesicht frei zu sehen", (t) => {
  const game = play(t), talks = talksOf(roomOf("pruefungssaal")).filter((k) => k.dialog === "r05-honor");
  assert.equal(talks.length, 1);
  game.enter("pruefungssaal", EXAM);
  assert.deepEqual(speakersOf("r05-honor").flatMap((s) => badShot(game, "pruefungssaal", talks[0]!, s)), []);
});

test("FA-E-41: Aus der Prüfung geht niemand hinaus, ohne Zeugnis auch nicht aus dem Lehrsaal", (t) => {
  const leave = (room: string, door: string, flags: string[]) => {
    const { runtime, enter } = play(t);
    enter(room, flags);
    runtime.runEffects(exitEffects(roomOf(room).hotspots![door]!.exit!));
    return runtime.state.room;
  };
  // Nach Ordos Lob führt dieselbe Tür zu den Noten.
  assert.deepEqual([EXAM, DONE].map((flags) => leave("pruefungssaal", "hotspot-tuer-korridor", flags)), ["pruefungssaal", "lehrsaal"]);
  assert.deepEqual([leave("lehrsaal", "hotspot-tuer-gang", NOTES), leave("lehrsaal", "hotspot-tuer-gang", [...NOTES, "k1.w20.zeugnis"])], ["lehrsaal", "lehrgang"]);
});

test("FA-E-40: Nach Ordos Lob warten Prüfer und Honor, Ordo ist gegangen, und die Kamera gehört wieder Vita", (t) => {
  const game = play(t);
  game.enter("pruefungssaal", DONE);
  const { frame, world } = game.stage.active, { characters = [] } = roomOf("pruefungssaal"), scene = worlds.get("pruefungssaal")!.scenes["r05-lob"]!;
  assert.deepEqual([scene.back, scene.look], [undefined, undefined], "das Bild bleibt hell und fährt zurück");
  assert.deepEqual(targetsOf("pruefungssaal", game.state).filter((id) => !id.startsWith("hotspot-")).sort(), [HONOR, PRUEFER].sort());
  assert.deepEqual(crowded(game, "pruefungssaal").filter((line) => line.startsWith("gespraech-")), []);
  for (const who of [PRUEFER, HONOR]) {
    const { walkTo } = characters.filter((c) => c.character === who && (!c.visibleIf || isVisible(c.visibleIf, game.state))).at(-1)!;
    game.look(goalAt(frame, world, [walkTo.x, walkTo.y]));
    const { share, instead } = game.clickable(who);
    assert.ok(share > 0.4, `${who}: ${share.toFixed(2)}, dort ${instead.join()}`);
  }
});

test("FA-E-41: Vita hält die Medaille schon hoch, wenn das Bild auf ihre Hände schneidet", () => {
  const { scenes, gives } = worlds.get("pruefungssaal")!, scene = scenes["r05-lob"]! as unknown as { marks: Record<string, object> }, { raise } = gives!.medaille! as unknown as { raise: { when: object; ms: number } };
  const steps = content.cutscenes.get("r05-lob")!.steps as { type: string; item?: string; ms?: number }[], got = steps.findIndex(({ item }) => item === "pruefungspreis"), said = steps.findIndex(({ type }, i) => i > got && type === "say");
  assert.deepEqual(scene.marks.erhalten, { when: { hasItem: "pruefungspreis" } });
  assert.match(JSON.stringify(raise.when), /"flag":"szene\.r05-lob\.erhalten"/);
  assert.ok(steps.slice(got, said).reduce((sum, { ms = 0 }) => sum + ms, 0) >= raise.ms, "Der Schnitt kommt, bevor die Hand oben ist");
});
test("FA-G-02: Die Prüfung steckt in einem Dialog, den genau eine Stelle startet", () => {
  const starts = [...content.rooms.values()].flatMap(({ def }) => JSON.stringify(def).match(/"dialog":"raetsel-r05-spiel"/g) ?? []);
  assert.equal(starts.length, 1);
  // Nichts läuft nach der Uhr: Im Spiel selbst wartet kein Schritt.
  assert.doesNotMatch(textOf("raetsel-r05-spiel"), /"wait"/);
});

test("FA-G-02: Nach jedem Strich liegt neues Material da, ein Klumpen nur, wenn es gerade verklumpt ist", () => {
  const strokes = Object.values(content.dialogs.get("raetsel-r05-spiel")!.nodes).flatMap(({ options = [] }) => options).filter(({ effects }) => /"flag":"k1.r05.strich-/.test(JSON.stringify(effects)));
  assert.ok(strokes.length > 20);
  const wrong = strokes.filter(({ id, effects = [] }) => {
    const type = effects.flatMap((e) => ("flag" in e && e.flag === "k1.r05.klumpen" ? [e.type] : []));
    return type.join() !== (id === "klaerwasser" ? "setFlag" : "clearFlag");
  });
  assert.deepEqual(wrong.map(({ id }) => id), []);
});

test("FA-E-40: Bei der Notenvergabe ist jede Person zu treffen, die Klasse vom Herbst ist weg", (t) => {
  const game = play(t);
  game.enter("lehrsaal", NOTES);
  const { frame, world } = game.stage.active, { characters = [] } = roomOf("lehrsaal");
  assert.deepEqual(targetsOf("lehrsaal", game.state).filter((id) => !id.startsWith("hotspot-")).sort(), [...CLASS].sort());
  for (const who of CLASS) {
    const { walkTo, rest } = characters.filter((c) => c.character === who).at(-1)!;
    game.look(goalAt(frame, world, [walkTo.x, walkTo.y]));
    const { share, instead } = game.clickable(who);
    // Von Sitzenden sieht man über der Bank dahinter nur Kopf und Schultern. Den Rest verdecken nur Möbel, nie ein anderes Klickziel
    assert.ok(rest === undefined ? share > 0.4 : share > 0.3 && instead.every((what) => what === "verdeckt"), `${who}: ${share.toFixed(2)}, dort ${instead.join()}`);
  }
});

test("FA-E-41: Was Vita bei den Noten von der Tafel vorliest, steht auf dem Bild, das dann zu sehen ist", (t) => {
  for (const key of ["k1.r01.schief", "k1.r01.splitter", "k1.r01.gerade"]) {
    const { runtime, enter, state } = play(t), lines: string[] = [];
    enter("lehrsaal", [...NOTES, "k1.w2.freunde", "k1.w4.leihzettel", key]);
    const shown = Object.entries(roomOf("lehrsaal").parts ?? {}).filter(([name, p]) => name.startsWith("tafel-") && isVisible(p.visibleIf, state)).map(([name]) => name);
    runtime.events.on("say", ({ text }) => lines.push(text));
    runtime.runEffects(roomOf("lehrsaal").hotspots!["hotspot-tafel"]!.verbs.look!);
    const board = shown.flatMap(writtenOn).join("\n").toLowerCase(), quotes = lines.flatMap((l) => [...l.matchAll(/„([^“]+)“/g)].map((m) => m[1]!));
    assert.deepEqual([shown, quotes.length > 0, quotes.filter((q) => !board.includes(q.toLowerCase()))], [["tafel-geschichte"], true, []], key);
    // Memoria hat es stehen lassen und umrahmt, der Satz kennt den Rahmen
    assert.match(lines[0]!, /Trends.*Rahmen/, key);
  }
});

test("FA-E-41: Fabians Sätze zur Prüfung stehen wörtlich da", () => {
  const said = textOf("raetsel-r05-spiel", "r05-beginn", "r05-geschafft", "r05-lob");
  for (const line of [
    "Ich weiß es! … Was war die Frage?", "Zweiter. Hinter dir. Nächstes Jahr drehen wir das um.", "Die schwere sehen sich die Herren von der Regierung an.",
    "Knapp. Und trotzdem interessant.", "Keine Sorge. Ich schreibe nur auf, was ohnehin geschieht.", "Die Regierung fördert Talente. Und Talente zeigen sich, früher oder später.",
    "Schwefel wurde stets erst erwärmt, dann getrennt, vom Schmutz befreit und zuletzt verbunden.",
  ]) assert.ok(said.includes(line), line);
});
