// Türfahrten beider Spiele, Bild für Bild wie im Spiel (FA-E-40): Die Kamera hält Abstand zu jedem, der dasteht, und niemand füllt das Bild.
// Neue Türen und Figuren kommen von selbst dazu. Mit und ohne die Szene, die im neuen Raum wartet.
import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { Vector3, type PerspectiveCamera } from "three";
import { GAMES } from "../../tools/lib/games.mjs";
import { loadGame } from "./loadGame.ts";
import { playWorld } from "./testPassages.ts";

const STEP = 1 / 60;
/** Waagerechter Abstand (m) zu jeder stehenden Figur und größter Anteil am Bild */
const MIN_FIGURE = 0.9, MOST_SHARE = 0.25;
/** Abstand (m) zur eigenen Figur, auch wenn sie geht: Sie weicht aus, und neben mancher Tür steht gleich eine Säule. */
const MIN_OWN = 0.7;
/** Umriss einer stehenden Figur (m, reichlich): Rock, Schultern, Kopf */
const SHAPE = [[-0.3, 0], [0.3, 0], [0.24, 1.38], [0.12, 1.45], [0.12, 1.72], [-0.12, 1.72], [-0.12, 1.45], [-0.24, 1.38]] as const;
/** Bildpunkte je Seite, an denen gezählt wird */
const GRID = 40;

/** Stände der Geschichte, zwischen denen andere Leute in den Räumen stehen */
const LESSON = ["zimmer.gutta-draussen", "korridor.betreten", "rezeptbuch.erhalten"], EXAM = [...LESSON, "pruefung.begonnen"];
const STORIES = { demo: { immer: [] }, hauptspiel: { "vor der Prüfung": LESSON, "in der Prüfung": EXAM, "am Abend": [...EXAM, "pruefung.bestanden", "tag.abend"] } } as const;

type Corner = readonly [number, number];
/** Liegt der Punkt im Vieleck? */
function inside(shape: readonly Corner[], x: number, y: number): boolean {
  let odd = false;
  shape.forEach(([ax, ay], i) => {
    const [bx, by] = shape.at(i - 1)!;
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) odd = !odd;
  });
  return odd;
}
/** Anteil am Bild, den eine Figur an diesem Ort füllt. Hinter der Kamera ist es keiner. */
function share(foot: Vector3, camera: PerspectiveCamera): number {
  if (foot.clone().sub(camera.position).dot(camera.getWorldDirection(new Vector3())) < 0.1) return 0;
  const right = new Vector3().setFromMatrixColumn(camera.matrixWorld, 0), tan = Math.tan((camera.fov * Math.PI) / 360);
  const seen = SHAPE.map(([x, y]): Corner => {
    const p = foot.clone().addScaledVector(right, x).setY(foot.y + y).applyMatrix4(camera.matrixWorldInverse), depth = Math.max(0.05, -p.z) * tan;
    return [p.x / depth / camera.aspect, p.y / depth];
  });
  let hits = 0;
  for (let i = 0; i < GRID; i++) for (let j = 0; j < GRID; j++) if (inside(seen, ((i + 0.5) / GRID) * 2 - 1, ((j + 0.5) / GRID) * 2 - 1)) hits++;
  return hits / GRID ** 2;
}
test("FA-E-40: Der Umriss zählt richtig: 2,5 m vor der Kamera rund ein Sechstel des Bildes, hinter ihr nichts", (t) => {
  const { content, worlds } = loadGame(GAMES.demo!), { camera } = playWorld(t, { content, worlds, assets: new Map(), players: [content.game!.player] });
  camera.position.set(0, 0.9, 0); camera.rotation.set(0, 0, 0); camera.fov = 36; camera.updateMatrixWorld(true);
  const ahead = share(new Vector3(0, 0, -2.5), camera);
  assert.ok(ahead > 0.15 && ahead < 0.2, ahead.toFixed(3));
  assert.equal(share(new Vector3(0, 0, 2.5), camera), 0);
});

const DOORS = (["demo", "hauptspiel"] as const).flatMap((name) => {
  const game = loadGame(GAMES[name]!);
  return [...game.worlds.values()].flatMap((room) => Object.keys(room.doors).map((hotspot) => {
    const { exit, walkTo } = game.content.rooms.get(room.id)!.def.hotspots![hotspot]!;
    return { ...game, name, from: room.id, to: exit!.room, spawn: exit!.spawn, walkTo };
  }));
});
type Way = (typeof DOORS)[number];

/** Steht vor der Tür. `fresh`: Im Raum dahinter war noch niemand, dort beginnt also seine Szene. */
function standing(t: TestContext, { content, worlds, from, to, spawn, walkTo }: Way, flags: readonly string[], fresh: boolean) {
  const game = playWorld(t, { content, worlds, assets: new Map(), players: [content.game!.player] }), { runtime, travel, actors } = game;
  runtime.runEffects(flags.map((flag) => ({ type: "setFlag", flag })));
  for (const room of fresh ? [from] : [to, from]) {
    if (runtime.state.room !== room) game.go(room, Object.keys(content.rooms.get(room)!.def.spawns)[0]!);
    while (travel.active) game.frame(0.1);
    for (let i = 0; i < 200; i++) { game.frame(0.1); runtime.dispatch({ type: "skip" }); }
  }
  Object.assign(runtime.state.player, { x: walkTo.x, y: walkTo.y });
  actors.reset(from, { player: true });
  game.go(to, spawn);
  for (let i = 0; i < 10 && !travel.active; i++) game.frame(0);
  return game;
}
type Worst = { value: number; where: string };

/** Jeder, der gerade zu sehen ist: wer, wo, wie weit von der Kamera, welcher Anteil am Bild */
function seen({ actors, camera }: ReturnType<typeof standing>, { content, from, to }: Way) {
  camera.updateMatrixWorld(true);
  return ["player", ...[...content.characters.keys()].map((id) => `figur-${id}`)].flatMap((who) => [from, to].flatMap((room) => {
    const root = actors.view(who, room)?.root;
    if (!root?.visible) return [];
    const at = root.getWorldPosition(new Vector3());
    return [{ who, room, distance: Math.hypot(at.x - camera.position.x, at.z - camera.position.z), part: share(at, camera) }];
  }));
}
/** Kleinster Abstand und größter Anteil am Bild über die ganze Fahrt */
function ride(t: TestContext, way: Way, flags: readonly string[], fresh: boolean): { near: Worst; own: Worst; big: Worst } {
  const game = standing(t, way, flags, fresh);
  let near: Worst = { value: Infinity, where: "" }, own = near, big: Worst = { value: 0, where: "" }, sec = 0;
  for (; game.travel.active && sec < 20; sec += STEP) {
    game.frame(STEP);
    if (!game.travel.active) break; // danach führt die Regie
    for (const { who, room, distance, part } of seen(game, way)) {
      const where = `${who} in ${room} bei ${sec.toFixed(1)} s`;
      if (who === "player") own = distance < own.value ? { value: distance, where } : own;
      else if (distance < near.value) near = { value: distance, where };
      if (part > big.value) big = { value: part, where };
    }
  }
  assert.ok(sec > 5 && sec < 20, `die Fahrt dauert ${sec.toFixed(1)} s`);
  return { near, own, big };
}

for (const way of DOORS) for (const [story, flags] of Object.entries(STORIES[way.name])) for (const fresh of [false, true]) {
  test(`FA-E-40: ${way.name}: ${way.from} → ${way.to}, ${story}${fresh ? ", zum ersten Mal" : ""}: Die Kamera hält ${MIN_FIGURE} m Abstand zu jedem, und niemand füllt ein Viertel des Bildes`, (t) => {
    const { near, own, big } = ride(t, way, flags, fresh);
    t.diagnostic(`${near.value.toFixed(2)} m zu ${near.where}, ${own.value.toFixed(2)} m zu ${own.where}, ${(big.value * 100).toFixed(0)} % ${big.where}`);
    assert.ok(near.value >= MIN_FIGURE, `${near.value.toFixed(2)} m zu ${near.where}`);
    assert.ok(own.value >= MIN_OWN, `${own.value.toFixed(2)} m zu ${own.where}`);
    assert.ok(big.value <= MOST_SHARE, `${(big.value * 100).toFixed(0)} % des Bildes: ${big.where}`);
  });
}
