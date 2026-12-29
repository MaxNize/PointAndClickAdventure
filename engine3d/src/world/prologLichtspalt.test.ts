// Das erste Betreten von Vitas Zimmer (FA-E-41): Es führt nur vom Vorplatz hinein, mit einem Schnitt gleich auf den dunklen Lichtspalt unter der Tür.
// Durch die Tür vom Korridor fährt die Kamera erst, wenn `ankunft` längst vorbei ist. Gespielt wie im Spiel, ohne Modelle.
import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { GAMES } from "../../tools/lib/games.mjs";
import { direct } from "../features/director/scenes/testScenes.ts";
import { DARK } from "./darkEnd.ts";
import { doorBetween } from "./doors.ts";
import { loadGame } from "./loadGame.ts";
import { METERS_PER_UNIT as U } from "./roomFrame.ts";
import { playWorld } from "./testPassages.ts";

const { content, worlds } = loadGame(GAMES.hauptspiel!), ROOM = "zimmer", YARD = content.game!.startRoom, STEP = 1 / 30;
const gap = worlds.get(ROOM)!.scenes.ankunft!.shots[0]!.path as { position: number[] }[];

/** Räume, in die dieses Stück JSON führt, mit `exit` oder `changeRoom` */
const leads = (part: unknown): string[] => (part && typeof part === "object" ? [...("spawn" in part && "room" in part ? [String(part.room)] : []), ...Object.values(part).flatMap(leads)] : []);
/** Räume, die man erreicht, ohne je im Zimmer gewesen zu sein */
function before(): string[] {
  const seen = new Set([YARD]);
  for (const id of seen) for (const to of leads(content.rooms.get(id)!.def)) if (to !== ROOM) seen.add(to);
  return [...seen];
}

test("FA-E-41: Zum ersten Mal ins Zimmer kommt man nur vom Vorplatz, ohne Tür und mit einem Schnitt", () => {
  assert.ok([...content.cutscenes.values(), ...content.dialogs.values()].every((d) => leads(d).length === 0), "Sequenzen und Gespräche wechseln den Raum nicht selbst");
  assert.deepEqual([before(), doorBetween(worlds, YARD, ROOM), worlds.get(YARD)!.passages[ROOM]], [[YARD], undefined, { how: "schnitt" }]);
});

/** „Bewegung verringern“ ist eingeschaltet. */
function lessMotion(t: TestContext) {
  Object.assign(globalThis, { matchMedia: () => ({ matches: true }) });
  t.after(() => { delete (globalThis as { matchMedia?: unknown }).matchMedia; });
}
type Case = { /** So lange (s) läuft `erster-schnitt`, dann wird übersprungen */ skip: number; loads: boolean; calm: boolean };
/** Vom Klick auf den Professor bis 1,8 s nach dem Wechsel, kurz bevor die Tür aufgeht. Je Bild im Zimmer: Belichtung, Kamera, Vita */
function arrive(t: TestContext, { skip, loads, calm }: Case) {
  const ready = loads ? [YARD] : [...worlds.keys()], game = direct(t, playWorld(t, { content, worlds, assets: new Map(), players: [content.game!.player], ready })), { runtime, stage, actors } = game, begun: string[] = [];
  if (calm) lessMotion(t);
  runtime.events.on("cutsceneStarted", (e) => begun.push(e.cutscene));
  game.begin({ type: "setFlag", flag: "vorplatz.verabschiedet" }, { type: "startCutscene", cutscene: "erster-schnitt" }, { type: "changeRoom", room: ROOM, spawn: "start" });
  const frames: { light: number; at: number[]; vita: number }[] = [], { frame } = stage.plan(ROOM);
  for (let i = 0, waited = 0; i < 2000 && frames.length < 1.8 / STEP; i++) {
    if (i === Math.round(skip / STEP)) game.skip();
    if (loads && game.travel.waiting && ++waited === 60) ready.push(ROOM);
    game.step(STEP);
    if (stage.active.id === ROOM) frames.push({ light: game.look.exposure, at: game.pose().position.map((v) => +v.toFixed(2)), vita: frame.toPlan(actors.view("player")!.root.position)[1] * U });
  }
  return { frames, begun, log: game.log };
}
for (const [name, how] of Object.entries({ "ganz angesehen": {}, "übersprungen": { skip: 3 }, "während das Zimmer noch lädt": { skip: 3, loads: true }, "mit „Bewegung verringern“": { calm: true } } satisfies Record<string, Partial<Case>>)) {
  test(`FA-E-41: Der letzte Blick auf den Vorplatz, ${name}: Das erste Bild des Zimmers ist der dunkle Lichtspalt, Vita steht noch draußen`, (t) => {
    const { frames, begun, log } = arrive(t, { skip: Infinity, loads: false, calm: false, ...how });
    assert.deepEqual([begun, log[0], frames.length], [["erster-schnitt", "ankunft"], `start ${YARD} ${ROOM} schnitt`, 1.8 / STEP]);
    for (const [i, { light, at, vita }] of frames.entries()) assert.deepEqual([light <= DARK, at, vita < 0], [true, gap[0]!.position, true], `Bild ${i}: Belichtung ${light.toFixed(2)}, Kamera ${at}, Vita ${vita.toFixed(2)} m hinter der Wand`);
  });
}
