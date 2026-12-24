// Eine Figur läuft wirklich durch die Welt: Weg und Drehung ohne Sprünge, aufgesetzte Füße bleiben stehen.
import assert from "node:assert/strict";
import { test } from "node:test";
import { Vector3, type Object3D, type SkinnedMesh } from "three";
import { indexNodes } from "./assets.ts";
import { createFigure } from "./figures.ts";
import { createFollow, wrapAngle } from "./follow.ts";
import { body, spec } from "./testFigure.ts";

const SPEED = 1.6;
type Leg = { to: [number, number] } | { stand: number; yaw?: number };

/** Läuft einen Weg wie der Kern: festes Tempo, Knicke, sofortiger Halt. Misst, was `each` nicht sieht. */
function walk(legs: readonly Leg[], fps = 60) {
  const { root, clips } = body(), model = createFigure("neu", { asset: { root, clips, node: indexNodes(root) } as never, spec: spec() }), follow = createFollow();
  const bones = new Map<string, Object3D>(), steps: string[] = [], track: { x: number; z: number; yaw: number; speed: number }[] = [];
  model.root.traverse((o) => { if ((o as { isBone?: boolean }).isBone) bones.set(o.name, o); });
  model.onStep = (f) => steps.push(f);
  const soles = ["l", "r"].flatMap((s) => { const f = bones.get(`foot_${s}`)!, h = f.getWorldPosition(new Vector3()).y, toe = bones.get(`toe_${s}`)!.position.z; return [-0.75, 1].map((k) => ({ f, at: new Vector3(0, -h, k * toe), from: undefined as Vector3 | undefined })); });
  const goal = new Vector3(), dt = 1 / fps;
  let slip = 0, float = 0, sink = 0, yaw = 0;
  follow.goTo(goal, 0, { snap: true });
  const frame = () => {
    follow.goTo(goal, yaw);
    follow.update(dt);
    model.root.position.copy(follow.position);
    model.root.rotation.y = follow.yaw;
    model.update(dt, { speed: follow.speed, turnLeft: follow.turnLeft });
    track.push({ x: follow.position.x, z: follow.position.z, yaw: follow.yaw, speed: follow.speed });
    let low = 1;
    for (const s of soles) {
      const p = s.f.localToWorld(s.at.clone());
      low = Math.min(low, p.y);
      if (p.y > 0.006) { s.from = undefined; continue; }
      s.from ??= p;
      slip = Math.max(slip, Math.hypot(p.x - s.from.x, p.z - s.from.z));
    }
    float = Math.max(float, low); sink = Math.max(sink, -low);
  };
  for (const leg of legs) {
    if ("stand" in leg) { model.setActivity("idle"); yaw = leg.yaw ?? yaw; for (let i = 0; i < leg.stand * fps; i++) frame(); continue; }
    model.setActivity("walk");
    const end = new Vector3(leg.to[0], 0, leg.to[1]);
    while (goal.distanceTo(end) > 1e-6) { const d = end.clone().sub(goal); yaw = Math.atan2(d.x, d.z); goal.addScaledVector(d.normalize(), Math.min(SPEED * dt, goal.distanceTo(end))); frame(); }
  }
  return { slip, float, sink, steps, track, fps, model, end: follow };
}

for (const [name, legs] of Object.entries<Leg[]>({
  "gerader Weg": [{ stand: 0.5 }, { to: [0, 4] }, { stand: 1 }],
  "Kurven": [{ stand: 0.5 }, { to: [0, 2] }, { to: [2, 2] }, { to: [2, 0.5] }, { to: [3, 1.5] }, { stand: 1 }],
  "Umwenden im Stand": [{ stand: 0.5 }, { stand: 1.2, yaw: Math.PI }, { stand: 1.2, yaw: 1.4 }, { stand: 1.2, yaw: 0.9 }],
  "kurze Wege": [{ stand: 0.3 }, { to: [0, 0.3] }, { stand: 1 }, { to: [0.6, 0.3] }, { stand: 1 }],
})) for (const fps of [30, 60, 144]) test(`FA-E-31: ${name}, ${fps} Bilder je Sekunde: kein aufgesetzter Fuß rutscht`, () => {
  const r = walk(legs, fps);
  assert.ok(r.slip < 0.012, `rutscht ${r.slip}`);
  // An scharfen Ecken darf er kurz federn
  assert.ok(r.float < 0.065, `schwebt ${r.float}`);
  assert.ok(r.sink < 0.012, `steckt im Boden ${r.sink}`);
});

test("FA-E-31: Kehrtwende im Lauf: Die Figur wendet erst, holt dann auf, und kein Fuß wird weit gezogen", () => {
  const r = walk([{ stand: 0.3 }, { to: [0, 2] }, { stand: 0.6 }, { to: [0, 0] }, { stand: 1.2 }]);
  assert.ok(r.slip < 0.03, `rutscht ${r.slip}`);
  assert.ok(Math.hypot(r.end.position.x, r.end.position.z) < 0.005, "steht am Ziel");
});

test("FA-E-31: Drehung und Tempo ändern sich nie als Sprung, der Weg läuft in 0,5 s aus und überschießt nicht", () => {
  const { track, fps } = walk([{ stand: 0.2 }, { to: [0, 2] }, { to: [2, 2] }, { stand: 0.5, yaw: 0 }]);
  track.slice(1).forEach((p, i) => {
    const q = track[i]!;
    assert.ok(Math.abs(wrapAngle(p.yaw - q.yaw)) * fps < 7.6, `dreht ${Math.abs(wrapAngle(p.yaw - q.yaw)) * fps} rad/s`);
    assert.ok(Math.abs(p.speed - q.speed) < 0.35, `Tempo ${q.speed} → ${p.speed}`);
    assert.ok(p.x < 2.001 && p.speed < SPEED * 1.31);
  });
  assert.ok(Math.abs(track.at(-1)!.x - 2) < 0.005 && Math.abs(track.at(-1)!.z - 2) < 0.005);
});

test("FA-E-31: Weit entfernte Orte sind Sprünge: Die Figur steht sofort dort", () => {
  const follow = createFollow();
  assert.equal(follow.goTo(new Vector3(9, 0, 4), 1), true);
  assert.deepEqual([follow.position.x, follow.position.z, follow.yaw, follow.speed], [9, 4, 1, 0]);
  assert.equal(follow.goTo(new Vector3(9.03, 0, 4), 1), false);
});

test("FA-E-31: Schritte wechseln sich ab, auch beim Anhalten setzt jeder Fuß höchstens einmal nach", () => {
  const { steps } = walk([{ stand: 0.5 }, { to: [0, 4] }, { stand: 1 }]);
  assert.ok(steps.length >= 6 && steps.length <= 10, steps.join(""));
  assert.ok(!/lll|rrr/.test(steps.join("")), steps.join(""));
});

test("FA-E-31: Dieselbe GLB für zwei Figuren: eigene Skelette, gemeinsames Netz", () => {
  const { root, clips } = body(), asset = { root, clips, node: indexNodes(root) } as never, [a, b] = [createFigure("neu", { asset, spec: spec() }), createFigure("neu", { asset, spec: spec() })];
  const mesh = (m: typeof a) => { let found: SkinnedMesh | undefined; m!.root.traverse((o) => { if ((o as SkinnedMesh).isSkinnedMesh) found = o as SkinnedMesh; }); return found!; };
  assert.notEqual(mesh(a).skeleton, mesh(b).skeleton);
  assert.notEqual(mesh(a).skeleton.bones[0], mesh(b).skeleton.bones[0]);
  assert.equal(mesh(a).geometry, mesh(b).geometry);
  a!.root.position.set(3, 0, 0); a!.settle(); a!.update(1 / 60, { speed: 0, turnLeft: 0 });
  assert.ok(mesh(b).skeleton.bones[0]!.getWorldPosition(new Vector3()).x < 0.1);
});

test("FA-E-31: Ohne GLB oder ohne Angaben bleibt der Graukasten, unbekannte Namen brauchen beides", () => {
  assert.equal(createFigure("lio").reach, undefined);
  assert.equal(createFigure("lio", { spec: spec() }).reach, undefined);
  assert.throws(() => createFigure("neu"), /figure.unknown/);
});
