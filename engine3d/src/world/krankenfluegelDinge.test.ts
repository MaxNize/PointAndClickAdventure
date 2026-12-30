// Krankenflügel: Teile, die einander ablösen, und Dinge, die auf einem anderen Asset stehen.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { CHEST } from "../../assets-src/krankenfluegel-ablage/index.ts";
import { DESK } from "../../assets-src/krankenfluegel-schreibtisch/desk.ts";

type Cond = { flag?: string; not?: Cond; all?: Cond[]; any?: Cond[] };
type Placed = { id: string; at: [number, number]; elevation?: number };
const read = (path: string) => JSON.parse(readFileSync(new URL(`../../kapitel2/${path}`, import.meta.url), "utf8"));
const { signals } = read("world3d/krankenfluegel/dinge.json") as { signals: Record<string, { when: Cond }> }, base = read("world3d/krankenfluegel/base.json");
const holds = (c: Cond, on: ReadonlySet<string>): boolean =>
  c.flag ? on.has(c.flag) : c.not ? !holds(c.not, on) : c.all ? c.all.every((d) => holds(d, on)) : (c.any ?? []).some((d) => holds(d, on));
const shown = (name: string, ...on: string[]) => holds(signals[name]!.when, new Set(on));
const placed = (id: string) => (base.assets as Placed[]).find((a) => a.id === `krankenfluegel-${id}`)!;

test("FA-E-32 Fehlt eine Mappe am Platz, dann genau eine, vorher und danach keine doppelt", () => {
  const there = (...on: string[]) => ["mappe-drei", "mappe-vier"].filter((name) => shown(name, "zeit.s3w4", ...on));
  assert.deepEqual(there(), ["mappe-drei", "mappe-vier"]);
  assert.deepEqual(there("k2.r03.mappe"), ["mappe-drei"]);
  assert.deepEqual(there("k2.r03.mappe", "k2.r03.mappe-3"), ["mappe-vier"]);
  assert.deepEqual(there("k2.r03.vorbei"), []);
});

test("FA-E-32 Die Plakette hängt in genau einer Fassung am Gitter", () => {
  for (const on of [[], ["k2.r08.plakette"]]) assert.notEqual(shown("plakette-matt", ...on), shown("plakette-blank", ...on));
});

test("FA-E-32 Lampe und kleine Dinge stehen auf ihrem Möbel, nicht darin und nicht daneben", () => {
  assert.equal(placed("lampe").elevation, DESK.high);
  const chest = placed("ablage"), things = ["pferde", "schuh", "brief", "gebetbuch"].map(placed);
  for (const { id, at, elevation } of things) {
    assert.equal(elevation, CHEST.high, id);
    assert.ok(Math.abs(at[0] - chest.at[0]) / 200 < CHEST.w / 2 - 0.1 && at[1] === chest.at[1], `${id} liegt neben der Truhe`);
  }
});
