// Was in einem Raum zusammen klingen kann, für den Schritt „klang“ (FA-E-52). Ohne Browser: Lösungsweg und Wege laufen gegen den
// Spielkern, und dieselben Drives wie im Spiel sagen je Stand, welche Klänge an sind. Was die Wege nicht zeigen, zählt streng.
import fs from "node:fs";
import path from "node:path";
import { WALKTHROUGH_FILE } from "../../../tools/content/demoPlay.mjs";
import { planRoom } from "../../src/features/sound/cues.ts";
import { actorState } from "../../src/world/clips.ts";
import { createRoomDrives } from "../../src/world/drives.ts";
import { allDrives } from "../../src/world/roomChecks.ts";
import { ROOT } from "../lib/alias.mjs";
import { playWay, readWays } from "../lib/ways.mjs";

/** @typedef {ReadonlySet<string>} Keys Schlüssel aus sounds.json */
/** @typedef {{ all: string[], conditional: Keys, tails: Keys, once: Keys, own: Keys }} RoomSounds
 * `conditional`: ein Drive schaltet ihn. `once`: davon die Einzelklänge, `tails`: die im Takt. `own`: gehört zum Spiel selbst, nicht zu einem darunter. */

const EVENTS = ["roomEntered", "flagChanged", "inventoryChanged", "cutsceneStarted", "cutsceneEnded", "dialogOpened", "dialogClosed", "timingOpened", "timingJudged", "timingClosed"];
const drivenBy = (room) => new Set(allDrives({ parts: {}, signals: {}, ...room }).flatMap(({ drive }) => (drive.do === "sound" ? [drive.sound] : [])));

/** Klänge eines Raums. `files`: die Dateien des Spiels allein. Schaltet es einen geerbten Klang selbst, ist es auch seiner. @returns {RoomSounds} */
export function soundsOf(room, files = []) {
  const cues = planRoom(room), driven = drivenBy(room), keys = (list) => new Set(list.map((c) => c.key).filter((key) => driven.has(key)));
  const own = new Set(files.flatMap((json) => [...Object.keys(json.sounds ?? {}), ...drivenBy({ parts: json.parts ?? {}, signals: json.signals ?? {} })]));
  return { all: Object.keys(room.sounds), conditional: keys([...cues.loops, ...cues.timed, ...cues.switched]), tails: keys(cues.timed), once: keys(cues.switched), own };
}

/** Alle Teilmengen, die leere zuerst */
const subsets = (list) => list.reduce((all, x) => [...all, ...all.map((s) => [...s, x])], [[]]);

/** Hört einem Raum zu: Zustand des Kerns → Schlüssel der bedingten Klänge, die gerade an sind. Marken einer Szene (`szene.<id>.<marke>`)
 * kennt der Kern nicht. Solange sie oder ihr Zeitspiel läuft, zählt deshalb alles, was mit irgendeiner Auswahl ihrer Marken an ist. */
export function listener(world, def, { conditional }) {
  const drives = createRoomDrives(world, def), known = new Map(), sets = new Map();
  const marks = Map.groupBy(new Set(JSON.stringify([world.signals, def]).match(/szene\.[^."]+\.[^"]+/g) ?? []), (flag) => flag.split(".")[1]);
  return (state) => {
    const running = [...state.cutscenes, state.timing?.timing, state.dialog?.dialog].filter(Boolean);
    const key = JSON.stringify([running, [...state.flags], [...state.inventory]]);
    if (known.has(key)) return known.get(key);
    // `-still` ist die Fassung einer Szene für „Bewegung verringern“
    const flags = running.flatMap((id) => [id, `${id}-still`]).flatMap((id) => marks.get(id) ?? []), on = new Set();
    for (const reached of subsets(flags)) {
      drives.sync(actorState(state, reached), { snap: true });
      for (const sound of conditional) if (drives.isOn("sounds", sound)) on.add(sound);
    }
    // Gleiches ist dieselbe Menge, daran erkennt `visitsOf` einen neuen Stand.
    const heard = [...on].sort().join();
    known.set(key, sets.get(heard) ?? on);
    if (!sets.has(heard)) sets.set(heard, on);
    return known.get(key);
  };
}

/** Spielt Lösungsweg und Wege. @returns {{ visits: Map<string, Keys[][]>, errors: string[] }} je Raum jeder Aufenthalt als Folge dessen, was an war */
export function visitsOf(game, ways, listeners) {
  const visits = new Map([...listeners.keys()].map((room) => [room, []])), errors = [];
  for (const { name, way } of ways) {
    let room, visit;
    const { failure } = playWay(game, way, undefined, (rt) => {
      const note = () => {
        const { state } = rt, listen = listeners.get(state.room);
        if (state.room !== room) { room = state.room; visit = undefined; }
        // Bis zu ihrem Flag gilt nicht die Schicht, sondern das Spiel darunter, und das prüft seine Stände selbst.
        if (!listen || (game.layer && !state.flags.has(game.layer.since))) return;
        if (!visit) visits.get(room).push((visit = []));
        const on = listen(state);
        if (visit.at(-1) !== on) visit.push(on);
      };
      for (const event of EVENTS) rt.events.on(event, note);
    });
    if (failure) errors.push(`Weg „${name}“ bricht ab, seine Klänge fehlen der Prüfung: ${failure.message} (${failure.code})`);
  }
  return { visits, errors };
}

/** Was in einem Aufenthalt zusammen klingt, je Stand. Ein Einzelklang zählt ab dem Stand davor bis zum Verlassen des Raums: Er setzt ein,
 * während das Vorige noch ausklingt, und wie viele Stände der Spieler schafft, bis er verhallt ist, sagt kein Weg. Was im Takt klingt,
 * zählt aus demselben Grund noch im nächsten Stand. Dauerklänge blenden gegenläufig über und werden dabei zusammen nicht lauter. */
export function inVisit(visit, { once, tails }) {
  const heard = new Set();
  return visit.map((on, i) => {
    for (const key of [...on, ...(visit[i + 1] ?? [])]) if (once.has(key)) heard.add(key);
    return new Set([...on, ...heard, ...[...(visit[i - 1] ?? [])].filter((key) => tails.has(key))]);
  });
}

/** Ohne doppelte Mengen und ohne solche, die ganz in einer anderen stecken @param {Keys[]} sets */
export function widest(sets) {
  const kept = [];
  for (const set of [...sets].sort((a, b) => b.size - a.size)) if (!kept.some((k) => set.isSubsetOf(k))) kept.push(set);
  return kept;
}

/** Mengen, die gemeinsam gemischt werden. War in dem Raum kein Weg, ist es eine Menge mit allem. @param {RoomSounds} sounds @param {Keys[][]} visits @returns {string[][]} */
export function mixesOf(sounds, visits = []) {
  const { all, conditional, own } = sounds, reached = new Set(visits.flat().flatMap((on) => [...on]));
  if (!visits.length) return [all];
  // Ein eigener Klang, den kein Weg erreicht, zählt überall mit. Einen geerbten prüft das Spiel, dem er gehört.
  const always = all.filter((key) => !conditional.has(key) || (own.has(key) && !reached.has(key)));
  return widest(visits.flatMap((visit) => inVisit(visit, sounds))).map((set) => all.filter((key) => set.has(key) || always.includes(key)));
}

/** Räume des Spiels mit Klängen und ihre Mengen. Ohne Ordner `wege/` sind zu wenige Stände bekannt, dann klingt wie früher alles zugleich.
 * @param {import("../../src/world/loadGame.ts").LoadedGame} game @returns {{ mixes: Record<string, string[][]>, errors: string[] }} */
export function roomMixes(game, { content, world }) {
  const dir = path.resolve(ROOT, content, "../wege"), rooms = fs.readdirSync(path.resolve(ROOT, world)).filter((id) => Object.keys(game.worlds.get(id)?.sounds ?? {}).length);
  if (!fs.existsSync(dir)) return { mixes: Object.fromEntries(rooms.map((id) => [id, [Object.keys(game.worlds.get(id).sounds)]])), errors: [] };
  const filesOf = (id) => Object.entries(game.world.ownFiles).flatMap(([file, json]) => (file.startsWith(`world3d/${id}/`) ? [json] : []));
  const sounds = new Map(rooms.map((id) => [id, soundsOf(game.worlds.get(id), filesOf(id))]));
  const listeners = new Map(rooms.map((id) => [id, listener(game.worlds.get(id), game.content.rooms.get(id).def, sounds.get(id))]));
  const solution = { name: WALKTHROUGH_FILE, way: { ...game.files[WALKTHROUGH_FILE], expect: { ended: true } } };
  const { visits, errors } = visitsOf(game, [solution, ...readWays(dir)], listeners);
  return { mixes: Object.fromEntries(rooms.map((id) => [id, mixesOf(sounds.get(id), visits.get(id))])), errors };
}
