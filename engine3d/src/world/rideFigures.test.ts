// Türfahrten aller Spiele, Bild für Bild wie im Spiel (FA-E-31): Kamera und Spielfigur halten Abstand zu jedem, der dasteht, und niemand füllt das Bild.
// Neue Türen und Figuren kommen von selbst dazu. Mit und ohne die Szene, die im neuen Raum wartet.
import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { Vector3, type PerspectiveCamera } from "three";
import { GAMES } from "../../tools/lib/games.mjs";
import { doorFrom } from "./doors.ts";
import { loadGame } from "./loadGame.ts";
import { playWorld } from "./testPassages.ts";

const STEP = 1 / 60;
/** Waagerechter Abstand (m) zu jeder stehenden Figur und größter Anteil am Bild */
const MIN_FIGURE = 0.9, MOST_SHARE = 0.25;
/** Abstand (m) zur eigenen Figur, auch wenn sie geht: Sie weicht aus, und neben mancher Tür steht gleich eine Säule. */
const MIN_OWN = 0.7;
/** So weit (m) geht die Spielfigur an anderen vorbei, außer sie steht vor der Tür oder an ihrem Platz schon näher. */
const MIN_BERTH = 0.75;
/** Umriss einer stehenden Figur (m, reichlich): Rock, Schultern, Kopf */
const SHAPE = [[-0.3, 0], [0.3, 0], [0.24, 1.38], [0.12, 1.45], [0.12, 1.72], [-0.12, 1.72], [-0.12, 1.45], [-0.24, 1.38]] as const;
/** Bildpunkte je Seite, an denen gezählt wird */
const GRID = 40;

/** Stände der Geschichte, zwischen denen andere Leute in den Räumen stehen */
const LESSON = ["zimmer.gutta-draussen", "korridor.betreten", "rezeptbuch.erhalten"], EXAM = [...LESSON, "pruefung.begonnen"];
const CHAPTER = [...EXAM, "kapitel1.begonnen", "lehrgang.betreten"];
const STORIES = { demo: { immer: [] }, hauptspiel: { "vor der Prüfung": LESSON, "in der Prüfung": EXAM, "am Abend": [...EXAM, "pruefung.bestanden", "tag.abend"] }, kapitel1: { "vor der Vorlesung": ["lehrgang.betreten"], "mit Professor": ["lehrgang.betreten", "vorlesung.professor-da"], "auf der Suche": ["lehrgang.betreten", "vorlesung.vorbei", "zeit.s1w1-techniken", "k1.r01.gehoert", "k1.r01.begonnen"] },
  /** Räume des Prologs mit den Leuten von Kapitel 1 */
  "kapitel1 über dem Prolog": { "am Tag": CHAPTER, "am letzten Abend": [...CHAPTER, "zeit.s1w20", "tag.abend"] } } as const;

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
test("FA-E-31: Der Umriss zählt richtig: 2,5 m vor der Kamera rund ein Sechstel des Bildes, hinter ihr nichts", (t) => {
  const { content, worlds } = loadGame(GAMES.demo!), { camera } = playWorld(t, { content, worlds, assets: new Map(), players: [content.game!.player] });
  camera.position.set(0, 0.9, 0); camera.rotation.set(0, 0, 0); camera.fov = 36; camera.updateMatrixWorld(true);
  const ahead = share(new Vector3(0, 0, -2.5), camera);
  assert.ok(ahead > 0.15 && ahead < 0.2, ahead.toFixed(3));
  assert.equal(share(new Vector3(0, 0, 2.5), camera), 0);
});

const DOORS = (["demo", "hauptspiel", "kapitel1", "kapitel1 über dem Prolog"] as const).flatMap((name) => {
  const below = name === "kapitel1 über dem Prolog", game = loadGame(GAMES[below ? "kapitel1" : name]!);
  return [...game.worlds.values()].filter((room) => game.own.has(room.id) !== below).flatMap((room) => Object.keys(room.doors).map((hotspot) => {
    const { exit, walkTo } = game.content.rooms.get(room.id)!.def.hotspots![hotspot]!;
    return { ...game, name, from: room.id, to: exit!.room, spawn: exit!.spawn, walkTo };
  }));
}).filter(({ worlds, from, to }) => !doorFrom(worlds, from, to)!.how); // Ein Schnitt hat keine Fahrt. Welche Türen das sind, prüft rideCalm.test.ts.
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
/** Abstände der Spielfigur zu jedem, der zu sehen ist */
const besides = ({ actors }: ReturnType<typeof standing>, { content, from, to }: Way) => {
  const own = actors.view("player")!.root.position;
  return [...content.characters.keys()].flatMap((id) => [from, to].flatMap((room) => { const root = actors.view(`figur-${id}`, room)?.root; return root?.visible ? [{ key: `figur-${id} in ${room}`, distance: Math.hypot(root.position.x - own.x, root.position.z - own.z) }] : []; }));
};
/** Wie nah die Spielfigur jemandem kam, näher als vor der Tür und an ihrem Platz. `Infinity`, wenn sie überall Abstand hielt */
function closest(tracks: Track): Worst {
  let worst: Worst = { value: Infinity, where: "" };
  for (const [key, track] of tracks) {
    const least = track.reduce((a, b) => (b.distance < a.distance ? b : a)), ends = Math.min(track[0]!.distance, track.at(-1)!.distance);
    if (least.distance < Math.min(MIN_BERTH, ends - 0.02) && least.distance < worst.value) worst = { value: least.distance, where: `${key} bei ${least.sec.toFixed(1)} s` };
  }
  return worst;
}
type Track = Map<string, { distance: number; sec: number }[]>;
/** Merkt sich, wie weit die Spielfigur in diesem Bild von jedem weg ist. */
function follow(tracks: Track, near: ReturnType<typeof besides>, sec: number) {
  for (const { key, distance } of near) { if (!tracks.has(key)) tracks.set(key, []); tracks.get(key)!.push({ distance, sec }); }
}
/** Kleinster Abstand und größter Anteil am Bild über die ganze Fahrt */
function ride(t: TestContext, way: Way, flags: readonly string[], fresh: boolean): { near: Worst; own: Worst; big: Worst; /** Spielfigur zu nah an jemandem */ walk: Worst } {
  const game = standing(t, way, flags, fresh);
  let near: Worst = { value: Infinity, where: "" }, own = near, big: Worst = { value: 0, where: "" }, sec = 0;
  const tracks = new Map() as Track;
  for (; game.travel.active && sec < 20; sec += STEP) {
    game.frame(STEP);
    if (!game.travel.active) break; // danach führt die Regie
    follow(tracks, besides(game, way), sec);
    for (const { who, room, distance, part } of seen(game, way)) {
      const where = `${who} in ${room} bei ${sec.toFixed(1)} s`;
      if (who === "player") own = distance < own.value ? { value: distance, where } : own;
      else if (distance < near.value) near = { value: distance, where };
      if (part > big.value) big = { value: part, where };
    }
  }
  assert.ok(sec > 5 && sec < 20, `die Fahrt dauert ${sec.toFixed(1)} s`);
  return { near, own, big, walk: closest(tracks) };
}

for (const way of DOORS) for (const [story, flags] of Object.entries(STORIES[way.name])) for (const fresh of [false, true]) {
  test(`FA-E-31: ${way.name}: ${way.from} → ${way.to}, ${story}${fresh ? ", zum ersten Mal" : ""}: Die Kamera hält ${MIN_FIGURE} m Abstand zu jedem, die Spielfigur ${MIN_BERTH} m, und niemand füllt ein Viertel des Bildes`, (t) => {
    const { near, own, big, walk } = ride(t, way, flags, fresh);
    t.diagnostic(`${near.value.toFixed(2)} m zu ${near.where}, ${own.value.toFixed(2)} m zu ${own.where}, ${(big.value * 100).toFixed(0)} % ${big.where}`);
    assert.ok(near.value >= MIN_FIGURE, `${near.value.toFixed(2)} m zu ${near.where}`);
    assert.ok(own.value >= MIN_OWN, `${own.value.toFixed(2)} m zu ${own.where}`);
    assert.equal(walk.value, Infinity, `die Spielfigur geht ${walk.value.toFixed(2)} m an ${walk.where} vorbei`);
    assert.ok(big.value <= MOST_SHARE, `${(big.value * 100).toFixed(0)} % des Bildes: ${big.where}`);
  });
}

test("FA-E-31: Am letzten Abend steht Honor im Zimmer, die Fahrten oben rechnen also mit ihm", (t) => {
  const way = DOORS.find((d) => d.name === "kapitel1 über dem Prolog" && d.from === "zimmer")!, there = (flags: readonly string[]) => seen(standing(t, way, flags, false), way).some(({ who }) => who === "figur-honor-plumbum-mitschueler");
  assert.deepEqual([there(STORIES[way.name as "kapitel1 über dem Prolog"]["am letzten Abend"]), there(CHAPTER)], [true, false]);
});
