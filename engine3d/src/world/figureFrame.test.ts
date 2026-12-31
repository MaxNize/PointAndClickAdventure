// Eine Figur kostet jedes Bild Rechenzeit. Wer daran spart, darf die Haltung nicht ändern: Die Lagen unten stammen aus der einfachen
// Rechnung, die jede Weltlage über alle Eltern neu bestimmte und jeden Netzpunkt einzeln umrechnete.
import assert from "node:assert/strict";
import { test } from "node:test";
import { Object3D, Vector3 } from "three";
import { createCharacterRig } from "./characterRig.ts";
import { collider } from "./springBars.ts";
import { body, spec } from "./testFigure.ts";

const DT = 1 / 50, BONES = ["hand_l", "hand_r", "coat_0_2", "coat_2_2"], DESK = { height: 0.45, clear: 0.5, desk: { height: 0.68, edge: 0.2 } };
const SPEC = spec({ capsules: [{ from: "thigh_l", to: "shin_l", radius: 0.06 }, { from: "thigh_r", to: "shin_r", radius: 0.06, offset: [0, 0, 0.01], only: "coat" }] });
/** Zählt die Weltlagen, die three in `run` rechnet */
function counted(run: () => void): number {
  const own = Object3D.prototype.updateWorldMatrix;
  let count = 0;
  Object3D.prototype.updateWorldMatrix = function (...a) { count++; return own.apply(this, a); };
  try { run(); } finally { Object3D.prototype.updateWorldMatrix = own; }
  return count;
}
/** Geht im Bogen, hält an, setzt sich und sieht zur Seite. Ein Eintrag je 25 Bilder, dazu gezählt im Sitzen: gerechnete Weltlagen je Bild */
function play(make = createCharacterRig) {
  const { root, clips } = body(true), room = new Object3D(), rig = make(root, clips, SPEC, { plant: true }), seen: number[][] = [];
  room.position.set(2, 0.1, 1); room.rotation.y = 0.6; room.add(root);
  rig.play("idle", { fade: 0 });
  const turns: Record<number, () => void> = { 100() { rig.rest(DESK); rig.settle(); }, 150() { rig.lookAt(new Vector3(4, 1, 3)); } };
  let count = 0;
  for (let f = 0; f < 200; f++) {
    const walks = f < 75;
    if (walks) { root.rotation.y += 0.02; root.translateZ(1.1 * DT); }
    rig.setSpeed(walks ? 1.1 : 0); if (f < 100) rig.play(walks ? "walk" : "idle");
    turns[f]?.();
    const cost = counted(() => rig.update(DT));
    if (f >= 100) count += cost;
    if (f % 25 === 24) seen.push(BONES.flatMap((name) => rig.bones.get(name)!.getWorldPosition(new Vector3()).toArray()));
  }
  return { seen, count: count / 100 };
}
/** Je Zeile ein Zeitpunkt, je Gelenk aus BONES x, y und z in Metern */
const BEFORE = [
  [2.70503, 0.807662, 1.660119, 2.37484, 0.698939, 1.095403, 2.460901, 0.410128, 1.476196, 2.281477, 0.421179, 1.212122],
  [2.924186, 0.726402, 1.718114, 3.240236, 0.802219, 1.290269, 3.114642, 0.464066, 1.565775, 2.752288, 0.473574, 1.439756],
  [3.677445, 0.753458, 1.431959, 3.481101, 0.758149, 1.012363, 3.671604, 0.492247, 1.337721, 3.290739, 0.469507, 1.341748],
  [3.588216, 0.747736, 1.472339, 3.387944, 0.747736, 1.129905, 3.60421, 0.497233, 1.292072, 3.316946, 0.497464, 1.33168],
  [3.635998, 1.295898, 1.359101, 3.484312, 1.293498, 1.131825, 3.830618, 1.268923, 1.206968, 3.561122, 0.553, 1.164694],
  [3.635998, 1.295898, 1.359101, 3.484312, 1.293498, 1.131825, 3.830757, 1.268888, 1.20672, 3.561122, 0.553, 1.164694],
  [3.620668, 1.290827, 1.38344, 3.574465, 1.281481, 1.126506, 3.83074, 1.268892, 1.206741, 3.561122, 0.553, 1.164694],
  [3.617143, 1.290043, 1.3872, 3.589799, 1.278751, 1.129993, 3.830735, 1.268894, 1.206747, 3.561122, 0.553, 1.164694],
];

test("FA-E-35: Gehend und sitzend liegen Hände und Stoff genau dort, wo die einfache Rechnung sie hinlegt", () => {
  const { seen } = play();
  assert.equal(seen.length, BEFORE.length);
  seen.forEach((row, i) => row.forEach((v, k) => assert.ok(Math.abs(v - BEFORE[i]![k]!) < 1e-5, `Zeitpunkt ${i}, ${BONES[Math.floor(k / 3)]}, Achse ${k % 3}: ${v.toFixed(6)} statt ${BEFORE[i]![k]}`)));
});

test("FA-E-51: Im Sitzen rechnet eine Figur ihre Weltlagen nicht je Netzpunkt neu", () => {
  const { count } = play();
  assert.ok(count < 720, `${count.toFixed(0)} Weltlagen je Bild, mit der einfachen Rechnung waren es 2814`);
});

test("FA-E-35: Ein Körper schiebt nur die Ketten, für die er gilt, und einer ohne Länge schiebt nichts", () => {
  const at = (x: number, y: number) => { const o = new Object3D(); o.position.set(x, y, 0); o.updateMatrixWorld(true); return o; };
  const pushed = (name: string, to = at(0, 2)) => { const c = collider([{ from: at(0, 1), to, radius: 0.1, only: "rock" }]); c.measure(); c.begin(); c.at(1); const p = new Vector3(0.05, 1.5, 0); c.pusher(name, 0.02)(p); return p.toArray().map((v) => Math.round(v * 1e6) / 1e6); };
  assert.deepEqual(pushed("rock"), [0.12, 1.5, 0]);
  assert.deepEqual(pushed("haar"), [0.05, 1.5, 0]);
  assert.deepEqual(pushed("rock", at(0, 1)), [0.05, 1.5, 0]);
});
