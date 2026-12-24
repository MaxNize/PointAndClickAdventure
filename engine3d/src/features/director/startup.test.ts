// Hochfahren: Was der Countdown zeigt, steht danach in derselben Reihe unter Dampf, und nichts verdeckt es.
import assert from "node:assert/strict";
import test from "node:test";
import { PerspectiveCamera, Vector3 } from "three";
import { insideBox, PLAN, planBox } from "../../world/planWorld.ts";
import { createSpring } from "../../world/flywheel.ts";
import { createRoomFrame } from "../../world/roomFrame.ts";
import { standardView } from "../../world/standardView.ts";
import { content, worlds } from "../../world/testWorld.ts";
import { inWall } from "./follow.ts";
import { COUNTDOWN, FIRST_CUT, PARTS, ROOM, RUNNING, startupLook, SWITCH, tremor } from "./startup.ts";
import type { V3 } from "./track.ts";

const world = worlds.get(ROOM)!, frame = createRoomFrame(world.frame), view = standardView(world), { def } = content.rooms.get(ROOM)!;
const at = ([x, y, z]: V3) => frame.toWorld([x * 200, z * 200], y), STEP = 1 / 30, START = COUNTDOWN.length - 1;
/** „Eins …“ dauert mit Pause 2,3 s, dann läuft dieselbe Einstellung nach dem Start weiter. */
const ONE_SEC = 2.3;
type Moment = { name: string; beat: number; t: number; run?: number };
const look = ({ beat, t, run }: Moment) => startupLook(beat, t, run);
const running = (run: number): Moment => ({ name: `${run.toFixed(2)} s nach dem Start`, beat: START, t: ONE_SEC + run, run });
const waiting = (beat: number, t: number): Moment => ({ name: `Satz ${beat + 1} bei ${t.toFixed(2)} s`, beat, t });
const series = (sec: number, of: (t: number) => Moment) => Array.from({ length: Math.floor(sec / STEP) }, (_, i) => of(i * STEP));
/** Einstellungen am Stück, zwischen ihnen wird geschnitten */
const cuts = [FIRST_CUT, ...RUNNING.slice(1).map((take) => take[0]!.t), 11];
const TAKES = [
  ...[9, 2, 2].map((sec, beat) => series(sec, (t) => waiting(beat, t))),
  [...series(ONE_SEC, (t) => waiting(START, t)), ...series(FIRST_CUT, running)],
  ...cuts.slice(1).map((to, i) => series(to - cuts[i]!, (t) => running(cuts[i]! + t))),
];

function seen(p: V3, moment: Moment) {
  const { fov, position, target } = look(moment), camera = new PerspectiveCamera(fov, 16 / 9, 0.1, 90);
  camera.position.set(...position);
  camera.lookAt(...target);
  camera.updateMatrixWorld();
  return new Vector3(...p).project(camera);
}
const inFrame = (p: V3, moment: Moment, edge = 0.9) => { const s = seen(p, moment); return s.z < 1 && Math.abs(s.x) < edge && Math.abs(s.y) < edge; };
/** Steht etwas aus dem Grundriss oder Lio am Schalter auf dem Weg von der Kamera zum Punkt? `own`: worin der Punkt selbst liegt */
function blocked(p: V3, moment: Moment, own: RegExp): string | undefined {
  const from = new Vector3(...look(moment).position), to = new Vector3(...p), lio = def.hotspots![SWITCH]!.walkTo;
  for (let k = 0; k < 0.98; k += 0.01) {
    const s = from.clone().lerp(to, k), plan = [s.x * 200, s.z * 200, s.y * 100] as const;
    for (const [what, box] of Object.entries(PLAN[ROOM]!.objekte)) if (!own.test(what) && insideBox(planBox(box), plan, 0)) return what;
    if (s.y < 1.75 && Math.hypot(s.x - lio.x / 200, s.z - lio.y / 200) < 0.25) return "Lio";
  }
  return undefined;
}
const shows = (p: V3, moment: Moment, own: RegExp) => {
  assert.ok(inFrame(p, moment), `nicht im Bild, ${moment.name}`);
  assert.equal(blocked(p, moment, own), undefined, `verdeckt, ${moment.name}`);
};

test("FA-E-37: Hochfahren: Der Countdown zeigt Zahnräder, Feuer und Schacht, danach laufen sie in derselben Reihe", () => {
  for (const m of [waiting(1, 0.1), waiting(1, 1.9), running(FIRST_CUT), running(3.6)]) { shows(PARTS.bigGear, m, /^zahnrad/); shows(PARTS.smallGear, m, /^zahnrad/); }
  for (const m of [waiting(2, 0.1), waiting(2, 1.9), running(3.75), running(4.6)]) shows(PARTS.fire, m, /^kessel/);
  for (const m of [running(5.8), running(6.9)]) shows(PARTS.beacon, m, /^kessel|^abzug/);
  for (const m of [waiting(START, 0), running(7.1), running(8.5)]) shows(PARTS.shaft, m, /^schacht/);
});

test("FA-E-37: Hochfahren: Klappe und Schalter stehen im Bild, bevor der Kern beide umlegt, und die Klappe ist auf, bevor geschnitten wird", () => {
  for (const m of [waiting(START, 0.1), running(0), running(0.4), running(FIRST_CUT - 0.05)]) { shows(PARTS.shaft, m, /^schacht/); shows(PARTS.flap, m, /^schacht/); shows(PARTS.knife, m, /^schaltsaeule/); }
  const def = world.motions["schacht-klappe"]!;
  assert.ok(def.type === "pose");
  const flap = createSpring(def.hz, def.damping, (def.delayMs ?? 0) / 1000), open = def.b.rx!;
  flap.set(open, 0);
  const first = Array.from({ length: 300 }, (_, i) => i / 100).find((t) => flap.value(t) >= open)!;
  // Der Klang schlägt bei 0,34 s an, das Bild zittert im selben Augenblick.
  assert.ok(Math.abs(first - 0.34) < 0.06, `Klappe unten bei ${first} s`);
  assert.ok(tremor(first - 0.1) === 0 && Math.abs(tremor(0.34)) > 0.01 && Math.abs(tremor(1.5)) < 0.002);
  assert.ok(Array.from({ length: 30 }, (_, i) => flap.value(FIRST_CUT + i / 10)).every((v) => Math.abs(v - open) < 3), "Klappe schwingt beim Schnitt noch");
});

test("FA-E-37: Hochfahren: Kamera nie in Wand, Möbel oder Figur und nie schneller als 2 m/s", () => {
  const people = [def.hotspots![SWITCH]!.walkTo, ...def.characters!].map((c) => frame.toWorld([c.x, c.y]));
  for (const take of TAKES) take.forEach((moment, i) => {
    const p = at(look(moment).position), [x, y] = frame.toPlan(p), next = take[i + 1];
    assert.ok(!inWall(frame, view, p), `in der Wand, ${moment.name}`);
    for (const [what, box] of Object.entries(PLAN[ROOM]!.objekte)) assert.ok(!insideBox(planBox(box), [x, y, p.y * 100], 8), `in „${what}“, ${moment.name}`);
    for (const f of people) assert.ok(Math.hypot(f.x - p.x, f.z - p.z) > 0.6, `an einer Figur, ${moment.name}`);
    if (next) assert.ok(p.distanceTo(at(look(next).position)) / STEP < 2, `zu schnell, ${moment.name}`);
  });
});
