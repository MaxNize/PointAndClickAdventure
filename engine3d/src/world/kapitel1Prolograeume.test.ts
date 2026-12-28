// Vitas Zimmer und der Korridor in Kapitel 1: Räume des Prologs mit eigenen Figuren, Sätzen und Dingen (docs/vertrag/schicht.md).
import assert from "node:assert/strict";
import test from "node:test";
import { exitEffects } from "@engine/core/effects/room/exit.ts";
import { talksOf } from "../features/director/dialogShots.ts";
import { badShot, blockedFloor, content, files, layer, play, roomOf, speakersOf, targetsOf, worlds } from "./kapitel1Stage.ts";
import { goalAt } from "./viewCamera.ts";

const DAY = ["zeit.s2w1", "k1.s2.ferien"], SCALES = ["zeit.s2w3", "k1.r08.begonnen"], WEEK2 = ["zeit.s1w2", "tag.abend", "ordo.gesehen"], LAST = ["zeit.s1w20", "tag.abend"];
const REGINA = "regina-aurum-zimmerpartnerin", HONOR = "honor-plumbum-mitschueler", DOMUS = "domus-lignum-hausmeister", FORTUNA = "fortuna-cuprum-schueler-mit-schulden";
const R08 = ["hotspot-waage", "hotspot-wolltuch", "hotspot-haarspange", "hotspot-alchemiebuch"];
/** Dialoge des Kapitels im Zimmer, die übrigen gehören dem Prolog */
const FEAST = ["kapitel1.begonnen", "tag.abend", "zeit.s2w14", "k1.s2.w20", "k1.s2.feier-vorbei"];
const TALKS = ["letzter-abend", "nachklang", "nachklang-ruhig", "r08-fortuna", "regina-ferien", "regina-gebet"];
/** Hier steht in Woche 3 von Semester 2 die Waage (K1-R08), Mitte und halbe Breite in Einheiten */
const SCALE = { at: [800, 150], half: 17 } as const;

test("FA-E-40: Zimmer und Korridor zeigen in Kapitel 1 genau dessen Ziele, jedes ist von seinem Platz aus zu treffen", (t) => {
  const game = play(t), corridor = ["hotspot-treppe", "hotspot-tuer-pruefungssaal", "hotspot-tuer-zimmer", DOMUS], room = ["hotspot-schublade", "hotspot-tuer-korridor", REGINA];
  for (const [id, flags, expected] of [["korridor", DAY, corridor], ["korridor", WEEK2, corridor], ["zimmer", DAY, room], ["zimmer", WEEK2, room], ["zimmer", LAST, [...room, HONOR]], ["zimmer", SCALES, ["hotspot-schublade", "hotspot-tuer-korridor", ...R08, FORTUNA]]] as const) {
    game.enter(id, flags);
    const { frame, world } = game.stage.active, targets = targetsOf(id, game.state), { hotspots = {}, characters = [] } = roomOf(id);
    assert.deepEqual([...targets].sort(), [...expected].sort());
    // Türen und Schublade sind gebaute Modelle, ohne Grafik gibt es sie hier nicht.
    for (const target of targets.filter((name) => game.bodyOf(name))) {
      const { walkTo } = hotspots[target] ?? characters.find((c) => c.character === target)!;
      game.look(goalAt(frame, world, [walkTo.x, walkTo.y]));
      assert.ok(game.clickable(target).share > 0.4, `${id}, ${flags.join()}: ${target}`);
    }
    for (const target of expected.filter((name) => !name.startsWith("hotspot-tuer"))) assert.ok(game.bodyOf(target), `${target} ohne Klickkörper`);
  }
});

test("FA-E-40: Treppe und Waage stehen außerhalb der Lauffläche, wer von unten kommt, steht vor der Treppe", () => {
  assert.deepEqual(blockedFloor("korridor").filter((line) => line.includes("treppe")), []);
  const { walkable: { outer }, characters = [] } = roomOf("zimmer"), [x, y] = SCALE.at, front = y + SCALE.half;
  const edges = outer.map((a, i) => [a, outer[(i + 1) % outer.length]!] as const).filter(([a, b]) => a[1] === b[1] && Math.min(a[0], b[0]) < x && x < Math.max(a[0], b[0]));
  assert.ok(Math.min(...edges.map(([a]) => a[1])) > front, "die Waage steht auf dem Weg");
  assert.deepEqual(characters.filter((c) => Math.hypot(c.x - x, c.y - y) < 60).map((c) => c.character), []);
  const { spawns, hotspots = {} } = roomOf("korridor"), { walkTo } = hotspots["hotspot-treppe"]!;
  assert.ok(Math.hypot(spawns["von-treppe"]!.x - walkTo.x, spawns["von-treppe"]!.y - walkTo.y) < 100);
});

test("FA-E-41: In den Gesprächen im Zimmer ist jedes Gesicht frei zu sehen", (t) => {
  const game = play(t), talks = talksOf(roomOf("zimmer")).filter((k) => TALKS.includes(k.dialog));
  assert.deepEqual([...new Set(talks.map((k) => k.dialog))].sort(), TALKS);
  for (const talk of talks) {
    game.enter("zimmer", talk.dialog === "letzter-abend" ? LAST : talk.dialog.startsWith("nachklang") ? FEAST : talk.dialog.includes("r08") ? SCALES : talk.dialog === "regina-ferien" ? DAY : WEEK2);
    assert.deepEqual(speakersOf(talk.dialog).flatMap((s) => badShot(game, "zimmer", talk, s)), []);
  }
});

test("FA-E-41: Abends führt aus dem Zimmer nur das Gespräch weiter, die Schublade bleibt das ganze Kapitel zu", (t) => {
  const { hotspots = {} } = roomOf("zimmer"), leave = (flags: string[]) => {
    const { runtime, enter } = play(t);
    enter("zimmer", flags);
    runtime.runEffects(exitEffects(hotspots["hotspot-tuer-korridor"]!.exit!));
    return runtime.state.room;
  };
  assert.deepEqual([leave(WEEK2), leave(LAST), leave(DAY)], ["zimmer", "zimmer", "korridor"]);
  // Benedicts Satz, wörtlich. `open` gibt es im Prolog auch, dort sagt sie etwas anderes.
  assert.match(JSON.stringify(hotspots["hotspot-schublade"]!.verbs.open), /Noch nicht\. Ich hab’s versprochen\./);
});

test("FA-E-41: Beide Abende enden dunkel, erst dann wechselt der Raum", () => {
  for (const id of ["abend-woche2", "letzter-abend-ende"]) {
    const { back, look } = worlds.get("zimmer")!.scenes[id]!, { steps } = content.cutscenes.get(id)!;
    assert.equal(back, "stay");
    assert.match(JSON.stringify([look, steps]), /zimmer\.lampe-aus/);
  }
  const { lehrgang, tore } = worlds.get("zimmer")!.passages!;
  assert.deepEqual([lehrgang!.how, tore!.how], ["schnitt", "schnitt"]);
  assert.match(JSON.stringify(worlds.get("lehrgang")!.scenes["zeit-s1w4"]!.look), /"exposure":\[\[0,0\.02\]/);
});

test("FA-E-52: Die Box der Mutter steht im Zimmer, im Inventar kann man sie in Kapitel 1 nicht haben", () => {
  // Nur eine Sequenz gibt sie her, nur der Vorplatz startet sie, und dorthin führt kein Weg.
  const BOX = "box-der-mutter", GIVES = "content/cutscenes/gutta-kommt.json", YARD = "content/rooms/vorplatz/room.json";
  const using = (pattern: RegExp) => Object.entries(files as Record<string, unknown>).filter(([file, json]) => file.endsWith(".json") && pattern.test(JSON.stringify(json))).map(([file]) => file);
  assert.deepEqual(using(new RegExp(`"addItem","item":"${BOX}"`)), [GIVES]);
  assert.deepEqual(using(/"startCutscene","cutscene":"gutta-kommt"/), [YARD]);
  assert.deepEqual(using(/"room":"vorplatz"/), []);
  assert.notEqual(content.game!.startRoom, "vorplatz");
  assert.ok(!layer!.start.inventory.some(({ item }) => item === BOX));
  assert.ok(worlds.get("zimmer")!.assets.some((a) => a.id === BOX));
});
