// Woche 2 im grauen Lehrsaal von Kapitel 1: Honors Blei am Vorführtisch (K1-R02), danach das Projekt am Kessel (K1-R03).
// Gerechnet wie die erste Vorlesung (kapitel1Stage.ts), je Stand mit den Zielen und Figuren, die es dann gibt.
import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import { evalCondition } from "@engine/core/state/conditions.ts";
import type { StateSnapshot } from "@engine/core/runtime/state.ts";
import { ROOT } from "../../tools/lib/alias.mjs";
import { playWay, readWays } from "../../tools/lib/ways.mjs";
import { talksOf } from "../features/director/dialogShots.ts";
import { badShot, blockedFloor, content, crowded, leavesPicture, LIGHT, play, roomOf, speakersOf, targetsOf } from "./kapitel1Stage.ts";
import { standardGoal } from "./viewCamera.ts";

const SAAL = "lehrsaal", HONOR = "honor-plumbum-mitschueler", DOMINAE = "dominae-feroces-klassenclown";
const W2 = [...LIGHT.filter((f) => f !== "zeit.s1w1"), "k1.r01.geloest", "zeit.s1w2"], TISCH = [...W2, "k1.r02.begonnen"], KESSEL = [...TISCH, "k1.r02.vorbei", "k1.w2.freunde", "k1.r03.begonnen", "k1.r03.kruemel"];
const STANDS: [name: string, flags: string[], there: string[], figures: string[]][] = [
  ["Honor zeigt es", W2, [], [HONOR]],
  ["am Blei", TISCH, ["hotspot-blei", "hotspot-notizen"], [HONOR]],
  ["getrennt", [...TISCH, "k1.r02.getrennt"], ["hotspot-blei", "hotspot-notizen", "hotspot-spaene"], [HONOR]],
  ["am Kessel", KESSEL, ["hotspot-kruemel", "hotspot-rezept"], ["audacia-ferrum-neue-freundin", DOMINAE, "fides-stannum-neuer-freund", HONOR, "novitas-fumus-trends-in-alchemie"]],
];
/** Ziele, die es nur in Woche 2 gibt */
const NEW = ["hotspot-blei", "hotspot-kruemel", "hotspot-notizen", "hotspot-rezept", "hotspot-spaene"];

test("FA-E-40: Klickziele in Woche 2 frei, keine Figur im Tisch", (t) => {
  const game = play(t);
  for (const [name, flags, there, figures] of STANDS) {
    game.enter(SAAL, flags);
    game.look(standardGoal(game.stage.active.frame, game.stage.active.view));
    const targets = targetsOf(SAAL, game.state);
    assert.deepEqual([targets.filter((h) => NEW.includes(h)).sort(), targets.filter((h) => !h.startsWith("hotspot-")).sort()], [there, figures], name);
    assert.deepEqual(targets.flatMap((h) => { const hit = game.aim(h); return hit === h ? [] : [`${h}: ${hit}`]; }), [], name);
  }
  assert.deepEqual([...blockedFloor(SAAL), ...leavesPicture(game, SAAL, "von-lehrgang")], []);
});

test("FA-E-40: Abends ist der Lehrsaal leer, im Unterricht steht die Klasse da. Der Leuchtstein wartet, bis alle Läden zu sind", () => {
  const seen = (part: string, flags: string[]) => evalCondition(roomOf(SAAL).parts![part]!.visibleIf!, { flags: new Set(flags), inventory: new Map() });
  assert.deepEqual([LIGHT, W2, TISCH, KESSEL].map((flags) => seen("klasse", flags)), [true, false, false, true]);
  assert.deepEqual([["lehrsaal.laden-3"], ["lehrsaal.laden-3", "lehrsaal.dunkel"]].map((flags) => seen("leuchtstein-an", flags)), [false, true]);
});

test("FA-E-37: In Woche 2 ist jedes Gesicht im Gespräch frei", (t) => {
  const game = play(t);
  const out = STANDS.flatMap(([, flags]) => {
    game.enter(SAAL, flags);
    return [...crowded(game, SAAL), ...talksOf(roomOf(SAAL), game.state).flatMap((talk) => speakersOf(talk.dialog).flatMap((speaker) => badShot(game, SAAL, talk, speaker)))];
  });
  assert.deepEqual([...new Set(out)], []);
});

test("FA-E-37: Bei Honors Auswahl sieht man ihn und das Blei, Vita verdeckt beide nicht, das Auswahlfeld auch nicht", (t) => {
  const game = play(t);
  game.enter(SAAL, TISCH);
  const { frame, world } = game.stage.active, { position: p, target: q, fov } = world.cameras["gespraech-r02-honor-player"]!, honor = roomOf(SAAL).characters!.find((c) => c.character === HONOR)!, schale = world.assets.find((a) => a.id === "r02-schale")!;
  const meters = ([x, y, z]: readonly number[]) => frame.toWorld([x! * 200, z! * 200], y!), seen = ([x, y]: readonly number[], height: number) => frame.toWorld([x!, y!], height).project(game.camera);
  game.look({ position: meters(p), target: meters(q), fov });
  const vita = seen([honor.walkTo.x, honor.walkTo.y], 1.45), face = seen([honor.x, honor.y], 1.45), lead = seen(schale.at!, 0.9);
  // Links und rechts von Vitas Mitte ragen Mütze und Kleid etwa 0,2 weit. Die Knöpfe oben rechts beginnen bei 0,85, das Auswahlfeld unten bei −0,42
  for (const [name, at] of [["Honor", face], ["Blei", lead]] as const) assert.ok(Math.abs(at.x - vita.x) > 0.24 && Math.abs(at.x) < 0.75 && at.y > -0.4 && at.y < 0.8, `${name} bei ${at.x.toFixed(2)}/${at.y.toFixed(2)}, Vita bei ${vita.x.toFixed(2)}`);
});

test("FA-G-02: Honors Blei nimmt Klärwasser, dann Bindeleim, und nur misslungenes Verbinden kostet einen Versuch", () => {
  const { way } = readWays(path.join(ROOT, "kapitel1/wege")).find((w) => w.name === "r02-ein-fehler")!, seen: string[] = [];
  const fails = (s: StateSnapshot) => s.flags.filter((f) => f.startsWith("k1.r02.fehler-")).length;
  let last = 0;
  const { failure } = playWay({ content }, way, (s: StateSnapshot, i: number) => { if (fails(s) !== last) seen.push(JSON.stringify((way as { steps: unknown[] }).steps[i])); last = fails(s); });
  assert.equal(failure ?? null, null);
  assert.deepEqual(seen, ['{"do":"useItem","item":"bindeleim","target":"hotspot-blei"}']);
});

/** Alle Witze des Rezepts: Genau eine Antwort führt weiter, jede falsche fragt dieselbe Lücke noch einmal. */
test("FA-E-41: Jede Lücke und jede Runde am Kessel hat genau eine richtige Antwort und lässt sich beliebig oft wiederholen", () => {
  for (const id of ["r03-rezept", "raetsel-r03-ruehren", "raetsel-r03-rufen"]) {
    const { nodes } = content.dialogs.get(id)!;
    for (const [name, { options = [] }] of Object.entries(nodes)) {
      if (options.length === 0) continue;
      const stage = (n: string) => n.replace(/-(falsch|schaum|klein)$/, "").replace("start", id === "r03-rezept" ? "eins" : "runde-1");
      assert.equal(options.length, 3, `${id}, ${name}`);
      assert.equal(options.filter((o) => stage(o.next ?? "ende") !== stage(name)).length, 1, `${id}, ${name}`);
    }
  }
});
