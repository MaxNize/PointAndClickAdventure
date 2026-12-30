// Alle Wege beider Spiele, die ein Klick auslöst (FA-E-31): Der Körper, wie ihn der Spieler sieht, hält Abstand zu jeder stehenden Figur
// und kommt an. Neue Räume, Figuren und Klickziele kommen von selbst dazu.
import assert from "node:assert/strict";
import { test } from "node:test";
import { createRuntime } from "@engine/core/runtime/runtime.ts";
import { findTarget } from "@engine/core/interaction/targets.ts";
import { findPath } from "@engine/core/pathfinding/findPath.ts";
import type { Point } from "@engine/core/schema/index.ts";
import { sceneActors } from "@engine/core/scene/actors.ts";
import { GAMES } from "../../tools/lib/games.mjs";
import { createFollow, yawTo } from "../world/follow.ts";
import { loadGame, type LoadedGame } from "../world/loadGame.ts";
import { createRoomFrame } from "../world/roomFrame.ts";
import { createRuntimeHost } from "./runtimeHost.ts";

/** Mitte zu Mitte (m). Wer am Anfang oder am Ziel näher steht, etwa im Gespräch, darf es bleiben. */
const MIN = 0.75, DT = 1 / 60;
/** Geht es zwischen einem Möbel und einer Figur durch, die daran steht (Gutta am Tisch), darf es so eng werden (m). Den Platz am Ende betrifft das nicht. */
const TIGHT = 0.59;
/** Mindesttempo mitten auf dem Weg, Anteil am Tempo im Kern: Sie bleibt nicht stehen und trippelt nicht. */
const SLOWEST = 0.8;
const LESSON = ["zimmer.gutta-draussen", "korridor.betreten", "rezeptbuch.erhalten"], EXAM = [...LESSON, "pruefung.begonnen"];
/** Stände der Geschichte, zwischen denen andere Leute in den Räumen stehen */
const STORIES = { demo: { Anfang: [], "mit Vita": ["siegel.werkstatt"], "Hubert in der Werkstatt": ["hubert.in-werkstatt"] }, hauptspiel: { Anfang: [], "mit der Box": ["vorplatz.box"], "in der Prüfung": EXAM, "am Abend": [...EXAM, "pruefung.bestanden", "tag.abend"] } } as const;

type Goal = { name: string; at: Point; command: object };
type Place = LoadedGame & { room: string; flags: readonly string[] };

function hostIn({ content, room, flags }: Place, at?: Point) {
  const host = createRuntimeHost(createRuntime(content, { room, spawn: Object.keys(content.rooms.get(room)!.def.spawns)[0]! }));
  for (const flag of flags) host.runtime.setFlag(flag);
  if (at) Object.assign(host.runtime.state.player, { x: at[0], y: at[1] });
  return host;
}
function peopleIn(place: Place): { name: string; at: Point }[] {
  const { state } = hostIn(place).runtime;
  return sceneActors(place.content, place.room, state.player, state).actors.filter((a) => a.kind === "character" && a.key !== "player").map((a) => ({ name: a.ref, at: [a.x, a.y] }));
}
function goalsIn(place: Place): Goal[] {
  // „Ansehen“ steht hier für jeden Befehl, der hinläuft. Ein Ziel mit `lookFromAfar` liefe nicht los (FA-E-89).
  const { state } = hostIn(place).runtime, { hotspots = {}, characters = [], items = [] } = place.content.rooms.get(place.room)!.def;
  return [...Object.keys(hotspots), ...characters.map((c) => c.character), ...items.map((i) => i.item)].flatMap((target): Goal[] => {
    const found = findTarget(place.content, state, target);
    return found ? [{ name: target, at: [found.walkTo.x, found.walkTo.y], command: found.exit ? { type: "exit", target } : { type: "interact", target, verb: "look" } }] : [];
  });
}
/** Läuft los und meldet, wie nah der Körper jeder Figur kam und wo er steht. Am Anfang blickt sie zur nächsten Figur, der ungünstigste Fall. */
function walk(place: Place, from: Point, command: object) {
  const { runtime } = hostIn(place, from), { state } = runtime, frame = createRoomFrame(place.worlds.get(place.room)!.frame), body = createFollow(), pace = place.content.characters.get(place.content.game!.player)!.def.speed * 0.005;
  const people = peopleIn(place).map((p) => ({ ...p, foot: frame.toWorld(p.at), near: Infinity })), start = frame.toWorld(from);
  const beside = people.toSorted((a, b) => a.foot.distanceTo(start) - b.foot.distanceTo(start))[0];
  body.goTo(start, beside ? yawTo(beside.foot.x - start.x, beside.foot.z - start.z) : 0, { snap: true });
  assert.deepEqual(runtime.dispatch(command), { ok: true });
  let slowest = Infinity;
  const end = state.player.path.at(-1) ?? from;
  /** Unterwegs, bis sie steht oder durch die Tür ist */
  const going = () => state.room === place.room && state.player.path.length > 0;
  for (let sec = 0, rest = 0.5; rest > 0 && sec < 60; sec += DT) {
    if (going()) { runtime.tick(DT * 1000); if (state.room === place.room) body.goTo(frame.toWorld([state.player.x, state.player.y]), 0); } else rest -= DT;
    body.update(DT);
    if (sec > 1 && going()) slowest = Math.min(slowest, body.speed / pace);
    for (const p of people) p.near = Math.min(p.near, Math.hypot(p.foot.x - body.position.x, p.foot.z - body.position.z));
  }
  return { people, end, slowest };
}
const meters = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]) * 0.005;

for (const name of ["demo", "hauptspiel"] as const) {
  const game = loadGame(GAMES[name]!);
  for (const room of game.worlds.keys()) for (const [story, flags] of Object.entries(STORIES[name])) {
    const place: Place = { ...game, room, flags };
    test(`FA-E-31: ${name}, ${room}, ${story}: Auf jedem Weg zwischen Ankunftsorten und Klickzielen bleiben ${MIN} m zu jeder Figur`, () => {
      const goals = goalsIn(place), starts = [...Object.entries(game.content.rooms.get(room)!.def.spawns).map(([n, s]) => ({ name: n, at: [s.x, s.y] as Point })), ...goals], bad: string[] = [];
      for (const from of starts) for (const goal of goals) if (meters(from.at, goal.at) > 0.01) {
        const { people, end, slowest } = walk(place, from.at, goal.command);
        assert.deepEqual(end, goal.at, `${from.name} → ${goal.name} kommt nicht an`);
        for (const p of people) if (p.near < Math.min(MIN, meters(from.at, p.at) - 0.02, meters(goal.at, p.at) - 0.02)) bad.push(`${from.name} → ${goal.name}: ${p.near.toFixed(2)} m an ${p.name}`);
        if (slowest < SLOWEST) bad.push(`${from.name} → ${goal.name}: nur ${(slowest * 100).toFixed(0)} % Tempo`);
      }
      assert.deepEqual(bad, []);
    });
    test(`FA-E-31: ${name}, ${room}, ${story}: Ein Klick auf den Boden bei einer Figur endet mit Abstand`, () => {
      const spawn = Object.values(game.content.rooms.get(room)!.def.spawns)[0]!, from: Point = [spawn.x, spawn.y];
      for (const { at: [x, y], name: who } of peopleIn(place)) for (const [dx, dy] of [[0, 0], [60, 0], [-60, 0], [0, 60], [0, -60]] as const) {
        const { people, end } = walk(place, from, { type: "walkTo", point: [x + dx, y + dy] });
        for (const p of people) assert.ok(p.near >= Math.min(TIGHT, meters(from, p.at) - 0.02) && meters(end, p.at) >= MIN, `${p.near.toFixed(2)} m an ${p.name}, Klick bei ${who} ${dx}/${dy}, Ende ${end.map(Math.round)}`);
      }
    });
  }
}

const saal: Place = { ...loadGame(GAMES.hauptspiel), room: "pruefungssaal", flags: EXAM }, DOOR: Point = [1600, 220], TABLE: Point = [880, 650], SIDE: Point = [1600, 500];
/** Der kürzeste Weg des Kerns, ohne den Anfang */
const plain = (() => { const found = findPath(saal.content.rooms.get(saal.room)!.def.walkable, DOOR, TABLE); return found.ok ? found.path.slice(1) : []; })();
test("FA-E-31: Der Inhalt bleibt derselbe, und die Aktion am Ziel läuft wie immer", () => {
  const { runtime } = hostIn(saal, DOOR), { content } = runtime;
  assert.deepEqual(runtime.dispatch({ type: "interact", target: "hotspot-klaerwasser", verb: "look" }), { ok: true });
  assert.ok(runtime.state.player.path.length > 2, "ein Bogen");
  assert.equal(runtime.content, content);
  assert.equal(runtime.approaching, true);
  for (let i = 0; i < 600 && runtime.approaching; i++) runtime.tick(DT * 1000);
  assert.deepEqual([runtime.state.player.x, runtime.state.player.y, runtime.approaching], [...TABLE, false]);
});
test("FA-E-31: Steht die Figur nicht mehr da, geht sie den kürzesten Weg, und mitten im Bogen darf man neu klicken", () => {
  const gone = hostIn({ ...saal, flags: LESSON }, DOOR).runtime;
  gone.dispatch({ type: "walkTo", point: TABLE });
  assert.deepEqual(gone.state.player.path, plain);
  const { runtime } = hostIn(saal, DOOR);
  runtime.dispatch({ type: "walkTo", point: TABLE });
  for (let i = 0; i < 90; i++) runtime.tick(DT * 1000);
  assert.deepEqual(runtime.dispatch({ type: "walkTo", point: DOOR }), { ok: true });
});
test("FA-E-31: Ist eine Figur weitergegangen, zählt ihr neuer Platz", () => {
  const from: Point = [400, 900], to: Point = [900, 900], halfway: Point = [650, 880];
  const { runtime } = hostIn({ ...loadGame(GAMES.demo), room: "foyer", flags: ["siegel.werkstatt"] }, from);
  runtime.runEffects([{ type: "walkTo", character: "vita", x: halfway[0], y: halfway[1] }]);
  for (let i = 0; i < 300; i++) runtime.tick(DT * 1000);
  runtime.dispatch({ type: "walkTo", point: to });
  const { path } = runtime.state.player;
  assert.ok(path.length > 1 && path.every((p) => meters(p, halfway) >= MIN), JSON.stringify(path));
});
test("FA-E-31: Wege aus Effekten bleiben, wie der Inhalt sie vorgibt", () => {
  const { runtime } = hostIn(saal, DOOR);
  runtime.runEffects([{ type: "walkTo", x: TABLE[0], y: TABLE[1] }]);
  assert.deepEqual(runtime.state.player.path, plain);
});
test("FA-E-89: Ansehen aus der Ferne: Ein Weg in der Effektliste läuft auf der ganzen Fläche, nicht auf dem Streifen um die Figuren", () => {
  const entry = saal.content.rooms.get(saal.room)!, { hotspots } = entry.def, water = hotspots!["hotspot-klaerwasser"]!;
  const door = { ...water, lookFromAfar: true, verbs: { look: [{ type: "walkTo" as const, x: SIDE[0], y: SIDE[1] }] } };
  const def = { ...entry.def, hotspots: { ...hotspots, "hotspot-klaerwasser": door } }, content = { ...saal.content, rooms: new Map(saal.content.rooms).set(saal.room, { ...entry, def }) };
  const { runtime } = hostIn({ ...saal, content }, DOOR), direct = findPath(def.walkable, DOOR, SIDE);
  assert.deepEqual(runtime.dispatch({ type: "interact", target: "hotspot-klaerwasser", verb: "look" }), { ok: true });
  assert.deepEqual(runtime.state.player.path, direct.ok ? direct.path.slice(1) : []);
  assert.deepEqual(runtime.state.player.path.at(-1), SIDE);
});
