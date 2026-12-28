import assert from "node:assert/strict";
import { test } from "node:test";
import type { SaveRecord } from "./record.ts";
import type { Slot } from "./slots.ts";
import { playing, quiet, saved } from "./testSession.ts";

const MINUTE = 60_000, stand = (minutes: number, more = {}) => saved({}, { run: "a", playedMs: minutes * MINUTE, ...more });
const read = (text: string | undefined) => JSON.parse(text ?? "null") as SaveRecord;
type Kept = Partial<Record<Slot, string>>;
/** Öffnet die Seite mit einem Auftrag, tut darin etwas und gibt zurück, was danach auf den Plätzen liegt. */
function play(slots: Kept, order: string | undefined, seconds = 2): Kept {
  const page = playing({ slots, ...(order && { order }) }), { runtime } = page.host, { x, y } = runtime.state.player;
  assert.ok(runtime.dispatch({ type: "walkTo", point: [x, y] }).ok);
  runtime.setFlag(`probe.${order ?? "weiter"}`);
  page.pass(seconds);
  runtime.setFlag("probe.ende");
  page.pass(2);
  return Object.fromEntries((["auto", "vorher", "raum", "1", "2", "3"] as const).flatMap((slot) => { const text = page.at(slot); return text === undefined ? [] : [[slot, text]]; }));
}

test("FA-E-59: Wer kurz in zwei Plätze hineinschaut, behält seinen langen Stand als „Vorheriges Spiel“", (t) => {
  quiet(t);
  const long = stand(60), slots = { auto: long, 1: stand(30), 2: stand(20) }, first = play(slots, "1");
  assert.equal(first.vorher, long);
  const second = play(first, "2");
  assert.equal(second.vorher, long, "der kurze Versuch auf Platz 1 verdrängt ihn nicht");
  assert.equal(play(second, "neu").vorher, long, "auch ein neues Spiel danach nicht");
  assert.deepEqual([second["1"], second["2"]], [slots["1"], slots["2"]]);
});

test("FA-E-59: Die Zeit seit dem Laden beginnt beim Laden und bei „Neues Spiel“ bei 0 und zählt beim Fortsetzen weiter", (t) => {
  quiet(t);
  const loaded = play({ auto: stand(60, { sinceLoadMs: 60 * MINUTE }), 1: stand(30, { sinceLoadMs: 30 * MINUTE }) }, "1"), { sinceLoadMs, playedMs } = read(loaded.auto);
  assert.ok(sinceLoadMs! > 0 && sinceLoadMs! < MINUTE && playedMs === 30 * MINUTE + sinceLoadMs!, `${sinceLoadMs} von ${playedMs}`);
  const on = read(play(loaded, undefined).auto);
  assert.ok(on.sinceLoadMs! > sinceLoadMs! && on.sinceLoadMs! < MINUTE, `${on.sinceLoadMs}`);
  const fresh = read(play(loaded, "neu").auto);
  assert.equal(fresh.sinceLoadMs, fresh.playedMs);
  // Wer aus dem geladenen Stand ein eigenes Spiel macht, hebt es auch auf.
  const real = play(loaded, undefined, 5 * 60);
  assert.equal(play(real, "neu").vorher, real.auto);
});

test("FA-E-59: Alte Stände ohne die Zeit seit dem Laden laden weiter und gelten mit ihrer ganzen Spielzeit", (t) => {
  quiet(t);
  const on = read(play({ auto: stand(60) }, undefined).auto);
  assert.ok(on.sinceLoadMs === on.playedMs && on.playedMs > 60 * MINUTE);
  const old = stand(8), broken = stand(9, { sinceLoadMs: "lang" });
  assert.equal(play({ auto: old, vorher: stand(60) }, "neu").vorher, old);
  assert.equal(play({ auto: broken, vorher: stand(60) }, "neu").vorher, broken, "ein kaputtes Feld macht den Stand nicht unbrauchbar");
});
