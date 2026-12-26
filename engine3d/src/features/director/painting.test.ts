// Fahrt durch das Gemälde mit der echten Laufzeit und gegen die gebauten Netze, ohne Browser: Ruhe, Abstand, Lio im Bild,
// Überspringen, freies Laufen, „Bewegung verringern“.
import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { MathUtils, PerspectiveCamera, Vector3 } from "three";
import type { WorldContext } from "../../world/context.ts";
import { validateContent } from "@engine/core/content/validate.ts";
import { readContent } from "../../../../tools/content/readContent.mjs";
import { playerFiles } from "../../demo/variants.ts";
import { createRuntimeHost } from "../../app/runtimeHost.ts";
import { createFollow } from "../../world/follow.ts";
import { createRoomFrame } from "../../world/roomFrame.ts";
import { standardView } from "../../world/standardView.ts";
import { put, readBuilt, REACH, solids, trianglesOf, type Solid } from "../../world/testMeshes.ts";
import { content, newRuntime, worlds } from "../../world/testWorld.ts";
import { applyFov, goalAt } from "../../world/viewCamera.ts";
import { createDesk, type Frame } from "./desk.ts";
import { createFollowCamera } from "./follow.ts";
import { createPaintingCamera, SEQUENCE } from "./painting.ts";

const STEP = 1 / 60, room = worlds.get("galerie")!, frame = createRoomFrame(room.frame), view = standardView(room), { def } = content.rooms.get("galerie")!;
/** Grenzen: Drehung und Lios Wandern durchs Bild (Grad je s), Abstand der Kamera samt Schnittebene (m) */
const TURN = 74, DRIFT = 56, CLEAR = 0.25, LIO = 0.6;
const ASPECTS = { "16:9": 16 / 9, "21:9": 21 / 9, "4:3": 4 / 3 };
type At = readonly [number, number];
let calm = false;
Object.assign(globalThis, { location: { search: "" } });
globalThis.matchMedia = ((query: string) => ({ get matches() { return calm && query.includes("reduce"); } })) as unknown as typeof matchMedia;

const built = solids((await Promise.all(["galerie-huelle", "gemaelde", "fluchtpunkt", "siegelpodest", "vitrine-stiefel", "vitrine-kompass", "vitrine-lineal", "statue-perspektivist", "statue-goettin", "bilder"]
  .map(async (id) => trianglesOf(put(await readBuilt(id), room, id), id)))).flat());

function setup(at: At) {
  const host = createRuntimeHost(newRuntime("galerie")), { state } = host.runtime, body = createFollow(), follow = createFollowCamera();
  [state.player.x, state.player.y] = at;
  const place = (snap = false) => body.goTo(frame.toWorld([state.player.x, state.player.y]), 0, { snap });
  place(true);
  const active = { id: "galerie", def, world: room, frame, view };
  let rest = follow.update(0, active, body.position), shown = rest;
  const desk = createDesk(() => rest), scene = createPaintingCamera({ host, stage: { active } } as unknown as WorldContext, desk, () => rest, () => shown);
  scene.reset();
  const tick = (): Frame => {
    host.frame(STEP * 1000);
    place();
    body.update(STEP);
    rest = follow.update(STEP, active, body.position);
    scene.update(STEP);
    return (shown = desk.update(STEP));
  };
  return { host, state, desk, body, scene, tick, home: () => rest, walk: (to: At) => host.runtime.dispatch({ type: "walkTo", point: [...to] }), play: (id: string) => host.runtime.runEffects([{ type: "startCutscene", cutscene: id }]) };
}
type Game = ReturnType<typeof setup>;

/** Inhalt mit Vita als Spielfigur, wie ihn src/app/content.ts lädt */
function asVita() {
  const json = (name: string) => JSON.parse(fs.readFileSync(new URL(`../../../spielfigur3d/${name}.json`, import.meta.url), "utf8")), root = fileURLToPath(new URL("../../../", import.meta.url));
  return validateContent(playerFiles(readContent(`${root}content3d`).files, { vita: json("vita"), withoutGuest: json("lio-ohne-gast") }, true).vita).content;
}

/** Läuft, bis die Fahrt vorbei ist, und misst sie. */
function ride(game: Game, begin: (g: Game) => void) {
  begin(game);
  const seen: { f: Frame; lio: Vector3 }[] = [{ f: game.tick(), lio: game.body.position.clone() }];
  let sec = 0, t = 0;
  for (; t < 30; t += STEP) {
    const riding = game.desk.owner === "gemaelde";
    if (riding) sec += STEP; else if (sec) break;
    seen.push({ f: game.tick(), lio: game.body.position.clone() });
  }
  const most = { turn: 0, drift: 0, off: 0, low: 0, lio: Infinity, speed: 0, jump: 0 }, camera = new PerspectiveCamera(40, 16 / 9, 0.1, 60);
  let before: { dir: Vector3; seen: number; at: Vector3 } | undefined;
  for (const { f, lio } of seen) {
    camera.position.copy(f.position);
    camera.lookAt(f.target);
    applyFov(camera, f.fov);
    camera.updateMatrixWorld(true);
    const dir = f.target.clone().sub(f.position).normalize(), to = lio.clone().sub(f.position), wrap = (a: number) => MathUtils.euclideanModulo(a + 180, 360) - 180;
    const side = wrap((Math.atan2(to.x, to.z) - Math.atan2(dir.x, dir.z)) * MathUtils.RAD2DEG), chest = lio.clone().setY(lio.y + 1.35).project(camera);
    most.off = Math.max(most.off, Math.abs(chest.x));
    most.low = Math.max(most.low, Math.abs(chest.y));
    most.lio = Math.min(most.lio, Math.hypot(to.x, to.z, Math.max(0, f.position.y - lio.y - 1.8)));
    if (before) {
      most.turn = Math.max(most.turn, (before.dir.angleTo(dir) * MathUtils.RAD2DEG) / STEP);
      most.drift = Math.max(most.drift, Math.abs(wrap(side - before.seen)) / STEP);
      most.speed = Math.max(most.speed, before.at.distanceTo(f.position) / STEP);
    }
    before = { dir, seen: side, at: f.position.clone() };
  }
  return { sec, seen, most };
}

const front = ({ triangle: { a, b, c } }: Solid) => [a, b, c].every((v) => frame.toPlan(v)[1] > 2880);
const away = (f: Frame) => { const [a, b] = [frame.toPlan(f.position), frame.toPlan(f.target)]; return b[1] < a[1]; };

/** Kleinster Abstand der Kamera und der Ecken ihrer vorderen Schnittebene zu allem Gebauten */
function clearance(seen: { f: Frame }[]) {
  let worst = { distance: REACH, what: "", at: "", shape: "" };
  for (const [shape, aspect] of Object.entries(ASPECTS)) {
    const camera = new PerspectiveCamera(40, aspect, 0.1, 60);
    for (const { f } of seen) {
      camera.position.copy(f.position);
      camera.lookAt(f.target);
      applyFov(camera, f.fov);
      camera.updateMatrixWorld(true);
      for (const p of [f.position, ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => new Vector3(x, y, -1).unproject(camera))]) {
        // Die Vorderwand zeigt nur nach innen. Wer hinter ihr steht und in den Saal schaut, sieht sie nicht (docs, „Verdeckende Wände“).
        const near = built.nearest(p, away(f) ? front : undefined), [x, y] = frame.toPlan(f.position);
        if (near.distance < worst.distance) worst = { ...near, at: `${(x / 200).toFixed(2)} / ${f.position.y.toFixed(2)} / ${(y / 200).toFixed(2)}`, shape };
      }
    }
  }
  return worst;
}

const sequence = (way: "in" | "out") => (g: Game) => void g.play(SEQUENCE[way]);
const walks = (to: At) => (g: Game) => void g.walk(to);
/** Von wo Lio losgeht und wie die Fahrt beginnt */
const RIDES: { name: string; from: At; begin(g: Game): void; planned?: true }[] = [
  { name: "hinein, Sequenz", from: [820, 260], begin: sequence("in"), planned: true },
  { name: "hinaus, Sequenz", from: [850, -330], begin: sequence("out"), planned: true },
  ...([[850, -20], [850, -330], [700, -60], [1000, -60], [1130, -400], [790, -400], [860, -1040], [1110, -2040], [960, -2390]] as At[]).map((to) => ({ name: `hinein, frei nach ${to.join("/")}`, from: [900, 330] as At, begin: walks(to) })),
  ...([[850, 60], [820, 260], [965, 215], [690, 120], [1000, 60], [1040, 520], [975, 800], [800, 1090], [830, 1750], [1420, 1850], [440, 1440]] as At[]).map((to) => ({ name: `hinaus, frei nach ${to.join("/")}`, from: [900, -500] as At, begin: walks(to) })),
];
for (const { name, from, begin, planned } of RIDES) test(`FA-E-37: gemaelde ${name}: ruhig, frei von allem Gebauten, Lio immer im Bild`, (t) => {
  const game = setup(from), { sec, seen, most } = ride(game, begin), near = clearance(seen), end = seen.at(-1)!.f;
  t.diagnostic(`${sec.toFixed(1)} s, Drehung ${most.turn.toFixed(0)} °/s, Lio ${most.drift.toFixed(0)} °/s, ${most.lio.toFixed(2)} m, bei ${most.off.toFixed(2)}/${most.low.toFixed(2)} im Bild, ${most.speed.toFixed(1)} m/s, Netz ${near.distance.toFixed(2)} m ${near.what} ${near.at}`);
  assert.ok(sec > 6 && sec < (planned ? 8 : 10.5), `${sec.toFixed(1)} s`);
  assert.ok(most.turn <= TURN, `Drehung ${most.turn.toFixed(0)} °/s`);
  assert.ok(most.drift <= DRIFT, `Lio wandert ${most.drift.toFixed(0)} °/s`);
  assert.ok(most.off < 0.95 && most.low < 0.95, `Lio am Bildrand: ${most.off.toFixed(2)} / ${most.low.toFixed(2)}`);
  assert.ok(most.lio >= LIO, `${most.lio.toFixed(2)} m an Lio`);
  assert.ok(near.distance >= CLEAR, `${near.distance.toFixed(2)} m zu „${near.what}“ bei ${near.at}, Fenster ${near.shape}`);
  assert.ok(end.position.distanceTo(game.home().position) < 0.02, "die Fahrt endet nicht auf der Folgekamera");
  const { player } = game.state;
  if (planned) assert.ok(game.home().position.distanceTo(goalAt(frame, room, [player.x, player.y]).position) < 0.02);
});

test("FA-E-37: gemaelde: die Zwischensequenz endet mit der Fahrt, erst dann fällt der nächste Satz", () => {
  for (const [way, from] of [["in", [820, 260]], ["out", [850, -330]]] as const) {
    const game = setup(from), { sec } = ride(game, sequence(way));
    let rest = 0;
    for (; game.state.cutscenes.length && rest < 5; rest += STEP) game.tick();
    assert.ok(sec > 7 && rest < 0.3, `${way}: Fahrt ${sec.toFixed(1)} s, danach noch ${rest.toFixed(2)} s Sequenz`);
  }
});

test("FA-E-37: gemaelde: mit Vita als Spielfigur dieselbe Fahrt, in beide Richtungen", () => {
  const vita = asVita();
  assert.equal(vita.game?.player, "vita");
  for (const [way, from] of [["in", [820, 260]], ["out", [850, -330]]] as const) {
    const game = setup(from);
    game.host.runtime.replaceContent(vita);
    const { sec, seen, most } = ride(game, sequence(way));
    assert.ok(sec > 7.5 && sec < 8 && most.turn <= TURN && most.drift <= DRIFT && most.off < 0.95, `${way}: ${sec.toFixed(1)} s, ${most.turn.toFixed(0)} °/s, ${most.drift.toFixed(0)} °/s`);
    assert.ok(clearance(seen).distance >= CLEAR);
  }
});

test("FA-E-37: gemaelde: ein Klick in der Sequenz schneidet ans Ende, frei gelaufen fährt die Kamera weiter", () => {
  for (const way of ["in", "out"] as const) for (const after of [0.4, 1.5, 4, 6.5]) {
    const game = setup(way === "in" ? [820, 260] : [850, -330]);
    game.play(SEQUENCE[way]);
    for (let t = 0; t < after; t += STEP) game.tick();
    game.host.runtime.dispatch({ type: "skip" });
    for (let i = 0; i < 3; i++) game.tick();
    const { x, y } = game.state.player, goal = goalAt(frame, room, [x, y]), shot = game.tick();
    assert.equal(game.desk.owner, undefined);
    assert.ok(Math.sign(frame.toPlan(shot.position)[1]) === Math.sign(frame.toPlan(goal.position)[1]), "die Kamera steht auf der falschen Seite der Wand");
    for (let t = 0; t < 2.5; t += STEP) game.tick();
    assert.ok(game.tick().position.distanceTo(goal.position) < 0.02, `${way} nach ${after} s`);
  }
  const free = setup([900, -500]);
  free.walk([830, 1750]);
  while (free.desk.owner !== "gemaelde") free.tick();
  free.host.runtime.dispatch({ type: "skip" });
  free.tick();
  assert.equal(free.desk.owner, "gemaelde");
});

test("FA-E-37: gemaelde: wer mitten in der Fahrt umkehrt, bekommt die Fahrt zurück, die Kamera springt nicht", () => {
  const game = setup([900, 330]);
  game.walk([860, -1040]);
  let last: Vector3 | undefined, most = 0, turned = false;
  for (let t = 0; t < 26; t += STEP) {
    if (!turned && t > 3) { game.walk([820, 260]); turned = true; }
    const f = game.tick();
    if (last) most = Math.max(most, last.distanceTo(f.position) / STEP);
    last = f.position.clone();
  }
  assert.ok(most < 12, `${most.toFixed(1)} m/s`);
  assert.equal(game.desk.owner, undefined);
  assert.ok(last!.distanceTo(goalAt(frame, room, [820, 260]).position) < 0.02);
});

test("FA-E-37: gemaelde: Bewegung verringern schneidet beim Durchschreiten einmal und wartet am Ziel nicht", () => {
  calm = true;
  try {
    for (const [way, from] of [["in", [820, 260]], ["out", [850, -330]]] as const) {
      const game = setup(from);
      let last = game.tick().position.clone(), cuts = 0, t = 0;
      game.play(SEQUENCE[way]);
      for (; game.state.cutscenes.length && t < 9; t += STEP) { const p = game.tick().position; if (p.distanceTo(last) > 1) cuts++; last = p.clone(); }
      assert.equal(cuts, 1);
      assert.ok(t < 3.5, `die Sequenz dauert noch ${t.toFixed(1)} s`);
    }
  } finally { calm = false; }
});

test("FA-E-37: gemaelde: im Bild geladen steht die Kamera sofort drinnen, auch nach einer Türfahrt", () => {
  const game = setup([860, -1040]);
  assert.ok(game.tick().position.distanceTo(goalAt(frame, room, [860, -1040]).position) < 1e-6);
  assert.equal(game.desk.owner, undefined);
  game.walk([850, -330]);
  for (let t = 0; t < 7; t += STEP) assert.ok(game.tick() && game.desk.owner === undefined, "drinnen bleibt es bei der Folgekamera");
});
