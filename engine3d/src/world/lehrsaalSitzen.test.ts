// Die sitzende Klasse im Lehrsaal (FA-E-51): wer wann sitzt, ob jeder Platz zur echten Bank passt und dass niemand Vita im Weg ist.
import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { restOf } from "@engine/core/scene/placement.ts";
import type { GameState } from "@engine/core/runtime/state.ts";
import { BLOCKS } from "../../assets-src/bank-links-1/blocks.ts";
import { DESK, SEAT, type Desk } from "../../assets-src/kit/benches.ts";
import { CLASS, REST, ROWS } from "../../assets-src/mitschueler/klasse.ts";
import { ROOT } from "../../tools/lib/alias.mjs";
import { blockedFloor, LIGHT, play, roomOf, targetsOf, worlds } from "./kapitel1Stage.ts";
import { METERS_PER_UNIT as U } from "./roomFrame.ts";
import { goalAt, standardGoal } from "./viewCamera.ts";

const SAAL = "lehrsaal", AUDACIA = "audacia-ferrum-neue-freundin", FIDES = "fides-stannum-neuer-freund";
const base = LIGHT.filter((f) => f !== "zeit.s1w1"), world = () => worlds.get(SAAL)!;
/** Je Stand: wer auf einem Ruheplatz sitzt, alle anderen stehen */
const TIMES: [string, string[], string[]][] = [
  ["erste Vorlesung", LIGHT, [AUDACIA, FIDES]],
  ["Techniken", [...base, "zeit.s1w1-techniken", "k1.r01.geloest"], [AUDACIA, FIDES]],
  ["Woche 2, Honors Blei", [...base, "k1.r01.geloest", "zeit.s1w2"], []],
  ["Woche 2, am Kessel", [...base, "k1.r01.geloest", "zeit.s1w2", "k1.w2.freunde"], [AUDACIA, FIDES]],
  ["Woche 4", [...base, "zeit.s1w4"], [AUDACIA, FIDES]],
  ["Woche 6", [...base, "zeit.s1w6"], [AUDACIA, FIDES]],
  ["Notenvergabe", [...base, "zeit.s1w20", "rettung.salus", "rettung.venia"], ["salus-herba-schueler-mit-kranker-mutter"]],
];
const sitters = () => roomOf(SAAL).characters!.filter((c) => c.rest !== undefined);

test("FA-E-51: Die Mitschüler sitzen in jeder Woche auf ihrer Bank, wer am Tisch, am Kessel oder an der Wand steht, steht weiter", (t) => {
  const game = play(t);
  for (const [name, flags, seated] of TIMES) {
    game.enter(SAAL, flags);
    const there = targetsOf(SAAL, game.state).filter((id) => !id.startsWith("hotspot-"));
    assert.deepEqual(there.filter((id) => restOf(roomOf(SAAL), id, game.state as GameState) !== undefined).sort(), seated, name);
  }
});

test("FA-E-51: Audacia und Fides sind auch im Sitzen gut zu treffen, von hinten und aus dem Gang", (t) => {
  const game = play(t), { frame, view } = (game.enter(SAAL), game.stage.active);
  for (const goal of [standardGoal(frame, view), goalAt(frame, world(), [1000, 880])]) for (const who of [AUDACIA, FIDES]) {
    game.look(goal);
    const { share, instead } = game.clickable(who);
    assert.ok(share > 0.3, `${who}: ${share.toFixed(2)}, dort ${instead.join()}`);
  }
});

/** Ein Platz an der Bank: `x` ab der Mitte des Pults, `aside` (Grad) dreht die Knie nach rechts. Wangen stehen wie in `lectureBench` */
function misfits(name: string, desk: Desk, x: number, z: number, aside = 0): string[] {
  const half = desk.length / 2 - 0.09, right = 0.24 + 0.45 * Math.sin((Math.max(0, aside) * Math.PI) / 180), seat = desk.seats.find((s) => Math.abs(x - s.x) <= s.length / 2 - 0.1);
  return [
    ...(seat ? [] : [`${name}: unter ihr ist keine Sitzfläche`]),
    ...(seat && Math.abs((seat.z ?? SEAT.away) - z) > 0.035 ? [`${name}: ${z.toFixed(2)} m hinter dem Pult, der Sitz steht bei ${seat.z ?? SEAT.away}`] : []),
    ...[-half, -half / 3, half / 3, half].filter((c) => c > x - 0.19 && c < x + right).map((c) => `${name}: Knie an der Wange bei ${c.toFixed(2)}`),
  ];
}
const blockAt = (id: string) => ({ block: BLOCKS[id.replace("bank-", "") as keyof typeof BLOCKS] as Desk, at: world().assets.find((a) => a.id === id)!.at! });

test("FA-E-51: Jeder Ruheplatz im Lehrsaal passt zu seiner echten Bank: Höhe, Kante, Sitzfläche darunter, Knie frei von den Wangen", () => {
  const { rests } = world(), found = sitters().flatMap((c) => {
    const id = /^bank-(links|rechts)-\d/.exec(c.rest!)![0], { block, at } = blockAt(id), rest = rests[c.rest!]!;
    assert.deepEqual([rest.height, rest.desk!.height, rest.desk!.edge], [SEAT.top, DESK.top, +(SEAT.away - DESK.depth / 2).toFixed(3)], c.rest);
    return misfits(c.character, block, (c.x - at[0]) * U, (c.y - at[1]) * U, -(rest.turn ?? 0));
  });
  assert.deepEqual(found, []);
  assert.equal(misfits("Gegenprobe", blockAt("bank-links-1").block, 0.375, SEAT.away, 25).length, 1, "die Wange fällt nicht auf");
});

test("FA-E-51: Auch die Umrisse der übrigen Klasse sitzen auf den Bänken, und alle haben mindestens 55 cm Platz", () => {
  const { at } = world().assets.find((a) => a.id === "mitschueler")!, places = CLASS.map(({ at: x, row = 1 }) => ({ row, x: at![0] + x / U, y: at![1] + ROWS[row][1] / U }));
  assert.deepEqual(CLASS.flatMap((p, i) => { const { row, x, y } = places[i]!, own = blockAt(`bank-${p.at < 0 ? "links" : "rechts"}-${row}`); return misfits(p.name, own.block, (x - own.at[0]) * U, (y - own.at[1]) * U); }), []);
  // Das Podest unter Reihe 2 ist so hoch wie das unter ihren Bänken
  for (const row of [1, 2] as const) assert.equal(world().assets.find((a) => a.id === `bank-links-${row}`)!.elevation ?? 0, ROWS[row][0]);
  // Ohne diese Angabe säßen sie auch abends da
  assert.deepEqual(world().parts.klasse, { drives: [{ do: "show", node: "part:klasse" }] });
  assert.deepEqual([REST.height, REST.desk!.height], [SEAT.top, DESK.top]);
  const near = (list: number[]) => list.sort((a, b) => a - b).slice(1).map((x, i) => (x - list[i]!) * U).filter((d) => d < 0.55);
  assert.deepEqual(near([...places.filter((p) => p.row === 1).map((p) => p.x), ...new Set(sitters().map((c) => c.x))]), []);
  assert.deepEqual(near(places.filter((p) => p.row === 2).map((p) => p.x)), []);
});

test("FA-E-51: Nur Audacia und Fides sitzen etwas zum Gang gedreht, alle anderen gerade", () => {
  const { rests } = world();
  for (const c of sitters()) assert.equal(rests[c.rest!]!.turn ?? 0, [AUDACIA, FIDES].includes(c.character) ? -25 : 0, c.character);
});

test("FA-E-51: Vita geht nie durch Sitzende, und keine Szene des Lehrsaals stellt sie auf", () => {
  const { outer } = roomOf(SAAL).walkable, seated = new Set(sitters().map((c) => c.character));
  const gap = (x: number, y: number) => Math.min(...outer.map(([ax, ay], i) => { const [bx, by] = outer[(i + 1) % outer.length]!, k = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2))); return Math.hypot(x - ax - k * (bx - ax), y - ay - k * (by - ay)) * U; }));
  for (const c of sitters()) assert.ok(gap(c.x, c.y) > 0.5, `${c.character} sitzt ${gap(c.x, c.y).toFixed(2)} m neben dem Weg`);
  assert.deepEqual(blockedFloor(SAAL), []);
  const { scenes } = JSON.parse(fs.readFileSync(`${ROOT}/kapitel1/world3d/lehrsaal/szenen.json`, "utf8")) as { scenes: Record<string, { plays?: { do: string; who?: string }[] }> };
  assert.deepEqual(Object.entries(scenes).flatMap(([name, { plays = [] }]) => plays.filter((p) => p.do === "figure" && seated.has(p.who!)).map((p) => `${name}: ${p.who}`)), []);
});
