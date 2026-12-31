// Spielt einen Weg aus `<spiel>/wege/<name>.json` ohne Browser gegen den Kern (FA-E-50). Ein Weg beginnt am Anfang des Spiels
// oder an einer Stelle (`from`) und sagt, was danach gilt (`expect`). Schritte wie im Lösungsweg (tools/content/demoPlay.mjs).
import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import { DEFAULTS, playStep, settle } from "../../../tools/content/demoPlay.mjs";
import { neverSetFlags, collectUses } from "../../../src/engine/core/content/references.ts";
import { createRuntime } from "../../../src/engine/core/runtime/runtime.ts";
import { snapshotState } from "../../../src/engine/core/runtime/state.ts";
import { checkSavedState } from "../../../src/engine/core/save/checkState.ts";
import { applySavedState } from "../../../src/engine/core/save/loadState.ts";
import { savedState } from "../../../src/engine/core/schema/state.ts";

const names = z.array(z.string().min(1)).default([]);
const waySchema = z.strictObject({
  schemaVersion: z.literal(1),
  /** Spielstand am Anfang. `onEnter` des Raums läuft nicht, wie beim Laden. */
  from: z.preprocess((v) => (v && typeof v === "object" ? { flags: [], inventory: [], ...v } : v), savedState.omit({ schemaVersion: true })).optional(),
  /** Überschrift in der Szenenauswahl für Tester (src/dev/marks.ts). Ohne sie liefert der Weg dort nichts. */
  marks: z.string().min(1).optional(),
  steps: z.array(z.looseObject({ do: z.string() })).min(1),
  /** `flags`: gesetzt. `items`: im Inventar. `without`: weder als Flag gesetzt noch im Inventar. `ended`: Spielende erreicht oder nicht. */
  expect: z.strictObject({ flags: names, items: names, without: names, ended: z.boolean().optional() })
    .refine((e) => e.ended !== undefined || e.flags.length + e.items.length + e.without.length > 0, "sagt nichts über das Ende"),
});

/** Alle Wege eines Ordners, sortiert nach Name. */
export const readWays = (dir) => fs.readdirSync(dir).filter((f) => f.endsWith(".json")).sort()
  .map((f) => ({ name: path.basename(f, ".json"), way: JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")) }));

const fail = (code, message, step = -1) => ({ code, message, step });

function readWay(way) {
  const read = waySchema.safeParse(way);
  if (read.success) return { ok: true, way: read.data };
  return { ok: false, failure: fail("way.invalid", read.error.issues.map((i) => `${i.path.join(".") || "Weg"}: ${i.message}`).join("; ")) };
}

/** Setzt die Laufzeit an den Anfang des Wegs. Ein Stand, den das Laden ablehnt, ist auch hier ein Fehler. */
function moveTo(rt, content, from) {
  if (!from) return undefined;
  const saved = { schemaVersion: 1, ...from }, wrong = checkSavedState(content, saved);
  if (wrong) return fail("way.from-invalid", `from: ${wrong.message} (${wrong.code})`);
  applySavedState(rt, saved);
  return undefined;
}

function runStep(rt, steps, i) {
  const at = `Schritt ${i + 1} ${JSON.stringify(steps[i])}`, { ok, message, error } = playStep(rt, steps[i], DEFAULTS);
  if (!ok) return fail("way.step-invalid", error ? `${at} abgelehnt: ${message} (${error.code})` : `${at}: ${message}`, i);
  return settle(rt, DEFAULTS, steps[i + 1]?.do === "skip") ? undefined : fail("way.step-stuck", `${at} kommt nicht zur Ruhe`, i);
}

/** Was am Ende anders ist als in `expect`. */
function differences({ flags, inventory, ended }, expect) {
  const has = (item) => (inventory.get(item) ?? 0) > 0;
  return [
    ...expect.flags.filter((f) => !flags.has(f)).map((f) => `Flag „${f}“ fehlt`),
    ...expect.items.filter((i) => !has(i)).map((i) => `Gegenstand „${i}“ fehlt`),
    ...expect.without.filter((n) => flags.has(n) || has(n)).map((n) => `„${n}“ dürfte es nicht geben`),
    ...(expect.ended === undefined || expect.ended === ended ? [] : [ended ? "Das Spiel ist zu Ende" : "Das Spiel ist nicht zu Ende"]),
  ];
}

/** Läuft vom Start zur Ruhe, setzt den Anfang und spielt die Schritte bis zum ersten Fehler. */
function playSteps(rt, content, { from, steps }, after) {
  rt.start();
  let failure = settle(rt, DEFAULTS) ? moveTo(rt, content, from) : fail("way.step-stuck", "Der Startraum kommt nicht zur Ruhe");
  if (!failure) after(snapshotState(rt.state), -1);
  for (let i = 0; !failure && i < steps.length; i++) {
    failure = runStep(rt, steps, i);
    after(snapshotState(rt.state), i);
  }
  return failure;
}

/**
 * Spielt `input` in `game` (von `loadGame`). `after(state, step)` sieht den Zustand am Anfang (-1) und nach jedem Schritt.
 * `watch(runtime)` kommt vor dem Start: Wer sich dort an den Ereignissen des Kerns anmeldet, sieht auch jeden Stand mitten in einem Schritt.
 * Rückgabe wie bei `playWalkthrough`, eine Abweichung von `expect` ist `failure` mit `way.unexpected`.
 */
export function playWay({ content }, input, after = () => {}, watch = () => {}) {
  const errors = [], read = readWay(input);
  if (!read.ok) return { ended: false, state: undefined, errors, failure: read.failure };
  const { way } = read, rt = createRuntime(content, { room: content.game.startRoom, spawn: content.game.startSpawn });
  rt.events.on("error", (e) => errors.push(e));
  watch(rt);
  let failure = playSteps(rt, content, way, after);
  const wrong = failure ? [] : differences(rt.state, way.expect);
  if (wrong.length) failure = fail("way.unexpected", wrong.join("; "), way.steps.length - 1);
  return { ended: rt.state.ended, state: snapshotState(rt.state), errors, failure };
}

/** Namen in `from` und `expect`, die es im Spiel nicht gibt. Ein Tippfehler in `without` fiele sonst nie auf. */
export function unknownNames({ content }, { from = {}, expect = {} }) {
  const never = (flag) => neverSetFlags({ ...collectUses(content), flagsRead: [{ flag }] }).length > 0, noItem = (item) => !content.items.has(item);
  return [
    ...[...(from.flags ?? []), ...(expect.flags ?? [])].filter(never).map((f) => `Flag „${f}“ setzt niemand`),
    ...(expect.items ?? []).filter(noItem).map((i) => `Gegenstand „${i}“ gibt es nicht`),
    ...(expect.without ?? []).filter((n) => never(n) && noItem(n)).map((n) => `„${n}“ ist weder Flag noch Gegenstand`),
  ];
}
