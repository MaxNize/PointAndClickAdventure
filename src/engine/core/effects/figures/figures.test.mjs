// Tests der Figuren-Effekte für Zwischensequenzen (FA-E-20): `walkTo` für Spielfigur und Nebenfigur, `face`,
// `playAnimation` und ihre Fehlercodes. Ohne Browser, deterministisch mit `tick`.
import test from "node:test";
import assert from "node:assert/strict";
import { actorActivity, createRuntime, PLAYER } from "../../runtime/runtime.ts";
import { snapshotState } from "../../runtime/state.ts";
import { speechPoint } from "../../speech/speech.ts";
import { endGame } from "../ending/ending.ts";

const B = "figur-figur-b";

function content() {
  const def = {
    id: "r",
    walkable: { outer: [[100, 700], [1820, 700], [1820, 1060], [100, 1060]] },
    depth: { far: { y: 700, scale: 0.5 }, near: { y: 1060, scale: 1 } },
    spawns: { start: { x: 300, y: 950, facing: "right" } },
    hotspots: { "hotspot-kiste": { name: "Kiste", walkTo: { x: 600, y: 800 }, verbs: { look: [] } } },
    characters: [
      { character: "figur-b", x: 1400, y: 980, facing: "left" },
      { character: "figur-c", x: 700, y: 1000, facing: "front", visibleIf: { flag: "kiste-offen" } },
      { character: "figur-d", x: 50, y: 50, facing: "front" },
    ],
  };
  const winken = { loop: false, duration: 0.5, views: { side: { tracks: [] }, front: { tracks: [] }, back: { tracks: [] } } };
  const character = (id, animations) => [id, { def: { id, speed: 300, height: 300, textColor: "#ffffff" }, animations, file: "" }];
  return {
    game: { player: "figur-a", text: { minMs: 1000, msPerChar: 10 } },
    rooms: new Map([["r", { def, svg: "", file: "content/rooms/r/room.json" }]]),
    characters: new Map([character("figur-a"), character("figur-b", { winken }), character("figur-c"), character("figur-d")]),
    items: new Map(), dialogs: new Map(), clocks: new Map(), rounds: new Map(), cutscenes: new Map(),
  };
}

/** Laufzeit im Testraum. `log` sammelt Fehler, Flags und Zustandswechsel in ihrer Reihenfolge, `moves` alle `actorMoved`. */
function setup() {
  const rt = createRuntime(content(), { room: "r", spawn: "start" });
  const log = [];
  const moves = [];
  rt.events.on("error", (e) => log.push(e.code));
  rt.events.on("flagChanged", (e) => log.push(`+${e.flag}`));
  rt.events.on("actorActivityChanged", (e) => log.push(`${e.actor}:${e.activity}`));
  rt.events.on("actorMoved", (e) => moves.push(e));
  return { rt, log, moves };
}

const set = (flag) => ({ type: "setFlag", flag });
const pose = (p) => ({ x: Math.round(p.x), y: Math.round(p.y), facing: p.facing });

/** Tickt in 16-ms-Schritten, bis das Skript fertig ist. Liefert die verstrichene Zeit. */
function runOut(rt, limitMs = 20_000) {
  let ms = 0;
  while (rt.busy && ms < limitMs) {
    rt.tick(16);
    ms += 16;
  }
  return ms;
}

test("FA-E-20: walkTo mit Spielfigur läuft über die Wegsuche zum Hotspot und blockiert bis zur Ankunft", () => {
  const { rt, log } = setup();
  rt.runEffects([{ type: "walkTo", hotspot: "hotspot-kiste" }, set("angekommen")]);
  assert.equal(rt.busy, true);
  assert.equal(actorActivity(rt.state, PLAYER), "walk");
  rt.tick(100);
  assert.deepEqual(log, ["player:walk"], "unterwegs: noch kein Flag");
  assert.equal(runOut(rt) > 0, true);
  assert.deepEqual(pose(rt.state.player), { x: 600, y: 800, facing: "right" });
  assert.deepEqual(log, ["player:walk", "+angekommen", "player:idle"]);
  assert.deepEqual(snapshotState(rt.state).player.path, []);
});

test("FA-E-20: walkTo mit character bewegt die Nebenfigur sichtbar, mit walk, Tiefe und Blickrichtung aus dem Weg", () => {
  const { rt, log, moves } = setup();
  rt.runEffects([{ type: "walkTo", character: "figur-b", x: 1000, y: 950 }, set("angekommen")]);
  assert.equal(actorActivity(rt.state, B), "walk");
  rt.tick(500);
  const half = moves.filter((m) => m.actor === B);
  assert.ok(half.length > 0 && half.at(-1).moving, "actorMoved für die Nebenfigur, noch unterwegs");
  assert.ok(half.at(-1).x < 1400 && half.at(-1).x > 1000);
  runOut(rt);
  assert.deepEqual(pose(rt.state.figures.get(B)), { x: 1000, y: 950, facing: "left" });
  assert.equal(moves.at(-1).moving, false);
  assert.deepEqual(log, [`${B}:walk`, "+angekommen", `${B}:idle`]);
  assert.deepEqual(pose(rt.state.player), { x: 300, y: 950, facing: "right" }, "die Spielfigur bleibt stehen");
});

test("FA-E-20: Nebenfigur läuft nach Tiefenskalierung, weiter hinten langsamer", () => {
  const walked = (y) => {
    const { rt } = setup();
    rt.runEffects([{ type: "face", character: "figur-b", facing: "left" }]); // legt die Pose an
    Object.assign(rt.state.figures.get(B), { x: 1400, y, path: [[1000, y]] });
    rt.tick(500);
    return Math.round(1400 - rt.state.figures.get(B).x);
  };
  assert.equal(walked(1060), 150, "Skalierung 1: 300 je Sekunde");
  assert.equal(walked(700), 75, "Skalierung 0,5: halb so schnell");
});

test("FA-E-20: die Pose einer Nebenfigur ist flüchtig: nicht im Zustand-Snapshot, nach roomEntered wieder an der Platzierung", () => {
  const { rt } = setup();
  rt.runEffects([{ type: "walkTo", character: "figur-b", x: 1000, y: 950 }]);
  runOut(rt);
  assert.deepEqual(Object.keys(snapshotState(rt.state)), ["room", "player", "flags", "inventory"]);
  rt.events.emit("roomEntered", { room: "r" });
  assert.equal(rt.state.figures.size, 0);
});

test("FA-E-20: die Textblase steht über der bewegten Nebenfigur", () => {
  const { rt } = setup();
  rt.runEffects([{ type: "walkTo", character: "figur-b", x: 1000, y: 1060 }]);
  runOut(rt);
  const at = speechPoint(rt.content, rt.state, { actor: B, character: "figur-b" });
  assert.deepEqual(at, [1000, 1060 - 300]);
});

test("FA-E-20: face setzt die Blickrichtung sofort und meldet sie, für Spielfigur und Nebenfigur", () => {
  const { rt, moves } = setup();
  rt.runEffects([{ type: "face", facing: "back" }, { type: "face", character: "figur-b", facing: "front" }]);
  assert.equal(rt.busy, false);
  assert.equal(rt.state.player.facing, "back");
  assert.deepEqual(pose(rt.state.figures.get(B)), { x: 1400, y: 980, facing: "front" }, "steht an der Platzierung");
  assert.deepEqual(moves.map((m) => `${m.actor}:${m.facing}:${m.moving}`), ["player:back:false", `${B}:front:false`]);
});

test("FA-E-20: playAnimation spielt eine benannte Animation und wartet genau ihre duration", () => {
  const { rt, log } = setup();
  rt.runEffects([{ type: "playAnimation", character: "figur-b", animation: "winken" }, set("danach")]);
  assert.equal(actorActivity(rt.state, B), "winken");
  assert.deepEqual(log, [`${B}:winken`]);
  rt.tick(499);
  assert.equal(rt.busy, true);
  rt.tick(1);
  assert.equal(rt.busy, false);
  assert.deepEqual(log, [`${B}:winken`, "+danach", `${B}:idle`]);
});

test("FA-E-20: Fehlercodes: Figur nicht im Raum, unbekannter Hotspot, kein Weg, unbekannte Animation; die Liste läuft weiter", () => {
  const { rt, log } = setup();
  rt.runEffects([
    { type: "walkTo", character: "figur-x", x: 500, y: 800 },
    { type: "face", character: "figur-c", facing: "left" },
    { type: "walkTo", hotspot: "hotspot-tuer" },
    { type: "walkTo", character: "figur-d", x: 500, y: 800 },
    { type: "playAnimation", animation: "winken" },
    { type: "playAnimation", character: "figur-b", animation: "tanzen" },
    set("weiter"),
  ]);
  assert.deepEqual(log, [
    "effect.character-missing", "effect.character-missing", "effect.hotspot-unknown", "path.start-outside",
    "effect.animation-unknown", "effect.animation-unknown", "+weiter",
  ]);
  assert.equal(rt.busy, false);
  assert.deepEqual(pose(rt.state.player), { x: 300, y: 950, facing: "right" });
});

test("FA-E-20: endGame hält auch Nebenfiguren und Animationen an", () => {
  const { rt } = setup();
  rt.runEffects([{ type: "walkTo", character: "figur-b", x: 1000, y: 950 }]);
  rt.tick(100);
  rt.state.animating.set(B, "winken");
  endGame({ state: rt.state, events: rt.events });
  assert.deepEqual(rt.state.figures.get(B).path, []);
  assert.equal(rt.state.animating.size, 0);
  const { x } = rt.state.figures.get(B);
  rt.tick(1000);
  assert.equal(rt.state.figures.get(B).x, x, "nach dem Spielende bewegt sich nichts mehr");
});
