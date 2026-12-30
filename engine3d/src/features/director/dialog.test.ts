// Dialogkamera ohne Browser: Jedes Gespräch hat für jeden Sprecher eine Ansicht, und keine steht in Wand, Möbel oder
// Figur, verdeckt das Gesicht oder springt über die Achse. Neue Räume und Dialoge kommen von selbst dazu.
import assert from "node:assert/strict";
import test from "node:test";
import { MathUtils, Vector3 } from "three";
import type { Point } from "@engine/core/schema/index.ts";
import { insideBox, PLAN, planBox } from "../../world/planWorld.ts";
import { createRoomFrame } from "../../world/roomFrame.ts";
import { ASPECT, standardView } from "../../world/standardView.ts";
import { content, worlds } from "../../world/testWorld.ts";
import { standardGoal } from "../../world/viewCamera.ts";
import { effectsIn } from "./scenes/checkTimes.ts";
import { nodeShotName, PLAYER_SPEAKER, SETTLE_SEC, shotAt, shotName, speakerOf, talksOf } from "./dialogShots.ts";
import { inWall } from "./follow.ts";

/** Lio (cm). Die übrigen Maße nennt der Grundriss. */
const LIO = 170;
/** So viel Luft bleibt um Gesicht und Kamera (m). */
const CLEAR = 0.3, NEAR_FIGURE = 0.6;
const COUNT = 12;

const TALKS = [...worlds.values()].flatMap((world) => talksOf(content.rooms.get(world.id)!.def).map((talk) => ({ world, talk })));
const speakersOf = (dialog: string) => {
  const found = new Set([PLAYER_SPEAKER]); // bei der Auswahl zu sehen, auch wenn er nie spricht
  const walk = (v: unknown): void => {
    if (typeof v !== "object" || v === null) return;
    if (typeof (v as { speaker?: unknown }).speaker === "string") found.add((v as { speaker: string }).speaker);
    Object.values(v).forEach(walk);
  };
  walk(content.dialogs.get(dialog)!.nodes);
  return [...found];
};

/** Ruhige Fassungen der Zeitspiele, die jemand an einem Ding beginnt (FA-E-85). Beim Brauen gibt es keine als Gespräch. Ohne Gegenüber bleibt die Ansicht des Raums stehen. */
const calmTalks = () => [...worlds.keys()].flatMap((id) => effectsIn(content.rooms.get(id)!.def.hotspots, content)).flatMap((e) => (e.type === "startTiming" ? [content.timings.get(e.timing)!.def] : [])).flatMap((def) => (def.kind === "heat" ? [] : [def.calm]));

test("FA-E-37, FA-E-85: jeder Dialog gehört zu einem Gespräch in einem Raum oder ist die ruhige Fassung eines Zeitspiels", () => {
  assert.deepEqual([...TALKS.map(({ talk }) => talk.dialog), ...calmTalks()].sort(), [...content.dialogs.keys()].sort());
});

test("FA-E-37: kein Sprecher ist ohne Kameraansicht, in allen Dialogen", () => {
  const missing = TALKS.flatMap(({ world, talk: { dialog } }) => speakersOf(dialog).filter((speaker) => !world.cameras[shotName(dialog, speaker)]).map((speaker) => `${dialog}: ${speaker}`));
  assert.deepEqual(missing, []);
  assert.ok(TALKS.length > 0, "keine Gespräche gefunden");
});

const nodesOf = (dialog: string) => Object.keys(content.dialogs.get(dialog)!.nodes);

test("FA-E-37: jede Gesprächsansicht gehört zu einem Dialog und einem Sprecher oder einer Antwort", () => {
  const known = new Set(TALKS.flatMap(({ talk }) => [...speakersOf(talk.dialog).map((s) => shotName(talk.dialog, s)), ...nodesOf(talk.dialog).map((n) => nodeShotName(talk.dialog, n))]));
  for (const world of worlds.values()) for (const name of Object.keys(world.cameras)) assert.ok(!name.startsWith("gespraech-") || known.has(name), `${world.id}: „${name}“ zeigt niemand`);
});

/** Ansichten je Sprecher, dazu eigene einer Antwort. Die zeigen den, der angesprochen ist. */
const shotsOf = (world: (typeof TALKS)[number]["world"], { dialog, partner }: (typeof TALKS)[number]["talk"]) => [
  ...speakersOf(dialog).map((speaker) => ({ speaker, name: shotName(dialog, speaker) })),
  ...nodesOf(dialog).map((n) => ({ speaker: partner, name: nodeShotName(dialog, n) })).filter(({ name }) => world.cameras[name]),
];

for (const { world, talk } of TALKS) for (const { speaker, name } of shotsOf(world, talk)) test(`FA-E-37: ${world.id}: ${name}, Blick auf ${speaker} ist frei und steht auf der Seite der Standardkamera`, () => {
  const camera = world.cameras[name];
  assert.ok(camera, `In world3d/${world.id}/cameras.json fehlt „${name}“`);
  const frame = createRoomFrame(world.frame), view = standardView(world), plan = PLAN[world.id]!, { def } = content.rooms.get(world.id)!;
  const people = [{ id: PLAYER_SPEAKER, at: talk.stand, tall: LIO }, ...(def.characters ?? []).map((c) => ({ id: c.character, at: [c.x, c.y] as Point, tall: plan.characters[c.character]!.hoehe_cm }))];
  const who = people.find((p) => p.id === speaker)!, listener = people.find((p) => p.id === (speaker === PLAYER_SPEAKER ? talk.partner : PLAYER_SPEAKER))!;
  const face = frame.toWorld(who.at).add(new Vector3(0, (who.tall * 0.88) / 100, 0));
  const boxes = Object.entries({ ...plan.objekte, ...plan.hotspots }).map(([what, b]) => ({ what, box: planBox(b) }));
  // Achse zwischen den beiden im Grundriss: Alle Ansichten stehen auf derselben Seite, sonst tauschen sie im Bild die Plätze.
  const side = ([x, y]: Point) => Math.sign((listener.at[0] - who.at[0]) * (y - who.at[1]) - (listener.at[1] - who.at[1]) * (x - who.at[0]));

  for (let i = 0; i <= COUNT; i++) {
    const { position: p, target, fov } = shotAt(frame, camera, (i / COUNT) * SETTLE_SEC), [x, y] = frame.toPlan(p);
    const where = `Kamera ${x.toFixed(0)}/${y.toFixed(0)}, ${p.y.toFixed(2)} m`;
    assert.ok(!inWall(frame, view, p), `in der Wand: ${where}`);
    for (const { what, box } of boxes) assert.ok(!insideBox(box, [x, y, p.y * 100], 15), `in „${what}“: ${where}`);
    for (const f of people) assert.ok(frame.toWorld(f.at).setY(p.y).distanceTo(p) > NEAR_FIGURE, `an ${f.id}: ${where}`);
    assert.equal(side([x, y]), side(frame.toPlan(standardGoal(frame, view, talk.stand).position)), `auf der falschen Seite der Achse: ${where}`);

    // Der Blick aufs Gesicht ist frei, von Möbeln und von den anderen
    const reach = face.distanceTo(p);
    for (let s = 0.1; s < reach - 0.35; s += 0.05) {
      const q = p.clone().lerp(face, s / reach), [qx, qy] = frame.toPlan(q);
      for (const { what, box } of boxes) assert.ok(!insideBox(box, [qx, qy, q.y * 100]), `„${what}“ verdeckt ${speaker}`);
      for (const f of people) if (f !== who && q.y < frame.floorAt(f.at) + f.tall / 100 + 0.1) assert.ok(frame.toWorld(f.at).setY(q.y).distanceTo(q) > CLEAR, `${f.id} verdeckt ${speaker}`);
    }

    // Das Gesicht liegt im oberen Teil des Bildes: unten steht die Auswahl, oben die Sprechblase.
    const ahead = target.clone().sub(p).normalize(), right = ahead.clone().cross(new Vector3(0, 1, 0)).normalize(), up = right.clone().cross(ahead), d = face.clone().sub(p), depth = d.dot(ahead);
    const tall = Math.tan((fov / 2) * MathUtils.DEG2RAD), across = d.dot(right) / depth / tall / ASPECT, above = d.dot(up) / depth / tall;
    assert.ok(Math.abs(across) < 0.6 && above > -0.05 && above < 0.5, `Gesicht bei ${across.toFixed(2)}/${above.toFixed(2)} im Bild`);
  }
});

test("FA-E-37: im Bild ist der Sprecher, bei der Auswahl Lio, dazwischen weiter der letzte", () => {
  const kolben = { actor: "figur-kolben", character: "kolben" }, lio = { actor: "player", character: "lio" };
  assert.equal(speakerOf(kolben, false, undefined), "kolben");
  assert.equal(speakerOf(lio, false, "kolben"), PLAYER_SPEAKER);
  assert.equal(speakerOf(undefined, false, "kolben"), "kolben");
  assert.equal(speakerOf(undefined, true, "kolben"), PLAYER_SPEAKER);
});
