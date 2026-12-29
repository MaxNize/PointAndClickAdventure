// Nur für Tests: Laufzeit im Testraum mit einem Takt- und einem Rufspiel. Zeiten in ms ab Beginn der laufenden Runde.
import assert from "node:assert/strict";
import path from "node:path";
import { repoRoot } from "../../../../tools/check/docs/lib.mjs";
import { readContent } from "../../../../tools/content/readContent.mjs";
import { validateContent } from "../content/validate.ts";
import { createRuntime } from "../runtime/runtime.ts";

export const FILES = readContent(path.join(repoRoot(), "e2e", "fixtures", "content")).files;
export const OPEN = { type: "startTiming", timing: "spiel" };
export const set = (flag) => ({ type: "setFlag", flag }), wait = (ms) => ({ type: "wait", ms }), say = (text) => ({ type: "say", text });
/** Listen einer Runde, die nur ihren Namen melden */
export const lists = (n) => ({ before: [set(`vor${n}`)], solved: [set(`gut${n}`)], boiled: [set(`ueber${n}`)] });
const base = { schemaVersion: 1, id: "spiel", foam: 3, calm: "ruhig", boiled: [set("ueber")], solved: [set("fertig")] };

/** Schläge bei 1000 und 2000 ms von 4000, einmal zuhören, `times` Durchgänge zählen: 5000, 6000, 9000, 10000 */
export const beat = (extra = {}, rounds = [{}, {}], times = 2) => ({
  ...base, kind: "beat", windowMs: 300, easy: { after: 2, pace: 0.5, windowMs: 400 },
  rounds: rounds.map((r, i) => ({ slotMs: 1000, slots: "-xx-", listen: 1, times, calm: `k${i + 1}`, ...r })), ...extra,
});
/** Fehler zu sehen ab 3150 ms, Frist 3000 */
export const call = (extra = {}, rounds = [{}, {}]) => ({
  ...base, kind: "call", deadlineMs: 3000, stayMs: 1000, againMs: 2000, easy: { after: 2, deadlineMs: 6000 },
  calls: [{ id: "halt", text: "Halt!" }, { id: "leiser", text: "Leiser!" }],
  rounds: rounds.map((r, i) => ({ act: "zu-laut", call: "leiser", leadMs: 3000, showMs: 150, calm: `k${i + 1}`, ...r })), ...extra,
});
/** Gespräch mit einem Knoten je Runde, der bis zum letzten weiterführt */
export const calmTalk = (rounds) => ({
  schemaVersion: 1, id: "ruhig", start: "k1",
  nodes: Object.fromEntries(Array.from({ length: rounds }, (_, i) => [`k${i + 1}`, {
    lines: [{ speaker: "player", text: `Ruhig ${i + 1}` }], effects: [set(`ruhig${i + 1}`)], options: [{ id: "weiter", text: "Weiter", ...(i + 1 < rounds ? { next: `k${i + 2}` } : { end: true }) }],
  }])),
});

/** Manche Tests brechen im Inhalt absichtlich eine Regel, damit der Kern zeigt, was er dann tut. */
const ON_PURPOSE = ["content.flag-never-set", "timing.in-scene", "timing.effect-inside"];

/** `log`: gesetzte Flags des Inhalts, Wertungen und Ereignisse in ihrer Reihenfolge. `frame`: Länge eines Bilds */
export function start(def, { edit = () => {}, store, frame = 50, open = true } = {}) {
  const files = structuredClone(FILES);
  files["content/timings/spiel.json"] = def;
  files["content/dialogs/ruhig.json"] = calmTalk(def.rounds.length);
  edit(files);
  const load = () => { const { content, errors } = validateContent(files); assert.deepEqual(errors.filter((e) => !ON_PURPOSE.includes(e.code)), []); return content; };
  const rt = createRuntime(load(), { room: "testraum", spawn: "start" }, [], store), log = [], judged = [];
  rt.events.on("flagChanged", ({ flag, on }) => on && !flag.startsWith("timing.") && log.push(flag));
  rt.events.on("timingJudged", (e) => { judged.push(e); log.push(e.verdict); });
  for (const type of ["timingOpened", "timingClosed", "dialogOpened", "roomEntered", "say"]) rt.events.on(type, () => log.push(type));
  rt.events.on("error", ({ code }) => log.push(code));
  const send = (type, extra) => { const r = rt.dispatch({ type, ...extra }); return r.ok || r.error.code; };
  const at = () => rt.state.timing?.at;
  /** Bilder bis `ms` nach Rundenbeginn, das letzte endet genau dort */
  const until = (ms) => { const run = rt.state.timing?.run; while (rt.state.timing?.run === run && rt.state.timing?.phase === "play" && at() < ms) rt.tick(Math.min(frame, ms - at())); };
  /** Drückt zum Zeitpunkt `ms`: im letzten ganzen Bild davor, der Rest steht in `after` */
  const press = (type, ms, extra) => { while (at() + frame <= ms) rt.tick(frame); return send(type, { after: ms - at(), ...extra }); };
  const g = {
    rt, log, judged, send, until, load, run: (...list) => rt.runEffects(list), at, open: () => rt.state.timing,
    hit: (ms) => press("hit", ms), shout: (ms, name = "leiser") => press("call", ms, { call: name }),
    verdicts: () => judged.map((e) => e.verdict).join(" "), count: (name) => log.filter((n) => n === name).length,
    flags: () => [...rt.state.flags].filter((f) => f.startsWith("timing.spiel.")).map((f) => f.slice(13)).sort(),
    /** Spielt die laufende Runde ohne Fehler */
    win() {
      const { beat: b, call: c, run } = rt.state.timing;
      if (c) return g.shout(c.shownAt + 100);
      for (const s of b.beats) if (s.counts) g.hit(s.at);
      while (rt.state.timing?.run === run && rt.state.timing.phase === "play") rt.tick(frame);
      return true;
    },
    /** Lässt es einmal überkochen */
    boil() { const n = judged.filter((e) => e.verdict === "boiled").length; while (judged.filter((e) => e.verdict === "boiled").length === n) rt.tick(frame); },
  };
  if (open) g.run(OPEN, set("danach"));
  return g;
}
