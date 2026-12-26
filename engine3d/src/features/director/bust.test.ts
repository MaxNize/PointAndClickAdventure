// Nahaufnahme der Büste mit der echten Laufzeit, ohne Browser: Ablauf, freier Weg, Bogen, Abbruch, ruhiges Bild.
import assert from "node:assert/strict";
import test from "node:test";
import { MathUtils, PerspectiveCamera, type Vector3 } from "three";
import type { WorldContext } from "../../world/context.ts";
import { createRuntimeHost } from "../../app/runtimeHost.ts";
import { figureBox, insideBox, PLAN, planBox } from "../../world/planWorld.ts";
import { createRoomFrame } from "../../world/roomFrame.ts";
import { standardView } from "../../world/standardView.ts";
import { content, newRuntime, worlds } from "../../world/testWorld.ts";
import { standardGoal } from "../../world/viewCamera.ts";
import { ARC, BUST_LINE, createBustCamera } from "./bust.ts";
import { createDesk, type Frame } from "./desk.ts";
import { inWall } from "./follow.ts";

const STEP = 1 / 60, world = worlds.get("galerie")!, frame = createRoomFrame(world.frame), view = standardView(world), { def } = content.rooms.get("galerie")!;
const bust = world.assets.find((a) => a.id === "bueste")!, spot = def.hotspots!["hotspot-bueste"]!, center = frame.toWorld(bust.at!, 1.525);
/** Winkel der Kamera um die Büste, 0 ist von vorn */
const around = (f: Frame) => { const [x, y] = frame.toPlan(f.position); return Math.atan2(x - bust.at![0], y - bust.at![1]) * MathUtils.RAD2DEG - bust.rotationY!; };

let reduced = false;
Object.assign(globalThis, { location: { search: "" } });
function look(calm = false) {
  reduced = calm;
  globalThis.matchMedia = (() => ({ get matches() { return reduced; } })) as unknown as typeof matchMedia;
  const host = createRuntimeHost(newRuntime("galerie")), { runtime } = host, { state } = runtime;
  [state.player.x, state.player.y] = [spot.walkTo.x, spot.walkTo.y];
  const ctx = { host, stage: { active: { id: "galerie", def, world, frame, view } } } as unknown as Pick<WorldContext, "host" | "stage">;
  const follow = () => standardGoal(frame, view, [state.player.x, state.player.y]), desk = createDesk(follow), scene = createBustCamera(ctx, desk), all: Frame[] = [desk.update(0)];
  const run = (sec: number) => { for (let t = 0; t < sec - 1e-6; t += STEP) { host.frame(STEP * 1000); scene.update(STEP); all.push(desk.update(STEP)); } };
  const interact = () => assert.ok(runtime.dispatch({ type: "interact", target: "hotspot-bueste", verb: "look" }).ok);
  interact();
  return { runtime, state, desk, scene, all, run, follow, interact };
}
const isHome = ({ desk, follow }: ReturnType<typeof look>) => desk.owner === undefined && desk.update(0).position.distanceTo(follow().position) < 1e-6;

/** Frei von Wand, Möbeln und Figuren, Blick höchstens 150° je Sekunde */
function clear(all: readonly Frame[]) {
  let before: Vector3 | undefined;
  for (const [i, f] of all.entries()) {
    const [x, y] = frame.toPlan(f.position), at = [x, y, f.position.y * 100] as const, where = `${(i * STEP).toFixed(2)} s, Kamera ${x.toFixed(0)}/${y.toFixed(0)}`;
    assert.ok(!inWall(frame, view, f.position), `in der Wand: ${where}`);
    for (const [what, box] of Object.entries({ ...PLAN.galerie!.objekte, bueste: PLAN.galerie!.hotspots["hotspot-bueste"]! })) assert.ok(!insideBox(planBox(box), at, 15), `in „${what}“: ${where}`);
    for (const c of [spot.walkTo, ...def.characters!]) assert.ok(!insideBox(figureBox([c.x, c.y], 60, 197, 0, 60), at, 20), `an einer Figur: ${where}`);
    const dir = f.target.clone().sub(f.position).normalize(), turn = before ? (dir.angleTo(before) * MathUtils.RAD2DEG) / STEP : 0;
    assert.ok(turn <= 150, `${turn.toFixed(0)} °/s: ${where}`);
    before = dir;
  }
}

test("FA-E-37: Büste: Lios Satz gibt es wörtlich, von „hohl“ ist erst im zweiten die Rede", () => {
  const says = spot.verbs!.look!.flatMap((e) => (e.type === "say" ? [e.text] : []));
  assert.ok(says[0]!.startsWith(BUST_LINE), "Die Zeile fehlt in content3d, die Nahaufnahme käme nie");
  assert.ok(!/hohl|Guss/.test(says[0]!) && /hohl/.test(says[1]!));
});

test("FA-E-37: Büste: heran, 15° Bogen vor der Auflösung, zurück, ohne Wand, Möbel und Figuren im Weg", () => {
  const shot = look(), { run, all, state, desk } = shot;
  let reveal: number | undefined;
  const near: number[] = [];
  for (let i = 0; i < 14 / STEP; i++) {
    run(STEP);
    const f = all.at(-1)!;
    if (desk.owner === "bueste" && f.position.distanceTo(center) < 2.3) near.push(around(f));
    if (state.speech && !state.speech.text.startsWith(BUST_LINE)) reveal ??= around(f);
  }
  clear(all);
  assert.ok(isHome(shot), "am Ende nicht auf der Folgekamera");
  const swept = Math.max(...near) - Math.min(...near);
  assert.ok(Math.abs(swept - 15) < 0.6, `Bogen ${swept.toFixed(1)}°`);
  assert.ok(near.every((a) => Math.abs(a) < 20), "so weit seitlich ist die Täuschung nicht geprüft");
  assert.ok(reveal! < ARC.to + 5, `beim zweiten Satz erst bei ${reveal!.toFixed(1)}°`);
  assert.ok(near.length * STEP > 7, "zu kurz nah");
});

test("FA-E-37: Büste: Kopf und Schild sind im Bild, der Kopf füllt es zu mehr als der Hälfte", () => {
  const { run, all } = look();
  for (const sec of [2.4, 2, 3]) {
    run(sec);
    const f = all.at(-1)!, camera = new PerspectiveCamera(f.fov, 16 / 9, 0.1, 90), y = (h: number) => center.clone().setY(h).project(camera);
    camera.position.copy(f.position);
    camera.lookAt(f.target);
    camera.updateMatrixWorld();
    const top = y(2), low = y(0.99);
    assert.ok(top.y < 0.98 && low.y > -0.98 && Math.abs(top.x) < 0.5, `oben ${top.y.toFixed(2)}, unten ${low.y.toFixed(2)}`);
    assert.ok(top.y - low.y > 1.2);
  }
});

test("FA-E-37: Büste: Jeder Klick bricht ab, auch mitten im Bogen, und der zweite Satz fährt nicht noch einmal heran", () => {
  for (const sec of [0.5, 1.5, 3, 7]) {
    const shot = look();
    shot.run(sec);
    assert.equal(shot.desk.owner, "bueste");
    shot.runtime.dispatch({ type: "skip" });
    assert.equal(shot.desk.owner, undefined);
    shot.run(0.7);
    clear(shot.all);
    assert.ok(isHome(shot), `nach ${sec} s`);
    shot.run(6);
    assert.ok(isHome(shot), `später nach ${sec} s`);
  }
});

test("FA-E-37: Büste: Zweimal ansehen zeigt sie zweimal", () => {
  const shot = look();
  shot.run(14);
  shot.interact();
  shot.run(3);
  assert.equal(shot.desk.owner, "bueste");
});

test("FA-E-37: Büste: „Bewegung verringern“ bekommt ein stehendes Bild zwischen zwei Schnitten", () => {
  const shot = look(true);
  shot.run(14);
  assert.ok(isHome(shot));
  const spots = new Set(shot.all.map((f) => f.position.toArray().map((v) => v.toFixed(4)).join()));
  assert.equal(spots.size, 2);
});
