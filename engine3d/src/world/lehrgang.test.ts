// Der graue Lehrgang aus Kapitel 1, 12 m lang: Die Kamera folgt Vita, also zählt, was man von jedem Platz aus sieht. Das Fenster am Ende
// zeigt die Jahreszeit, nach jedem Zeitsprung genau eine.
import assert from "node:assert/strict";
import test from "node:test";
import { exitEffects } from "@engine/core/effects/room/exit.ts";
import { isVisible } from "@engine/core/state/conditions.ts";
import { content, files, play, roomOf, targetsOf, worlds } from "./kapitel1Stage.ts";
import { goalAt, standardGoal } from "./viewCamera.ts";

const ROOM = "lehrgang", { hotspots = {}, spawns, parts = {} } = roomOf(ROOM);
/** Was im Fenster steht. Kommt eine Woche dazu, gehört sie hierher und in `parts` des Raums. */
const SEASONS: Record<string, string> = {
  "zeit.s1w1": "herbst", "zeit.s1w1-techniken": "herbst", "zeit.s1w2": "herbst", "zeit.s1w4": "herbst", "zeit.s1w6": "herbst",
  "zeit.s1w19": "schnee", "zeit.s1w20": "schnee", "zeit.s1w20-morgen": "schnee", "zeit.s2w1": "fruehling",
  "zeit.s2w3": "fruehling", "zeit.s2w5": "fruehling", "zeit.s2w10": "fruehling", "zeit.s2w14": "sommernacht",
};
/** Alle Wochen, die der Inhalt irgendwo setzt */
const WEEKS = [...new Set(Object.values(files as Record<string, unknown>).flatMap((f) => [...JSON.stringify(f).matchAll(/setFlag\W+flag\W+(zeit\.[\w-]+)/g)].map((m) => m[1]!)))].sort();

test("FA-E-40: Im Lehrgang ist jedes Ziel von seinem Platz und vom Nachbarplatz aus zu treffen, und nichts im Bild ist verdeckt", (t) => {
  const game = play(t), out: string[] = [], places = [...Object.entries(hotspots).map(([name, h]) => ({ name, at: h.walkTo })), ...Object.entries(spawns).map(([name, at]) => ({ name, at }))];
  for (const flags of [[], ["zeit.s1w1-techniken"], ["zeit.s1w19"]]) {
    game.enter(ROOM, ["lehrgang.betreten", ...flags]);
    const { frame, world, view } = game.stage.active, targets = targetsOf(ROOM, game.state), seen = new Map(targets.map((id) => [id, 0])), crowd = targets.length > Object.keys(hotspots).length;
    const from = (goal: ReturnType<typeof standardGoal>, where: string) => {
      game.look(goal);
      for (const id of targets) {
        const hit = game.aim(id);
        if (hit === id) seen.set(id, seen.get(id)! + 1);
        // Freunde verdecken von weit hinten auch einmal eine Tür, vom Platz des Ziels und von der Mitte aus nie.
        else if (where === id || (hit !== "außerhalb des Bildes" && (!crowd || where === "Raummitte"))) out.push(`${flags.join()} von ${where}: ${id} ist ${hit}`);
      }
    };
    from(standardGoal(frame, view), "Raummitte");
    for (const { name, at } of places) from(goalAt(frame, world, [at.x, at.y]), name);
    out.push(...[...seen].filter(([, n]) => n < 2).map(([id, n]) => `${id} nur von ${n} Plätzen im Bild`));
  }
  assert.deepEqual(out, []);
});

test("FA-E-41: Das Fenster am Ende des Lehrgangs zeigt nach jedem Zeitsprung genau eine Jahreszeit", (t) => {
  const game = play(t), shown = (flag: string) => Object.keys(parts).filter((p) => p.startsWith("jahr-") && isVisible(parts[p]!.visibleIf, { flags: new Set([flag]), inventory: new Map() }));
  assert.deepEqual(WEEKS.filter((w) => !SEASONS[w]), [], "neue Woche: Jahreszeit hier und in room.json eintragen");
  assert.deepEqual(WEEKS.map((w) => [w, shown(w)]), WEEKS.map((w) => [w, [`jahr-${SEASONS[w]}`]]));
  assert.deepEqual([...new Set(WEEKS.map((w) => SEASONS[w]))].sort(), ["fruehling", "herbst", "schnee", "sommernacht"]);
  // Schon beim Betreten in der Raummitte ragt es ins Bild, und Schnee sieht man auch auf dem Boden.
  game.enter(ROOM, ["lehrgang.betreten", "zeit.s1w19"]);
  const { frame, view } = game.stage.active;
  game.look(standardGoal(frame, view));
  const pane = frame.toWorld([2400, 460 - 190], 1.8).project(game.camera);
  assert.ok(Math.abs(pane.x) < 0.98, `Fensterkante bei ${pane.x.toFixed(2)}`);
  const colors = worlds.get(ROOM)!.assets.find((a) => a.id === "fensterlicht")!.grey!.map((g) => `${g.part} ${g.color}`);
  assert.equal(new Set(colors).size, 4);
});

test("FA-E-41: Belaubt ist der Baum im Fenster nur im Herbst, bei den Noten liegt Schnee, am letzten Abend vor dunklem Himmel", () => {
  const grey = worlds.get(ROOM)!.assets.filter((a) => ["lehrgang-fenster", "fensterlicht"].includes(a.id)).flatMap((a) => a.grey!.map((g) => ({ ...g, asset: a.id })));
  const shown = (flags: string[]) => grey.filter((g) => g.part && isVisible(parts[g.part]!.visibleIf, { flags: new Set(flags), inventory: new Map() }));
  const names = (...flags: string[]) => [...new Set(shown(["k1.r03.vorbei", ...flags]).map((g) => g.part))].sort();
  assert.deepEqual(names("zeit.s1w2"), ["fenster-abend", "herbst-abend", "jahr-herbst"]);
  // Prüfung, Noten am Mittag, letzter Abend, Abreise. Das Flag des Abends bleibt am Morgen stehen.
  const winter = [names("zeit.s1w19"), names("zeit.s1w20"), names("zeit.s1w20", "k1.w20.abend"), names("zeit.s1w20-morgen", "k1.w20.abend")], day = ["jahr-schnee", "schnee-tag"];
  assert.deepEqual(winter, [day, day, ["fenster-abend", "jahr-schnee"], day]);
  // Sonst flimmern zwei Böden übereinander, abends fällt Tageslicht auf die Fliesen, oder tags fehlt es.
  for (const week of WEEKS) for (const more of [[], ["k1.r03.vorbei"], ["k1.r03.vorbei", "k1.w20.abend"]]) {
    const all = shown([week, ...more]), places = all.map((g) => JSON.stringify([g.asset, g.box, g.at])), when = [week, ...more].join();
    assert.equal(new Set(places).size, places.length, `${when}: zwei Teile an derselben Stelle`);
    assert.notEqual(all.some((g) => g.part === "fenster-abend"), all.some((g) => g.asset === "fensterlicht"), `${when}: entweder dunkler Himmel oder Licht von draußen`);
  }
});

test("FA-E-41: Liegt vor dem Fenster Schnee, spricht Vita dort von Schnee und nie von Laub", (t) => {
  for (const flags of WEEKS.flatMap((week) => [[week], [week, "k1.w20.abend"]])) {
    const { runtime, enter, state } = play(t), lines: string[] = [];
    enter(ROOM, ["lehrgang.betreten", "k1.w19.begonnen", ...flags]);
    runtime.events.on("say", ({ text }) => lines.push(text));
    runtime.runEffects(hotspots["hotspot-fenster"]!.verbs.look!);
    assert.equal(lines.length, 1, flags.join());
    assert.equal(/Schnee/.test(lines[0]!), isVisible(parts["jahr-schnee"]!.visibleIf, state), `${flags.join()}: ${lines[0]}`);
  }
});

test("FA-E-40: Die Treppe führt nur dorthin, wo gerade etwas ansteht, und wer herunterkommt, steht davor", (t) => {
  const { exit, walkTo } = hotspots["hotspot-treppe"]!, spawn = spawns["von-treppe"]!;
  const climb = (flags: string[]) => { const { runtime, enter } = play(t); enter(ROOM, ["lehrgang.betreten", "festsaal.betreten", ...flags]); runtime.runEffects(exitEffects(exit!)); return runtime.state.room; };
  assert.deepEqual([climb(["zeit.s1w4"]), climb(["zeit.s1w6"])], [ROOM, "festsaal"]);
  assert.ok(Math.hypot(spawn.x - walkTo.x, spawn.y - walkTo.y) < 100);
  const back = roomOf("festsaal").hotspots!["hotspot-treppe-hinab"]!.exit!;
  assert.deepEqual([back.room, back.spawn], [ROOM, "von-treppe"]);
});

test("FA-E-41: Im Streit nennt Placere in jeder Runde das Wort, an dem der passende Konter ansetzt, auch nach einem Fehler", () => {
  const { nodes } = content.dialogs.get("r09-streit")!, words = [/gehört/i, /ihre/i, /vater/i];
  words.forEach((word, i) => {
    const round = i === 0 ? "start" : `runde-${i + 1}`, ids = Object.keys(nodes).filter((id) => id === round || id.startsWith(`runde-${i + 1}-`));
    assert.equal(ids.length, 4);
    assert.equal(nodes[round]!.options!.length, 4);
    for (const id of ids) assert.match(nodes[id]!.lines.findLast((l) => l.speaker === "placere-mel-schleimer")!.text, word, id);
  });
});
