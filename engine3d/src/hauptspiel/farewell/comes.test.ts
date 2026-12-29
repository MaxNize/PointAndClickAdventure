// Gutta kommt zum Abschied (FA-E-41): Er springt nie, solange man ihn sieht, gleich wie schnell jemand weiterklickt. Nur wer `gutta-kommt`
// überspringt, findet ihn im nächsten Bild an seinem Platz, wie alles andere auch. Echter Ablauf, ohne Bild.
import assert from "node:assert/strict";
import test from "node:test";
import { Vector3 } from "three";
import { GAMES } from "../../../tools/lib/games.mjs";
import { direct } from "../../features/director/scenes/testScenes.ts";
import { loadGame } from "../../world/loadGame.ts";
import { playWorld } from "../../world/testPassages.ts";
import blocks from "../blocks.ts";
import { ROOM } from "../forecourt/index.ts";
import { COMES, createComes, placeOf } from "./comes.ts";

// Erst jetzt: testScenes.ts legt fest, was `@game` im Test ist.
const { default: extras } = await import("@game");
const GUTTA = "figur-cognitio-gutta-professor", LAST = "erster-schnitt", HERE = placeOf(0);
type Click = (part: string | undefined, /** Bilder seit Beginn des Teils */ since: number, /** Bilder seit Beginn */ i: number) => boolean;
/** Spielt den Abschied. 0,8 s nach dem Gespräch beginnt der letzte Blick, schneller ist Vita nicht am Weg. */
function leave(t: { after(fn: () => void): void }, clicks: Click) {
  const { content, worlds } = loadGame(GAMES.hauptspiel!), before = extras.scenes;
  extras.scenes = [createComes];
  t.after(() => { extras.scenes = before; });
  const game = direct(t, playWorld(t, { content, worlds, assets: new Map(), players: [content.game!.player], ready: [ROOM] }), { specs: blocks, create: { tuerlicht: () => ({ update() {}, dispose() {} }) } }), { state } = game.runtime, seen = new Vector3();
  const frames: { at: Vector3; shown: boolean; inside: boolean; hidden: boolean; part: string | undefined; /** Davor wurde `gutta-kommt` übersprungen. */ after: boolean }[] = [];
  const frame = (after = false) => {
    game.step();
    const body = game.actors.view(GUTTA, ROOM)!.root;
    game.camera.updateMatrixWorld();
    // Kopf oder Füße im Bild, mit einer halben Körperbreite Rand
    const inside = body.visible && [0.1, 1.7].some((up) => { seen.copy(body.position).setY(body.position.y + up).project(game.camera); return Math.abs(seen.x) < 1.05 && Math.abs(seen.y) < 1.05 && seen.z < 1; });
    frames.push({ at: body.position.clone(), shown: body.visible, inside, hidden: state.inventory.has("box-der-mutter"), part: state.dialog?.dialog ?? state.cutscenes.at(-1), after });
  };
  game.wait(0.5);
  const { talk } = content.rooms.get(ROOM)!.def.characters![0]!.verbs as Record<string, { else: object[] }[]>;
  game.begin(...talk![0]!.else);
  for (let i = 1, since = 0; i < 5400 && !state.flags.has("vorplatz.verabschiedet"); i++) {
    const part = frames.at(-1)?.part;
    since = part === frames.at(-2)?.part ? since + 1 : 0;
    const click = clicks(part, since, i);
    if (click) game.skip();
    frame(click && part === "gutta-kommt");
  }
  for (let i = 0; i < 48; i++) frame();
  game.begin({ type: "startCutscene", cutscene: LAST });
  for (let i = 0; i < 60; i++) frame();
  return frames;
}

test("FA-E-41: Gutta springt nie im Bild und steht zum letzten Blick an seinem Platz, gleich wie schnell und wann jemand weiterklickt", (t) => {
  const every = [0.3, 0.45, 0.8, 1.2, 1.7, 2.5].map((sec): [string, Click] => [`alle ${sec} s`, (_part, _since, i) => i % Math.round(sec * 60) === 0]);
  const once = [0.5, 1, 1.5, 2, 3].map((sec): [string, Click] => [`nur gutta-kommt nach ${sec} s`, (part, since) => part === "gutta-kommt" && since === sec * 60]);
  for (const [name, clicks] of [...every, ...once]) {
    const frames = leave(t, clicks);
    frames.forEach(({ at, inside, part, after }, i) => {
      const from = frames[i - 1];
      if (after) assert.ok(Math.hypot(at.x - HERE[0], at.z - HERE[1]) < 0.01, `${name}, Bild ${i}: sofort an seinem Platz`);
      else if (from?.shown && (inside || from.inside)) assert.ok(at.distanceTo(from.at) < 0.05, `${name}, ${part}, Bild ${i}: ${at.distanceTo(from.at).toFixed(2)} m`);
    });
    const start = frames[frames.findIndex(({ part }) => part === LAST) - 1]!.at, off = Math.hypot(start.x - HERE[0], start.z - HERE[1]);
    assert.ok(off < 0.25, `${name}: ${off.toFixed(2)} m vor seinem Platz`);
  }
});
test("FA-E-41: Gutta tritt erst heran, wenn Vita die Box eingesteckt hat", (t) => {
  for (const every of [0, 48, 300]) {
    const early = leave(t, (_part, _since, i) => every > 0 && i % every === 0).filter(({ shown, hidden }) => shown && !hidden);
    assert.ok(early.length > 30, `${early.length} Bilder`);
    for (const { at, part } of early) assert.ok(Math.hypot(at.x - HERE[0], at.z - HERE[1]) > COMES.near - 0.05, `${part}: ${at.x.toFixed(2)}, ${at.z.toFixed(2)}`);
  }
});
