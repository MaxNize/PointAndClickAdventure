// Das graue Professorenzimmer aus Kapitel 1: Der Raum ist um die Lagertür gespiegelt, jeder Tipp des Professors nennt von Vita aus die verkehrte
// Seite. Gerechnet wie beim Lehrsaal (kapitel1Stage.ts), dazu der Zustand, nachdem er wieder draußen ist.
import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import { Box3, Vector3 } from "three/webgpu";
import { createRuntime } from "@engine/core/runtime/runtime.ts";
import type { SolveBoard } from "@engine/core/schema/index.ts";
import type { StateSnapshot } from "@engine/core/runtime/state.ts";
import { isVisible } from "@engine/core/state/conditions.ts";
import { ROOT } from "../../tools/lib/alias.mjs";
import { playWay, readWays } from "../../tools/lib/ways.mjs";
import { shotName, talksOf } from "../features/director/dialogShots.ts";
import { badShot, blockedFloor, content, crowded, leavesPicture, own, play, roomOf, speakersOf, worlds } from "./kapitel1Stage.ts";
import { standardGoal } from "./viewCamera.ts";

const ROOM = "professorenzimmer", CRETA = "creare-creta-professor-alchemie-techniken", WIDTH = 1800;
const SEARCH = ["k1.r01.gehoert", "k1.r01.begonnen"], hotspots = roomOf(ROOM).hotspots!, SPOTS = Object.keys(hotspots).filter((h) => /-(links|rechts)$/.test(h));
const other = (spot: string) => spot.replace(/(links|rechts)$/, (side) => (side === "links" ? "rechts" : "links"));
/** Wo ein Stück liegt: Nur dort setzt „Nehmen“ das Flag des Ortes. */
const PIECES = SPOTS.filter((h) => JSON.stringify(hotspots[h]!.verbs.take).includes('"addItem"'));

test("FA-E-40: Im Professorenzimmer ist jedes Klickziel aus der Standardkamera zu treffen, Laufziele liegen frei", (t) => {
  const game = play(t);
  for (const flags of [[], SEARCH, [...SEARCH, "k1.r01.schief"], [...SEARCH, "k1.r01.geloest"]]) {
    game.enter(ROOM, flags);
    game.look(standardGoal(game.stage.active.frame, game.stage.active.view));
    assert.deepEqual(Object.keys(hotspots).flatMap((h) => { const hit = game.aim(h); return hit === h ? [] : [`${h}: ${hit}`]; }), [], flags.join(", "));
  }
  assert.equal(SPOTS.length, 10);
  assert.deepEqual([...blockedFloor(ROOM), ...leavesPicture(game, ROOM, "von-lehrgang"), ...crowded(game, ROOM)], []);
});

test("FA-E-40: Im Professorenzimmer liegt jeder Fundort spiegelbildlich zu einem anderen und sieht aus wie sein Nachbar", () => {
  const place = (h: string) => worlds.get(ROOM)!.assets.find((a) => a.id === h.replace("hotspot-", "fundort-"))!, at = SPOTS.map((h) => place(h).at!);
  assert.deepEqual(at.filter(([x, y]) => !at.some(([mx, my]) => x + mx === WIDTH && y === my)), []);
  assert.deepEqual(SPOTS.filter((h) => JSON.stringify([place(h).grey![0]!.box, hotspots[h]!.verbs.look]) !== JSON.stringify([place(other(h)).grey![0]!.box, hotspots[other(h)]!.verbs.look])), []);
});

test("FA-E-40: Jeder Tipp des Professors nennt die verkehrte Seite, bei den Fundorten, beim Bart und bei der Kerbe", () => {
  const { nodes } = content.dialogs.get("r01-tipps")!, said = nodes.wo!.lines.map((l) => l.text);
  const named = ["regal", "sessel", "globus", "kiste", "teppich"].map((place) => {
    const line = said.find((l) => l.toLowerCase().includes(place))!;
    return `hotspot-${place}-${/links|linke/i.test(line) ? "links" : "rechts"}`;
  });
  assert.equal(said.length, 5);
  assert.deepEqual(PIECES.toSorted(), named.map(other).toSorted());
  assert.deepEqual(nodes.aussehen!.lines.map((l) => l.text), ["Der Bart zeigt nach links.", "Und die Kerbe sitzt rechts."]);
  // Das Brett am Werktisch passt zu den Tipps.
  const { solution, turns } = content.boards.get("schluessel")!.def as SolveBoard, look = worlds.get(ROOM)!.boards.schluessel!;
  for (const { piece, turn = 0 } of Object.values(solution)) assert.equal((turn + (look.pieces[piece]!.turned ?? 0)) % turns!, 0, piece);
});

test("FA-E-37: Im Professorenzimmer ist Vita in jedem Gespräch frei zu sehen, vom Professor nur sein Auge im Schlüsselloch", (t) => {
  const game = play(t), { cameras } = worlds.get(ROOM)!;
  game.enter(ROOM, SEARCH);
  const talks = talksOf(roomOf(ROOM));
  assert.deepEqual([...new Set(talks.map((k) => k.dialog))].sort(), ["r01-tipps", "r01-tuer", "r06-lager"]);
  assert.deepEqual([...new Set(talks.flatMap((k) => badShot(game, ROOM, k, "player")))], []);
  const { frame } = game.stage.active, eye = frame.toWorld([900 + 0.34 * 200, 0.1 * 200], 1.05);
  for (const { dialog } of talks.filter((k) => speakersOf(k.dialog).includes(CRETA))) {
    const { position, target, fov } = cameras[shotName(dialog, CRETA)]!, from = frame.toWorld([position[0] * 200, position[2] * 200], position[1]);
    game.look({ position: from, target: frame.toWorld([target[0] * 200, target[2] * 200], target[1]), fov });
    const seen = eye.clone().project(game.camera);
    assert.ok(Math.abs(seen.x) < 0.6 && Math.abs(seen.y) < 0.6, `Auge bei ${seen.x.toFixed(2)}/${seen.y.toFixed(2)}`);
    assert.equal(game.blockedAt(from, eye.clone().lerp(from, 0.05)), undefined);
  }
});

test("FA-E-40: Das Zimmer steht neben dem Lehrsaal, nicht darin", () => {
  const boxOf = (id: string) => { const { position: [x, , z], rotationY = 0, outline } = worlds.get(id)!.frame, turn = (rotationY * Math.PI) / 180; return new Box3().setFromPoints(outline!.map(([a, b]) => new Vector3(a / 200, 0, b / 200).applyAxisAngle(new Vector3(0, 1, 0), turn).add(new Vector3(x, 0, z)))); };
  // Ohne die Räume des Prologs: Ohne gemeinsame Tür dürfen sich Räume überlappen (docs/vertrag/wechsel.md).
  const ids = [...own], shrunk = new Map(ids.map((id) => [id, boxOf(id).expandByScalar(-0.01)]));
  for (const b of shrunk.values()) { b.min.y = -1; b.max.y = 1; }
  assert.deepEqual(ids.flatMap((a, i) => ids.slice(i + 1).filter((b) => shrunk.get(a)!.intersectsBox(shrunk.get(b)!)).map((b) => `${a}/${b}`)), []);
});

test("FA-E-41: Wer danach zurückkommt, findet Creta nicht mehr hinter der Lagertür, auf jedem Weg", () => {
  const ways = readWays(path.join(ROOT, "kapitel1/wege")).filter(({ name }) => name.startsWith("r01-"));
  assert.equal(ways.length, 5);
  for (const { name, way } of ways) {
    const steps = (way as { steps: Array<{ do: string; target?: string }> }).steps, out = steps.findIndex((s) => s.do === "exit" && s.target === "hotspot-tuer-lehrgang");
    // Direkt nach der Befreiung, noch im Zimmer, und nach einem Gang hinaus und wieder hinein.
    const states: StateSnapshot[] = [], back = { ...way, steps: steps.slice(0, out + 1), expect: { flags: ["k1.r01.geloest"] } };
    assert.equal(playWay({ content }, back, (s) => states.push(s)).failure, undefined, name);
    const inside = states.at(-2)!, from = { room: ROOM, player: { x: 1600, y: 240, facing: "left" }, flags: inside.flags, inventory: [] };
    const again = playWay({ content }, { schemaVersion: 1, from, steps: [{ do: "exit", target: "hotspot-tuer-lehrgang" }, { do: "exit", target: "hotspot-tuer-professorenzimmer" }], expect: { flags: ["k1.r01.geloest"] } });
    assert.deepEqual([again.failure, again.state!.room], [undefined, ROOM], name);
    for (const state of [inside, again.state!]) {
      const flags = new Set(state.flags), there = roomOf(ROOM).characters!.filter((c) => isVisible(c.visibleIf, { flags, inventory: new Map(Object.entries(state.inventory)) }));
      assert.deepEqual([there.map((c) => c.character), flags.has("k1.r01.tuer-auf")], [[], false], name);
    }
    const lehrsaal = roomOf("lehrsaal").characters!.find((c) => c.character === CRETA)!;
    assert.ok(isVisible(lehrsaal.visibleIf, { flags: new Set(inside.flags), inventory: new Map() }));
  }
});

test("FA-E-47: Der Werktisch sagt, wie viele Stücke noch fehlen, egal welche schon da sind", () => {
  const table = hotspots["hotspot-werktisch"]!, item = "abgebrochener-schluessel", flags = PIECES.map((h) => `k1.r01.stueck-${h.split("-")[1]}`);
  const gaps = ["", "Eine Lücke ist", "Zwei Lücken sind", "Drei Lücken sind", "Vier Lücken sind"];
  for (let mask = 1; mask < 2 ** flags.length - 1; mask++) {
    const found = flags.filter((_, i) => mask & (1 << i));
    for (const effects of [table.verbs.use!, table.useItem![item]!]) {
      const runtime = createRuntime(content, { room: ROOM, spawn: "von-lehrgang" }), said: string[] = [];
      runtime.events.on("say", ({ text }) => said.push(text));
      for (const flag of ["k1.r01.begonnen", ...found]) runtime.setFlag(flag);
      runtime.runEffects([...found.map(() => ({ type: "addItem", item }) as const), ...effects]);
      assert.deepEqual(said, [`Ich lege aus, was ich habe. ${gaps[flags.length - found.length]} noch da.`], found.join(", "));
    }
  }
});

test("FA-E-41: Creta lobt den geraden Schlüssel als gerade und nur den schiefen als krumm", () => {
  for (const [flag, praise] of [["k1.r01.gerade", "Gerade, und selbst gemacht. Das ist mir lieber als gekauft."], ["k1.r01.schief", "Krumm, aber selbst gemacht. Das ist mir lieber als perfekt."]] as const) {
    const runtime = createRuntime(content, { room: ROOM, spawn: "von-lehrgang" }), said: string[] = [];
    runtime.events.on("say", ({ text }) => said.push(text));
    runtime.setFlag(flag);
    runtime.runEffects([{ type: "startCutscene", cutscene: "r01-frei" }]);
    for (let i = 0; i < 600; i++) runtime.tick(100);
    assert.deepEqual(said.filter((s) => s.includes("selbst gemacht")), [praise], flag);
  }
});
