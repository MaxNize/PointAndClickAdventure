// Klang, Feuer, Schatten und Pult im Büro: Jeder Klang kommt von seinem Ort und klingt je Anlass einmal, Feder und Schritt in der Reihenfolge der Szene. Ohne Browser.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { GAMES } from "../../tools/lib/games.mjs";
import { BLOCKS } from "../features/sound/blocks/index.ts";
import { createRoomDrives } from "./drives.ts";
import { loadGame } from "./loadGame.ts";

const early = loadGame(GAMES.kapitel2), late = loadGame(GAMES.kapitel3), SCENE = "szene.s4w19-gutta-geht.auf";
type Game = typeof early;
const room = (game: Game) => game.worlds.get("buero")!;
const begun = (...chapters: number[]) => chapters.map((n) => `kapitel${n}.begonnen`);
const DAY = [...begun(1, 2), "zeit.s4w19"], EVENING = [...begun(1, 2, 3), "zeit.s5w10"];
function drives(game: Game, flags: string[]) {
  const made = createRoomDrives(room(game), game.content.rooms.get("buero")!.def);
  made.sync({ flags: new Set(flags), inventory: new Map() }, { snap: true });
  return made;
}
/** Was mit diesen Flags angeschaltet ist, ohne das, was immer klingt */
function on(game: Game, flags: string[]): string[] {
  const made = drives(game, flags), driven = new Set(Object.values(room(game).signals!).flatMap((s) => s.drives).flatMap((d) => (d.do === "sound" ? [d.sound] : [])));
  return [...driven].filter((key) => made.isOn("sounds", key)).sort();
}

test("FA-E-36 Im Büro klingt die Tür, wenn Gutta geht und wenn Vita sie öffnet, und fällt hinter ihm zu", () => {
  assert.deepEqual([on(early, DAY), on(early, [...DAY, SCENE])], [[], ["gangtuer-auf"]]);
  assert.deepEqual(on(early, [...DAY, "k2.w19.allein"]), ["gangtuer-zu", "schritte-gang"]);
  assert.ok(on(early, [...DAY, "k2.w19.allein", "k2.w19.tuer-auf"]).includes("gangtuer-auf"));
});

test("FA-E-36 Jedes Beweisstück klingt beim Hinlegen einmal, und der Schatten rückt erst hörbar, nachdem die Feder angesetzt hat", () => {
  for (const [flag, key] of [["liste", "liste"], ["zettel", "zettel"], ["buch", "buch"], ["gebetstag", "schuhe"]]) assert.deepEqual(on(early, [...DAY, `k2.w19.${flag}`]), [key]);
  const steps = JSON.parse(readFileSync(new URL("../../kapitel2/content/cutscenes/s4w19-schatten.json", import.meta.url), "utf8")).steps as { flag?: string; ms?: number }[];
  const { marks } = JSON.parse(readFileSync(new URL("../../kapitel2/world3d/buero/szenen.json", import.meta.url), "utf8")).scenes["s4w19-schatten"];
  assert.deepEqual(on(early, [...DAY, "szene.s4w19-schatten.feder"]), ["feder"]);
  const moved = steps.slice(0, steps.findIndex((s) => s.flag === "k2.w19.gebetstag")).reduce((sum, s) => sum + (s.ms ?? 0), 0) / 1000;
  assert.ok(marks.feder + BLOCKS["feder-schreibt"]!.seconds <= moved, "Feder und Dielen klingen übereinander");
});

test("FA-E-36 Klänge im Büro kommen von Tür, Pult, Kerze und Fenster, nur Kerze, Gang, Wind und Lampe klingen dauernd", () => {
  const sounds = room(late).sounds!, from: Record<string, string> = { gang: "hotspot:hotspot-tuer", siegelkerze: "pivot:siegelkerze-flamme", "gangtuer-auf": "hotspot:hotspot-tuer", "gangtuer-zu": "hotspot:hotspot-tuer", "schritte-gang": "hotspot:hotspot-tuer", schuhe: "hotspot:hotspot-tuer", feder: "hotspot:hotspot-pult", liste: "hotspot:hotspot-pult", zettel: "hotspot:hotspot-pult", buch: "hotspot:hotspot-pult", abendwind: "hotspot:hotspot-fenster", "pultlampe-brennt": "part:pultlampe-brennt" };
  for (const [key, node] of Object.entries(from)) assert.equal(sounds[key]!.node, node, key);
  const loops = Object.keys(from).filter((key) => BLOCKS[sounds[key]!.sound]!.kind === "loop").sort();
  assert.deepEqual(loops, ["abendwind", "gang", "pultlampe-brennt", "siegelkerze"]);
});

test("FA-E-34 FA-E-36 Die Pultlampe ist genau dann zu hören, wenn sie leuchtet, und beide Flammen flackern mit ihrem Licht", () => {
  for (const [game, flags, burns] of [[early, DAY, false], [late, [...EVENING.slice(0, 3)], false], [late, EVENING, true]] as const) {
    const made = drives(game, [...flags]);
    assert.deepEqual([made.isOn("lights", "pultlampe"), game === late && on(late, [...flags]).includes("pultlampe-brennt")], [burns, burns], flags.join(" "));
    assert.ok(made.isOn("lights", "siegelkerze"), "die Kerze ist aus");
  }
  const made = drives(late, EVENING);
  for (const light of ["siegelkerze", "pultlampe"]) {
    const levels = Array.from({ length: 60 }, () => { made.update(0.05); return made.lightLevel(light); });
    assert.ok(Math.min(...levels) > 0.8 && Math.max(...levels) - Math.min(...levels) > 0.02, `${light}: ${Math.min(...levels).toFixed(2)} bis ${Math.max(...levels).toFixed(2)}`);
  }
});

test("FA-E-31 Der Schatten steht vor der Tür, solange Gutta draußen und die Tür zu ist, und rückt nur mit dem Gebetstag", () => {
  const seen = (game: Game, ...flags: string[]) => { const made = drives(game, flags); return [made.shown.get("part:tuer-schatten") ?? 0, made.offsets.get("pivot:tuer-schuhe")?.x ?? 0].map((v) => Math.round(v * 100) / 100); };
  const OUT = [...DAY, "k2.w19.allein"], MOVED = [...OUT, "k2.w19.gebetstag"];
  assert.deepEqual([seen(early, ...DAY), seen(early, ...OUT), seen(early, ...MOVED), seen(early, ...MOVED, "k2.w19.tuer-auf")].map(([there, x]) => (there ? x : "fort")), ["fort", 0, -0.42, "fort"]);
  assert.equal(seen(late, ...EVENING, ...MOVED)[0], 0, "in Kapitel 3 steht noch jemand vor der Tür");
});

test("FA-E-32 Was Kapitel 3 auf das Pult legt, steckt weder in der Lampe noch in der Kerze, und die Beweise sind weggeräumt", () => {
  const { size, min } = JSON.parse(readFileSync(new URL("../../assets-out/buero-foerderung.report.json", import.meta.url), "utf8")) as Record<string, number[]>;
  const put = room(late).assets.find((a) => a.id === "buero-foerderung")!.at!, low = [put[0] / 200 + min![0]!, put[1] / 200 + min![2]!], high = [low[0]! + size![0]!, low[1]! + size![2]!];
  for (const [light, radius] of [["pultlampe", 0.081], ["siegelkerze", 0.038]] as const) {
    const [x, , z] = room(late).lights[light]!.position!, gap = Math.hypot(Math.max(low[0]! - x, 0, x - high[0]!), Math.max(low[1]! - z, 0, z - high[1]!));
    assert.ok(gap > radius, `${light}: ${gap.toFixed(3)} m`);
  }
  const made = drives(late, [...EVENING, "k2.w19.liste", "k2.w19.zettel", "k2.w19.buch", "k2.w19.gebetstag"]);
  for (const part of ["liste", "zettel", "buch", "gebetstag"]) assert.equal(made.shown.get(`part:pult-${part}`) ?? 0, 0, part);
});
