// Nur für Tests: ein Brauspiel mit erfundenen Werten (FA-E-66) in der Laufzeit aus testTiming.mjs und ein einfacher Spieler.
import { OPEN, set, start } from "./testTiming.mjs";

/** Feuer, dann Leim, Salbe und Kugel. Die Stufen 0 bis 2 kochen nie über. */
export const ROUNDS = [
  { from: 0.24, to: 0.46, holdMs: 1500 },
  { item: "leim", from: 0.24, to: 0.5, cools: 0.1, load: 0.3, holdMs: 3000 },
  { item: "salbe", from: 0.2, to: 0.42, load: -0.1, holdMs: 2000 },
  { item: "kugel", from: 0.24, to: 0.44, holdMs: 0 },
];
export const ITEMS = ["kugel", "leim", "salbe"];
/** `more`: Felder je Runde, dazu die aus `ROUNDS` */
export const brew = (extra = {}, more = []) => ({
  schemaVersion: 1, id: "spiel", kind: "heat", foam: 3, restart: "all", max: 1, start: { heat: 0.1, flame: 1 }, tauMs: 5000, backMs: 900,
  flames: [0.05, 0.3, 0.6, 1.4], tray: ITEMS.map((item) => ({ item })), easy: { after: 2, wider: 0.05, pace: 0.7, sway: 0.5 },
  calm: { flames: [0.1, 0.34, 0.6, 0.9], tauMs: 350 }, boiled: [set("ueber")], solved: [set("fertig")], rounds: ROUNDS.map((r, i) => ({ ...r, ...more[i] })), ...extra,
});
/** Flamme, die niemand hält, solange `hilfe` fehlt */
export const SWAY = { when: { not: { flag: "hilfe" } }, amp: 0.5, waves: [{ ms: 7000, part: 0.6, shift: 0 }, { ms: 4300, part: 0.4, shift: 1 }] };

/** Wohin dreht jemand die Flamme? Ist es zu kalt und wird nicht heißer, größer, sonst umgekehrt, und gegen jede schnelle Drift. */
function turn(heat, trend, { from, to }) {
  const side = heat < (from + to) / 2 ? 1 : -1, outside = heat < from || heat > to, drift = trend * side;
  return (outside && drift < 0.02) || (!outside && drift < -0.05) ? side : 0;
}

/** Wie `start`, mit allen Zutaten im Beutel. `items`: nur diese */
export function pot(def = brew(), { items = ITEMS, open = true, flags = [], ...options } = {}) {
  const g = start(def, { ...options, open: false }), { state } = g.rt, sound = [];
  g.run(...items.map((item) => ({ type: "addItem", item })), ...flags.map(set));
  g.rt.events.on("timingJudged", ({ verdict, item }) => sound.push(item ? `${verdict} ${item}` : verdict));
  const p = {
    ...g, sound, heat: () => state.timing.heat, held: () => [...state.inventory.keys()].filter((i) => ITEMS.includes(i)).sort(),
    flame: (to) => g.send("flame", { to }), drop: (item) => g.send("drop", { item }), enter: () => g.run(OPEN, set("danach")),
    /** Lässt Bilder laufen, bis `done` gilt */
    wait(done, frame = 50) { for (let t = 0; !done(); t += frame) { if (t > 300_000) throw new Error(`hängt in Runde ${state.timing?.round}, Hitze ${state.timing?.heat?.heat}`); g.rt.tick(frame); } },
    rest(ms, frame = 50) { for (let t = 0; t < ms; t += frame) g.rt.tick(frame); },
    /** Hält die Hitze wie jemand, der alle 0,9 s hinsieht, bis `done` gilt */
    cook(done) {
      let last = state.timing?.heat?.heat, t = 0;
      p.wait(() => {
        if (done()) return true;
        if (state.timing?.phase !== "play" || (t += 50) % 900) return false;
        const { heat, band, flame } = p.heat(), by = turn(heat, heat - last, band);
        last = heat;
        p.flame(Math.min(2, Math.max(0, flame + by)));
        return false;
      });
    },
    /** Bis der Kessel die nächste Zutat nimmt */
    ready() { p.cook(() => state.timing.heat.ready && state.timing.heat.fits); },
    /** Spielt die laufende Runde ohne Fehler */
    win() {
      const { timing } = state, { run, round } = timing, over = () => state.timing !== timing || timing.run !== run;
      const { item } = g.rt.content.timings.get("spiel").def.rounds[round];
      if (item) { p.ready(); p.drop(item); }
      p.cook(over);
    },
    finish() { while (state.timing) p.win(); },
    /** Kocht durch Hitze über */
    burn() { const n = g.count("boiled"); p.wait(() => state.timing.phase === "play"); p.flame(3); p.wait(() => g.count("boiled") > n); },
  };
  if (open) p.enter();
  return p;
}
