// Überspringen (FA-E-41), wenn das Bild dem Spielkern noch nachhängt: Der Raum hinter der Tür lädt noch, ein Gespräch hat schon begonnen,
// oder die äußere Sequenz läuft noch.
import assert from "node:assert/strict";
import test from "node:test";
import { Group, Vector3 } from "three";
import { GAMES } from "../../../tools/lib/games.mjs";
import type { WorldContext } from "../../world/context.ts";
import { loadGame } from "../../world/loadGame.ts";
import { playWorld } from "../../world/testPassages.ts";
import { standAtHome } from "./catchUp.ts";
import { go, LAMP, play, scene, steps } from "./scenes/testCatchUp.ts";
import { direct, HOF, PARTNER, run, STUBE, withDoor } from "./scenes/testScenes.ts";

/** Ruck eines Punkts: Wie weit sich sein Weg je Bild von dem im Bild davor unterscheidet (m). Bei einer ruhigen Fahrt bleibt das klein, auch wenn sie schnell ist. */
function jolts(point: Vector3) {
  let at = point.clone(), way: Vector3 | undefined, most = 0;
  return { step() { const now = point.clone().sub(at); if (way) most = Math.max(most, now.distanceTo(way)); way = now; at = point.clone(); }, get most() { return most; } };
}
const VIEWS = { "gespraech-x-vita": { position: [3, 1.6, 8], target: [6, 1.2, 3], fov: 30 } };

test("FA-E-41: Lädt der Raum hinter der Tür noch, bleibt die Spielfigur nach dem Überspringen im alten, und die Kamera schneidet nur einmal", (t) => {
  const ready = [HOF], game = play(t, {
    ready, hof: { fort: scene("schnitt", 1) }, cutscenes: { fort: [...steps, go(STUBE, "angekommen")] },
    edit(hof, stube) { withDoor(hof, stube); for (const room of [hof, stube]) { Object.assign(room, LAMP); Object.assign(room.cameras.standard!, { follow: { center: 3, deadZone: 0, factor: 0.2 } }); } },
  }), body = game.actors.view("player")!.root.position;
  game.start("fort");
  const from = body.clone();
  game.skip(); game.step();
  assert.deepEqual([game.travel.waiting, game.stage.active.id, game.runtime.state.room], [true, HOF, STUBE]);
  assert.deepEqual([game.glow(), game.caught(), game.camera.userData.cut], [1, 1, true]);
  assert.ok(body.distanceTo(from) < 0.05, `${body.distanceTo(from).toFixed(2)} m weg von ihrem Platz im alten Raum`);
  const calm = (sec: number, what: string) => {
    const eye = game.most(sec / 2); // die Kamera folgt nur ihrem Gang zur Tür
    let last = body.clone(), step = 0;
    game.wait(sec / 2, () => { step = Math.max(step, body.distanceTo(last)); last = body.clone(); });
    assert.ok(eye < 0.05 && step < 0.05, `${what}: Kamera ${eye.toFixed(3)} m, Figur ${step.toFixed(3)} m in einem Bild`);
  };
  calm(4, "beim Warten");
  ready.push(STUBE);
  game.step();
  assert.deepEqual([game.travel.waiting, game.travel.active, game.glow(), game.glow(STUBE)], [false, true, 1, 1]);
  const eye = jolts(game.camera.position);
  for (let i = 0; i < 1200 && game.travel.active; i++) { game.step(); eye.step(); }
  assert.ok(eye.most < 0.02, `Ruck während der Fahrt: ${eye.most.toFixed(3)} m`);
  assert.deepEqual([game.travel.active, game.stage.active.id, game.glow(), game.glow(STUBE), game.caught()], [false, STUBE, 1, 1, 1]);
  game.wait(0.5);
  assert.ok(body.distanceTo(game.actors.view("player")!.home!().position) < 0.01);
  assert.ok(game.most(1) < 1e-3, "danach steht die Kamera still");
});

/** Weiteste Drehung um y im Körper. Den Kopf dreht nur das Blickziel. */
const turned = (root: Group) => { let most = 0; root.traverse((o) => { if (o !== root) most = Math.max(most, Math.abs(o.rotation.y)); }); return most; };

test("FA-E-41: Beginnt gleich nach der übersprungenen Szene ein Gespräch, sieht die Spielfigur schon beim ersten Satz den Sprecher an", (t) => {
  const game = play(t, { views: VIEWS, hof: { mit: scene("schnitt", 1) }, cutscenes: { mit: steps }, dialogs: { rede: { speakers: [PARTNER] } } });
  const root = game.actors.view("player")!.root as Group;
  game.begin(run("mit"), { type: "startDialog", dialog: "rede" });
  game.wait(0.5);
  assert.ok(turned(root) < 0.2, "vorher schaut sie geradeaus");
  game.skip(); game.wait(0.7);
  assert.equal(game.caught(), 1);
  assert.ok(turned(root) > 0.5, `ihr Kopf dreht sich nur um ${turned(root).toFixed(2)}`);
});

test("FA-E-41: Nur wer noch nicht an seinem Platz steht, wird gestellt. Wer sitzt und zur Seite schaut, sitzt schon richtig", () => {
  const home = { position: new Vector3(1, 0, 2), yaw: 1 };
  const placed = (at: Vector3, yaw: number, rest?: string) => {
    let count = 0;
    const root = new Group(); root.position.copy(at); root.rotation.y = yaw;
    const def = { id: HOF, characters: [{ character: PARTNER, x: 1, y: 2, ...(rest && { rest }) }] }, state = { room: HOF, flags: new Set(), inventory: new Map(), figures: new Map() };
    standAtHome({ host: { runtime: { state } }, stage: { active: { def } }, actor: () => ({ root, home: () => home, place: () => { count++; } }) } as unknown as WorldContext, true);
    return count;
  };
  assert.deepEqual([placed(home.position, 1), placed(home.position, 1 + 2 * Math.PI), placed(home.position, 0.5, "bank")], [0, 0, 0]);
  assert.deepEqual([placed(home.position, 0.5), placed(new Vector3(1, 0, 2.1), 1), placed(new Vector3(1, 0, 2.1), 1, "bank")], [1, 1, 1]);
});

test("FA-E-41: Hält die äußere Sequenz nach der inneren an einer Auswahl, kommt der Raum erst mit ihrem Ende ans Ziel", (t) => {
  const game = play(t, {
    views: VIEWS, hof: { mit: scene("schnitt", 1) }, cutscenes: { mit: steps, aussen: [run("mit"), { type: "startDialog", dialog: "frage" }] },
    dialogs: { frage: { sentences: 1, options: [{ id: "ja", text: "Ja", end: true }] } },
  });
  game.start("aussen");
  assert.deepEqual(game.runtime.state.cutscenes, ["aussen", "mit"]);
  game.skip(); game.step();
  assert.deepEqual([game.runtime.state.cutscenes, game.caught()], [["aussen"], 0]);
  assert.ok(game.glow() < 0.01, `${game.glow()}`);
  game.wait(0.5);
  assert.equal(game.caught(), 0);
  assert.equal(game.runtime.dispatch({ type: "choose", option: "ja" }).ok, true);
  game.wait(0.1);
  assert.deepEqual([game.runtime.state.cutscenes, game.glow(), game.caught()], [[], 1, 1]);
});

const { content, worlds } = loadGame(GAMES.kapitel1);
/** Alles im Lehrgang, was sonst noch beim ersten Betreten geschähe, ist vorbei. */
const FLAGS = ["lehrgang.betreten", "zeit.s1w2", "k1.w2.begonnen", "k1.w2.freunde"];
for (const id of ["r02-geschafft", "incendiumkunde-ende"]) for (const late of [false, true]) test(`FA-E-41: Vom Lehrsaal in den Lehrgang, ${id} übersprungen${late ? ", der Lehrgang lädt noch" : ""}: Beide Räume stehen, die Fahrt läuft ruhig`, (t) => {
  const pair = new Map(["lehrsaal", "lehrgang"].map((room) => [room, worlds.get(room)!])), ready = late ? ["lehrsaal"] : [...pair.keys()];
  const start = { ...content.game!, startRoom: "lehrsaal", startSpawn: Object.keys(content.rooms.get("lehrsaal")!.def.spawns)[0]! };
  const game = direct(t, playWorld(t, { content: { ...content, game: start }, worlds: pair, assets: new Map(), players: [start.player], ready })), body = game.actors.view("player")!.root.position;
  let caught = 0;
  game.events.on("caughtUp", () => { caught++; });
  game.begin(...FLAGS.map((flag) => ({ type: "setFlag", flag })), run(id), go("lehrgang", "von-lehrsaal"));
  game.wait(1);
  const from = body.clone();
  game.skip(); game.step();
  assert.deepEqual([caught, game.travel.active, game.travel.waiting, game.stage.active.id], [1, true, late, "lehrsaal"]);
  assert.ok(body.distanceTo(from) < 0.05, `${body.distanceTo(from).toFixed(2)} m weg`);
  const eye = jolts(game.camera.position), walk = jolts(body);
  for (let i = 0; i < 1500 && game.travel.active; i++) {
    if (late && i === 240) game.ready.push("lehrgang");
    game.step(); eye.step(); walk.step();
  }
  assert.deepEqual([game.travel.active, game.stage.active.id, caught], [false, "lehrgang", 1]);
  assert.ok(eye.most < 0.02 && walk.most < 0.02, `Ruck der Kamera ${eye.most.toFixed(3)} m, der Figur ${walk.most.toFixed(3)} m`);
});
