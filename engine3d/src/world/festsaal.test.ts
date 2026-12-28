// Der graue Festsaal aus Kapitel 1: Über den Tischen hängt für jeden aus dem Jahrgang eine Lampe mit seinem Namen. Jedes Ziel ist aus der
// Standardkamera zu treffen, jeder Name dort zu lesen, und nur einer der beiden Schüler kennt Siegel und Geruch des Briefs.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { Vector3 } from "three/webgpu";
import { createRuntime } from "@engine/core/runtime/runtime.ts";
import { evalCondition } from "@engine/core/state/conditions.ts";
import { LAMPS, namePlace, PLATE, ROOF, rowsOf, TABLE } from "../../assets-src/festsaal-lampen/plan.ts";
import { ROOT } from "../../tools/lib/alias.mjs";
import { nodeShotName, shotName, talksOf } from "../features/director/dialogShots.ts";
import { badShot, blockedFloor, content, crowded, leavesPicture, play, roomOf, speakersOf, targetsOf, worlds } from "./kapitel1Stage.ts";
import { standardGoal } from "./viewCamera.ts";

type V3 = [number, number, number];
const ROOM = "festsaal", HERE = "festsaal.betreten", DONE = [HERE, "k1.r07.begonnen", "k1.r07.klar", "k1.r07.geloest", "rettung.salus"];
const room = roomOf(ROOM), world = worlds.get(ROOM)!, lampOf = (id: string) => `hotspot-lampe-${id}`;

test("FA-E-40: Im Festsaal trifft ein Klick aus der Standardkamera jedes Ziel, jede Lampe und jede Figur, Wege und Kameras sind frei", (t) => {
  for (const [flags, many] of [[[HERE], 6 + 16 + 3], [DONE, 6 + 16 + 3], [[HERE, "k1.r07.geloest", "k1.r07.abgereist"], 5 + 16 + 2]] as const) {
    const game = play(t);
    game.enter(ROOM, flags);
    game.look(standardGoal(game.stage.active.frame, game.stage.active.view));
    const targets = targetsOf(ROOM, game.state).filter((h) => { const when = room.hotspots![h]?.visibleIf; return !when || evalCondition(when, game.state); });
    assert.equal(targets.length, many);
    assert.deepEqual(targets.flatMap((h) => { const hit = game.aim(h); return hit === h ? [] : [`${h}: ${hit}`]; }), []);
  }
  const game = play(t);
  game.enter(ROOM, [HERE]);
  assert.deepEqual([...blockedFloor(ROOM), ...leavesPicture(game, ROOM, "von-lehrgang"), ...new Set(crowded(game, ROOM))], []);
});

test("FA-E-40: Jede Lampe trägt ihren eigenen Namen und ist im Modell ein eigenes Teil, das sich einzeln schalten lässt", () => {
  const plates = world.assets.find((a) => a.id === "festsaal-lampen")!.grey!, { nodes } = JSON.parse(readFileSync(`${ROOT}assets-out/festsaal-lampen.report.json`, "utf8")) as { nodes: string[] };
  assert.equal(new Set(LAMPS.map((l) => l.name)).size, 16);
  assert.deepEqual(LAMPS.filter(({ id, name }) => room.hotspots![lampOf(id)]?.name !== name || !nodes.includes(`part:lampe-${id}`)).map((l) => l.id), []);
  for (const { id, at } of LAMPS) assert.ok(new Vector3(at[0], at[1] - PLATE.below, at[2]).distanceTo(new Vector3(...plates.find((p) => p.hotspot === lampOf(id))!.at)) < 0.01, id);
  for (const { def: { id, name } } of content.characters.values()) if (/-(neue-freundin|neuer-freund|mitschueler|schueler-[a-z-]+)$/.test(id)) assert.ok(LAMPS.some((l) => l.name === name), `${name} hat keine Lampe`);
});

test("FA-E-40: Aus der Standardkamera ist jeder Name in Full HD mindestens 16 Bildpunkte hoch und von keiner anderen Lampe verdeckt", () => {
  const { position: [ex, ey, ez], target: [, ty], fov } = world.cameras.standard!, scale = 540 / Math.tan((fov! * Math.PI) / 360), pitch = Math.atan2(ty - ey, ez);
  const seen = LAMPS.map(({ id, name, at: [x, y, z] }) => { const d = ez - z, px = scale / d; return { id, d, x: (x - ex) * px, y: (y - PLATE.below - ey) * px, w: (PLATE.size[0] / 2) * px, h: (PLATE.size[1] / 2) * px, top: (PLATE.size[1] / 2 + ROOF) * px, text: Math.min(...rowsOf(name).map((r) => r.size)) * px }; });
  assert.deepEqual(seen.filter((s) => s.text < 16 || Math.abs(s.x) + s.w > 960 || s.y + s.top > 540 + Math.tan(pitch) * scale).map((s) => `${s.id}: ${s.text.toFixed(0)} px`), []);
  assert.deepEqual(seen.flatMap((s) => seen.filter((o) => o.d < s.d && Math.abs(o.x - s.x) < o.w + s.w && Math.abs(o.y - s.y) < o.h + s.h).map((o) => `${o.id} vor ${s.id}`)), []);
});

test("FA-E-37: Im Festsaal hat jedes Gespräch je Sprecher eine Ansicht, beide Gesichter sind frei", (t) => {
  const game = play(t), talks = talksOf(room), there = Object.keys(world.cameras).filter((n) => n.startsWith("gespraech-"));
  game.enter(ROOM, [HERE]);
  assert.deepEqual([...new Set(talks.map((k) => k.dialog))].sort(), ["r07-patiens", "r07-post", "r07-salus", "r07-suppe"]);
  const wanted = talks.flatMap((k) => speakersOf(k.dialog).map((s) => shotName(k.dialog, s))), nodes = talks.flatMap((k) => Object.keys(content.dialogs.get(k.dialog)!.nodes).map((n) => nodeShotName(k.dialog, n)));
  assert.deepEqual([wanted.filter((n) => !there.includes(n)), there.filter((n) => !wanted.includes(n) && !nodes.includes(n))], [[], []]);
  assert.deepEqual([...new Set(talks.flatMap((k) => speakersOf(k.dialog).flatMap((s) => badShot(game, ROOM, k, s))))], []);
});

test("FA-E-41: Nur Salus nennt Kräuterzweig und Thymian, beides steht am Brief, und beide hören dieselben Fragen", () => {
  const said = (id: string) => Object.values(content.dialogs.get(id)!.nodes).flatMap((n) => (n.lines ?? []).filter((l) => l.speaker !== "player").map((l) => l.text)).join(" ");
  const asked = (id: string) => content.dialogs.get(id)!.nodes.start!.options!.filter((o) => o.id !== "name").map((o) => o.text), letter = content.items.get("brief-kranke-mutter")!.def.description;
  for (const word of ["Kräuterzweig", "Thymian"]) assert.deepEqual([letter, said("r07-salus"), said("r07-patiens")].map((s) => s.includes(word)), [true, true, false], word);
  assert.deepEqual(asked("r07-salus"), asked("r07-patiens"));
});

test("FA-E-41: Iuvares Rat zum Brief richtet sich danach, ob Vita ihn schon gelesen oder übergeben hat", () => {
  const talk = room.characters!.find((c) => c.character === "iuvare-sal-professor-alchemie")!.verbs!.talk!;
  const OPEN = ["k1.r07.begonnen", "k1.r07.klar"], cases: Array<[string[], string]> = [
    [OPEN, "Frag jeden, der ihn haben will, etwas, das nur der Richtige wissen kann."],
    [[...OPEN, "k1.r07.gelesen"], "Du weißt, wem er gehört? Dann los. ‚Eilt‘ steht drauf."],
    [[...OPEN, "k1.r07.gelesen", "k1.r07.geloest"], "Angekommen ist er also. Lass ihm ein bisschen Zeit."],
  ];
  for (const [flags, line] of cases) {
    const runtime = createRuntime(content, { room: ROOM, spawn: "von-lehrgang" }), said: string[] = [];
    runtime.events.on("say", ({ text }) => said.push(text));
    for (const flag of flags) runtime.setFlag(flag);
    runtime.runEffects(talk);
    assert.deepEqual(said, [line], flags.join(", "));
  }
});

test("FA-E-41: Die Ankunft endet mit Vitas Namen: zuerst auf ihrer Lampe, dann auf ihrem Platz am Tisch, frei neben dem Koffer", () => {
  type Point = { position: V3; target: V3; fov: number };
  const path = world.scenes!["festsaal-ankunft"]!.shots.at(-1)!.path as Point[], vita = LAMPS.find((l) => l.id === "vita")!, [nx, nz] = namePlace(vita);
  /** Lage im Bild, −1 bis 1 nach rechts und oben */
  const seen = ({ position, target, fov }: Point, spot: Vector3) => {
    const eye = new Vector3(...position), ahead = new Vector3(...target).sub(eye).normalize(), right = ahead.clone().cross(new Vector3(0, 1, 0)).normalize(), way = spot.clone().sub(eye), scale = Math.tan((fov * Math.PI) / 360) * way.dot(ahead);
    return [way.dot(right) / scale / (16 / 9), way.dot(right.cross(ahead)) / scale] as const;
  };
  const lamp = new Vector3(vita.at[0], vita.at[1] - PLATE.below, vita.at[2]), name = new Vector3(nx, TABLE.y, nz), inside = ([x, y]: readonly [number, number], most: number) => Math.abs(x) < most && Math.abs(y) < most;
  assert.ok(inside(seen(path[0]!, lamp), 0.6) && !inside(seen(path[0]!, name), 1), "Anfang");
  assert.ok(inside(seen(path.at(-1)!, name), 0.6), "Ende");
});
