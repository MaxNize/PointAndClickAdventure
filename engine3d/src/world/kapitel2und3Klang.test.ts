// Wann die Klänge aus Krankenflügel, Labor und vom Platz am Abend erklingen. Wie sie klingen, prüft `kapitel2und3.test.ts` bei den Bausteinen.
import assert from "node:assert/strict";
import test from "node:test";
import { GAMES } from "../../tools/lib/games.mjs";
import { GROWS } from "../features/sound/blocks/ausklang.ts";
import { planRoom } from "../features/sound/cues.ts";
import { createSwitches } from "../features/sound/switched.ts";
import { createRoomDrives } from "./drives.ts";
import { loadGame } from "./loadGame.ts";

const load = (game: typeof GAMES.kapitel2, id: string) => {
  const { worlds, content } = loadGame(game), room = worlds.get(id)!, { def } = content.rooms.get(id)!, cues = planRoom(room);
  /** Dauerklänge, Takte und Geräusche, die mit diesen Flags angeschaltet sind */
  const on = (...flags: string[]) => {
    const drives = createRoomDrives(room, def);
    drives.sync({ flags: new Set(flags), inventory: new Map() }, { snap: true });
    return new Set([...cues.loops, ...cues.timed, ...cues.switched].map((c) => c.key).filter((k) => drives.isOn("sounds", k)));
  };
  return { room, content, cues, on };
};
const NIGHT = ["zeit.s3w4", "k2.w4.nacht"], BED = ["raumton", "bett", "leinen"];

test("FA-E-36: Im Krankenflügel atmen Schlafende nur nachts, und der Henkel quietscht nur, solange die Lampe getragen wird", () => {
  const { on, cues } = load(GAMES.kapitel2, "krankenfluegel"), has = (keys: string[], ...flags: string[]) => keys.map((k) => on(...flags).has(k));
  assert.deepEqual(has(BED, ...NIGHT), [true, true, true]);
  for (const day of [["zeit.s3w4"], ["zeit.s4w11"], [...NIGHT, "k2.r03.vorbei"]]) assert.deepEqual(has(BED, ...day), [false, false, false], day.join(" "));
  assert.deepEqual([has(["henkel"], ...NIGHT), has(["henkel"], ...NIGHT, "k2.w4.runde")], [[false], [true]]);
  assert.ok(cues.timed.some((c) => c.key === "henkel") && cues.loops.some((c) => c.key === "raumton"));
});

test("FA-E-36: Jede Schale klingt einmal an ihrem Bett, der Löffel bei der Suppe", () => {
  const { room, on } = load(GAMES.kapitel2, "krankenfluegel");
  for (const bed of [1, 3, 4, 6]) {
    assert.equal(room.sounds[`schale-${bed}`]!.node, `hotspot:hotspot-bett-${bed}`);
    assert.deepEqual([...on("zeit.s3w4", `k2.w4.schale-${bed}`)].filter((k) => k.startsWith("schale-")), [`schale-${bed}`]);
  }
  assert.ok(on("k2.r08.suppe").has("suppe") && !on("zeit.s4w11").has("suppe"));
});

test("FA-E-36: Im Labor gurgelt das Becken, und erst danach schluckt es den Rest", () => {
  const { on, cues } = load(GAMES.kapitel3, "kellerraum"), keys = on("zeit.s6w2", "k3.r01.geloest"), rest = cues.switched.find((c) => c.key === "schluckt")!, drain = cues.switched.find((c) => c.key === "laeuft-leer")!;
  assert.ok(keys.has("laeuft-leer") && keys.has("schluckt"));
  const heard = createSwitches(), after = rest.block.after!;
  heard("schluckt", false, 0, { after });
  assert.deepEqual([heard("schluckt", true, 1, { after }), heard("schluckt", true, 1 + after - 0.1, { after }), heard("schluckt", true, 1 + after, { after })], [false, false, true]);
  assert.ok(after > 3 && after < drain.block.seconds, "schließt an, bevor das Gurgeln verklungen ist");
  for (const n of [1, 2, 3, 4]) assert.deepEqual([...on(`k3.r01.stimme-${n}`)].filter((k) => k.startsWith("tief-")), [`tief-${n}`]);
});

test("FA-E-36: Am Abendplatz dauert das Grollen so lange wie das Bild, mit dem es endet, und der Raum hat keinen Hall", () => {
  const { cues, content } = load(GAMES.kapitel3, "platz-abend"), key = "s6w5-ankommen", steps = content.cutscenes.get(key)!.steps;
  assert.equal(cues.named.get(key)!.block.seconds, GROWS);
  assert.deepEqual(steps.map((s) => s.type), ["setFlag", "wait", "clearFlag"]);
  assert.equal((steps[1] as { ms: number }).ms, GROWS * 1000);
  assert.equal(cues.hall, undefined, "Nachhall klänge nach dem Schnitt weiter");
});

test("FA-E-73: Kellerflügel: Die Schritte enden vor dem einzelnen Schritt, und der Klang der Dunkelheit kommt genau mit dem Licht", () => {
  const { room, content, cues, on } = load(GAMES.kapitel2, "kellerfluegel"), block = (key: string) => cues.switched.find((c) => c.key === key)!.block, MOOD = ["stimmung-a", "stimmung-a-2", "stimmung-b"];
  /** Wann welcher dieser Klänge in der Sequenz angeht (ms), beim ersten Mal und ohne die Dauer der Sätze */
  const starts = (id: string) => {
    const flags = new Set<string>(), begun: [string, number, string][] = []; let ms = 0, before = new Set<string>();
    for (const s of content.cutscenes.get(id)!.steps.flatMap((x) => (x.type === "if" ? x.then : [x]))) {
      if (s.type === "wait") ms += s.ms;
      if (s.type === "setFlag") flags.add(s.flag);
      if (s.type === "clearFlag") flags.delete(s.flag);
      const now = on(...flags);
      for (const k of MOOD) if (now.has(k) && !before.has(k)) begun.push([k, ms, "flag" in s ? `${s.type} ${s.flag}` : s.type]);
      before = now;
    }
    return begun;
  };
  const [walk, last, ...rest] = starts("r07-kreuzung-2");
  assert.deepEqual([walk![0], last![0], rest], ["stimmung-a", "stimmung-a-2", []]);
  assert.ok(last![1] - walk![1] >= block("stimmung-a").seconds * 1000 + 500, "dazwischen ist es mindestens eine halbe Sekunde still");
  assert.deepEqual(starts("r07-versteckt").map(([k, , step]) => [k, step]), [["stimmung-b", "clearFlag k2.keller.takt-b"]]);
  assert.deepEqual(MOOD.map((k) => room.sounds[k]!.sound), ["keller-gang-zwei", "keller-gang-zwei-schluss", "keller-nah"]);
});
