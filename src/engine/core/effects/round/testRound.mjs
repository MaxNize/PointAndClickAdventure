// Nur für Tests: Laufzeit in einem Saal mit einem Gast, zwei Wächtern und einer Schrittrunde, geladen wie im Spiel.
import assert from "node:assert/strict";
import { loadContent } from "../../content/load.ts";
import { createRuntime } from "../../runtime/runtime.ts";
import { placementOf } from "../../scene/placement.ts";
import { memorySaveStore } from "../../save/saveStore.ts";

export const flag = (name) => ({ type: "setFlag", flag: name });
export const STEP = { type: "stepRound", round: "runde" }, RESET = { type: "resetRound", round: "runde" };
export const task = (name) => ({ type: "startTask", round: "runde", task: name });

const point = (x) => ({ x, y: 900, facing: "right" });
/** Weg über fünf Punkte, Aufgaben mit 1, 2 und 3 Schritten Arbeit am 2., 3. und 4. Punkt */
export const walk = (extra = {}) => ({
  schemaVersion: 1, id: "runde", room: "saal", rule: "walk", figure: "gast", path: [1, 2, 3, 4, 5].map((n) => ({ id: `p${n}`, ...point(500 + n * 100) })),
  tasks: { a: { at: "p2", steps: 1, done: [flag("a.fertig")] }, b: { at: "p3", steps: 2 }, c: { at: "p4", steps: 3 } },
  bell: { after: 10, effects: [flag("glocke")] }, onTime: [flag("rechtzeitig")], late: [flag("verspaetet")], ...extra,
});
/** Posten bei 600 und 1400, je ein Kreis über die ganze Breite des Saals */
export const post = (extra = {}) => ({
  schemaVersion: 1, id: "runde", room: "saal", rule: "post",
  figures: [{ figure: "links", zone: { x: 600, y: 850, radius: 160 } }, { figure: "rechts", zone: { x: 1400, y: 850, radius: 160 } }],
  tasks: { nah: { ...point(900), steps: 1 }, fern: { ...point(1700), steps: 1 } }, spotted: [flag("erwischt")], ...extra,
});

const say = { type: "say", text: "Aha." };
const character = (id) => ({ schemaVersion: 1, id, name: id, speed: 400, height: 300, textColor: "#ffffff", pivots: { side: {}, front: {}, back: {} } });
const place = (id, x, extra) => ({ character: id, ...point(x), walkTo: { x: x - 50, y: 850 }, verbs: { look: [say] }, ...extra });

export function filesOf(def, edit = () => {}) {
  const room = (id, characters) => ({
    schemaVersion: 1, id, name: id, walkable: { outer: [[100, 700], [1900, 700], [1900, 1000], [100, 1000]] }, depth: { far: { y: 700, scale: 1 }, near: { y: 1000, scale: 1 } },
    spawns: { start: { x: 200, y: 850, facing: "right" } }, characters,
    hotspots: { "hotspot-ende": { name: "Ende", walkTo: { x: 1850, y: 850 }, verbs: { look: [say], use: [flag("durch")] } } },
  });
  const files = {
    "content/game.json": { schemaVersion: 1, title: "T", startRoom: "saal", startSpawn: "start", player: "lio", defaults: { look: "Aha.", useItem: "Nein.", give: "Nein.", combine: "Nein." }, text: { minMs: 100, msPerChar: 1 } },
    "content/rooms/saal/room.json": room("saal", [place("gast", 500), place("links", 600), place("rechts", 1400)]), "content/rooms/flur/room.json": room("flur", []),
    "content/rooms/saal/room.svg": "<svg/>", "content/rooms/flur/room.svg": "<svg/>", "content/rounds/runde.json": def,
    ...Object.fromEntries(["lio", "gast", "links", "rechts"].map((id) => [`content/characters/${id}/character.json`, character(id)])),
  };
  edit(files);
  return files;
}

/** `log`: gesetzte Flags des Inhalts, Fehler und entfallene Wege. `jumps`: Flags, bei denen eine Figur keinen Platz hatte oder stand, wohin sie nicht gegangen ist */
export function start(def, { edit, store = memorySaveStore() } = {}) {
  const { content, errors } = loadContent(filesOf(def, edit));
  assert.deepEqual(errors, []);
  const rt = createRuntime(content, { room: "saal", spawn: "start" }, [], store), log = [], jumps = [];
  const room = () => content.rooms.get("saal").def, spot = (who) => rt.state.figures.get(`figur-${who}`) ?? placementOf(room(), who, rt.state);
  const WHO = ["gast", "links", "rechts"], stood = new Map();
  let steady = false;
  rt.events.on("flagChanged", ({ flag: name, on }) => {
    if (on && !name.startsWith("round.")) log.push(name);
    if (!steady) return;
    for (const who of WHO) if (!placementOf(room(), who, rt.state) || spot(who).x !== stood.get(who)) jumps.push(`${name} ${who}`);
  });
  rt.events.on("actorMoved", ({ actor, x }) => stood.set(actor.replace("figur-", ""), x));
  rt.events.on("error", ({ code }) => log.push(code));
  rt.events.on("approachDropped", () => log.push("entfallen"));
  const settle = () => { for (let i = 0; i < 2000 && (rt.busy || rt.approaching || rt.state.player.path.length > 0); i++) rt.tick(20); assert.equal(rt.busy, false); };
  const run = (...effects) => { rt.runEffects(effects); settle(); };
  const act = (...effects) => { for (const who of WHO) stood.set(who, spot(who).x); steady = !effects.includes(RESET); run(...effects); steady = false; };
  return { rt, log, jumps, run, act, settle, store, x: (who) => spot(who).x, flags: () => [...rt.state.flags].filter((f) => f.startsWith("round.")).sort(), count: (name) => log.filter((n) => n === name).length };
}
