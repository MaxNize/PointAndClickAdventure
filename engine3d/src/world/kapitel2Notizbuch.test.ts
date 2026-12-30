// Das Notizbuch im Zimmer von Kapitel 2 (K2-R04): Auf den Streifen des Modells steht, was im Brett steht, sie passen zur Szene, und wie sie
// anfangs liegen, verrät nichts.
import assert from "node:assert/strict";
import test from "node:test";
import { script } from "../../assets-src/kit/script.ts";
import { GROUPS } from "../../assets-src/melodie/index.ts";
import { COLUMN, HAND, LEVELS, MARGIN, MAT, outlineOf, STRIPS, type Strip } from "../../assets-src/notizbuch-seiten/measures.ts";
import { GAMES } from "../../tools/lib/games.mjs";
import { loadGame } from "./loadGame.ts";

const { worlds, content } = loadGame(GAMES.kapitel2), look = worlds.get("zimmer")!.boards["r04-melodie"]!, def = content.boards.get("r04-melodie")!.def;
assert.ok("solution" in def);
const { pieces, places, solution } = def, strips: Record<string, Strip> = STRIPS;

test("FA-E-62: Auf jedem Streifen des Notizbuchs steht sein Satz aus dem Brett, die Töne als Striche darüber", () => {
  const written = Object.fromEntries(Object.entries(strips).map(([id, { words, tune }]) => [id, `${words.join(" ")}${tune ? ` (${tune.join(", ")})` : ""}`]));
  assert.deepEqual(written, Object.fromEntries(Object.entries(pieces).map(([id, { text }]) => [id, text])));
  for (const [id, { words, wide }] of Object.entries(strips)) for (const line of words) {
    const { width } = script(line, [0, 0], { ...HAND, hand: 0 });
    assert.ok(width <= wide - 2 * MARGIN, `„${line}“ ist ${(width * 1000).toFixed(0)} mm breit, auf „${id}“ passen ${((wide - 2 * MARGIN) * 1000).toFixed(0)}`);
  }
});

test("FA-E-62: Modell und Szene rechnen am Notizbuch mit denselben Maßen", () => {
  assert.deepEqual([look.mat.size, look.column], [[MAT.wide, MAT.deep], COLUMN]);
  for (const [id, { wide, long, outline }] of Object.entries(look.pieces)) assert.deepEqual({ wide, long, outline }, { wide: strips[id]!.wide, long: COLUMN.empty, outline: outlineOf(strips[id]!.wide) }, id);
});

test("FA-E-68: Die Zeichen an der Wand stehen im Modell auf denselben Höhen wie in den Graukästen", () => {
  const grey = worlds.get("zimmer")!.assets.find(({ id }) => id === "melodie")!.grey!, all = grey.map(({ at }) => at[1]), low = Math.min(...all), span = Math.max(...all) - low;
  GROUPS.forEach((tune, i) => assert.deepEqual(grey.filter(({ part }) => part === `r04-ton-${i + 1}`).map(({ at }) => ((at[1] - low) / span).toFixed(2)), tune.map((tone) => LEVELS[tone].toFixed(2)), `Gruppe ${i + 1}`));
});

test("FA-E-68: Am Anfang liegt im Notizbuch kein Streifen auf einem anderen, und keiner vor dem, der in der Lösung auf ihn folgt", () => {
  const lying = Object.entries(look.pieces).map(([id, p]) => ({ id, x: p.at[0], z: p.at[1], half: p.wide! / 2, rank: places.findIndex((place) => solution[place.id]!.piece === id) }));
  for (const a of lying) for (const b of lying) if (a.id < b.id) assert.ok(Math.abs(a.x - b.x) > a.half + b.half || Math.abs(a.z - b.z) > COLUMN.empty, `${a.id} liegt auf ${b.id}`);
  const down = lying.toSorted((a, b) => Math.sign(a.x) - Math.sign(b.x) || a.z - b.z), across = [0, 1, 2].flatMap((i) => [down[i]!, down[i + 3]!]);
  for (const read of [down, across]) assert.deepEqual(read.slice(1).filter(({ rank }, i) => rank === read[i]!.rank + 1).map(({ id }) => id), []);
});
