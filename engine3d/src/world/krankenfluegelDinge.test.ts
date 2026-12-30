// Krankenflügel: Teile, die einander ablösen, und Dinge, die auf einem anderen Asset stehen.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { CHEST } from "../../assets-src/krankenfluegel-ablage/index.ts";
import { SERVED } from "../../assets-src/krankenfluegel-nachttische/index.ts";
import { DESK } from "../../assets-src/krankenfluegel-schreibtisch/desk.ts";

type Cond = { flag?: string; not?: Cond; all?: Cond[]; any?: Cond[] };
type Placed = { id: string; at: [number, number]; elevation?: number };
const read = (path: string) => JSON.parse(readFileSync(new URL(`../../kapitel2/${path}`, import.meta.url), "utf8"));
const { signals } = read("world3d/krankenfluegel/dinge.json") as { signals: Record<string, { when: Cond }> }, base = read("world3d/krankenfluegel/base.json"), room = read("content/rooms/krankenfluegel/room.json");
const holds = (c: Cond, on: ReadonlySet<string>): boolean =>
  c.flag ? on.has(c.flag) : c.not ? !holds(c.not, on) : c.all ? c.all.every((d) => holds(d, on)) : (c.any ?? []).some((d) => holds(d, on));
const shown = (name: string, ...on: string[]) => holds(signals[name]!.when, new Set(on));
const placed = (id: string) => (base.assets as Placed[]).find((a) => a.id === `krankenfluegel-${id}`)!;

test("FA-E-32 Auf dem Tisch fehlt genau die Mappe, die Vita gewählt hat", () => {
  const all = [1, 3, 4, 6], there = (...on: string[]) => all.filter((nr) => holds(room.parts[`mappe-${nr}`].visibleIf, new Set(["zeit.s3w4", ...on])));
  assert.deepEqual(there(), all);
  assert.deepEqual(there("k2.r03.vorbei"), []);
  const options = read("content/dialogs/r03-mappen.json").nodes.start.options as { id: string; effects?: { type: string; flag: string }[] }[];
  // Vita darf umentscheiden: Vorher lag jede andere schon einmal beiseite
  for (const nr of all) {
    const on = new Set(all.map((n) => `k2.r03.mappe-${n}`));
    for (const { type, flag } of options.find((o) => o.id === `mappe-${nr}`)!.effects!) if (type === "setFlag") on.add(flag); else on.delete(flag);
    assert.deepEqual(there(...on), all.filter((n) => n !== nr));
  }
});

test("FA-E-32 Jede Schale steht entweder auf dem Wagen oder am Nachttisch ihres Betts", () => {
  assert.deepEqual(SERVED.map(({ nr }) => nr), [1, 3, 4, 6]);
  for (const { nr } of SERVED) for (const on of [[], [`k2.w4.schale-${nr}`]]) assert.notEqual(shown(`schale-${nr}`, "zeit.s3w4", ...on), shown(`ausgeteilt-${nr}`, "zeit.s3w4", ...on));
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

test("FA-E-31 Die nahe Ansicht der Plakette gilt nur dort: Alle anderen Ziele liegen weiter als 45 cm von ihrem Platz", () => {
  type Goal = { walkTo?: { x: number; y: number }; visibleIf?: Cond };
  const goals = Object.entries({ ...room.hotspots, ...Object.fromEntries((room.characters as (Goal & { character: string })[]).map((c, i) => [`${c.character}/${i}`, c])) }) as [string, Goal][];
  const own = room.hotspots["hotspot-plakette"].walkTo, then = new Set(["zeit.s4w11"]);
  for (const [name, { walkTo, visibleIf }] of goals) if (walkTo && (!visibleIf || holds(visibleIf, then)) && name !== "hotspot-plakette") assert.ok(Math.hypot(walkTo.x - own.x, walkTo.y - own.y) / 200 > 0.5, `Bei ${name} führe die Kamera an die Plakette`);
});
