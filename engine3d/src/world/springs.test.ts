// Schwungketten allein, ohne Figur: Biegegrenze für langes Haar und der ruhige Anfang nach einem Sprung.
import assert from "node:assert/strict";
import { test } from "node:test";
import { Object3D, Vector3 } from "three";
import { createSprings, type ChainOptions } from "./springs.ts";

const HAIR: ChainOptions = { stiff: [60, 30], damping: 6, air: 1, weight: 0.9, margin: 0 }, LINKS = 5, LONG = 0.07, DT = 1 / 60;
/** Fünf Glieder hängen an einem Kopf in 1,5 m Höhe, daneben steht eine Kapsel */
function strand(options: ChainOptions, capsule?: { x: number; radius: number }) {
  const head = new Object3D(), bones = Array.from({ length: LINKS }, () => new Object3D()), tip = new Vector3(0, -LONG, 0), ends = [new Object3D(), new Object3D()] as const;
  head.position.y = 1.5; head.add(bones[0]); bones.slice(1).forEach((b, k) => { b.position.y = -LONG; bones[k].add(b); });
  ends.forEach((e, i) => { e.position.set(capsule?.x ?? 9, 1 + i, 0); e.updateMatrixWorld(true); });
  const springs = createSprings([{ name: "hair", bones, tip, options, index: 0 }], capsule ? [{ from: ends[0], to: ends[1], radius: capsule.radius }] : []);
  const points = () => { head.updateMatrixWorld(true); return [...bones.map((b) => b.getWorldPosition(new Vector3())), bones[LINKS - 1].localToWorld(tip.clone())]; };
  /** Größter Winkel zwischen benachbarten Gliedern in Grad, das erste gegen den Kopf */
  const bend = () => { const p = points(), ways = [new Vector3(0, -1, 0).applyQuaternion(head.quaternion), ...p.slice(1).map((q, k) => q.clone().sub(p[k]))]; return (Math.max(...ways.slice(1).map((w, k) => w.angleTo(ways[k]))) * 180) / Math.PI; };
  return { head, points, bend, step: () => { head.updateMatrixWorld(true); springs.update(DT); } };
}
/** Der Kopf nickt in einer halben Sekunde um 80 Grad nach vorn und kommt ebenso zurück */
function nod(options: ChainOptions): number {
  const s = strand(options); let most = 0;
  for (let f = 0; f < 120; f++) { const t = f * DT, go = (a: number) => Math.min(1, Math.max(0, (t - a) / 0.5)); s.head.rotation.x = ((80 * Math.PI) / 180) * (go(0.1) - go(1.2)); s.step(); most = Math.max(most, s.bend()); }
  return most;
}

test("FA-E-35: Mit Biegegrenze fällt eine lange Kette im Bogen, ohne sie klappt sie um", () => {
  assert.ok(nod(HAIR) > 45, `ohne Grenze ${nod(HAIR).toFixed(0)}°`);
  assert.ok(nod({ ...HAIR, bend: 24 }) < 34, `mit Grenze ${nod({ ...HAIR, bend: 24 }).toFixed(0)}°`);
});

test("FA-E-35: Mit Biegegrenze hängt die Spitze am geneigten Kopf trotzdem nach unten", () => {
  const s = strand({ ...HAIR, bend: 24 });
  s.head.rotation.x = (80 * Math.PI) / 180;
  for (let f = 0; f < 180; f++) s.step();
  const p = s.points(), last = p[LINKS].clone().sub(p[LINKS - 1]).normalize();
  assert.ok(last.y < -0.8, `Spitze zeigt nach ${last.toArray().map((v) => v.toFixed(2)).join(" ")}`);
});

test("FA-E-35: Liegt die Ruheform in einem Körper, liegt die Kette nach einem Sprung sofort daneben und fliegt nicht weg", () => {
  const s = strand({ ...HAIR, bend: 24 }, { x: 0.02, radius: 0.05 });
  s.step();
  const start = s.points();
  for (let f = 0; f < 60; f++) { s.step(); s.points().forEach((p, i) => assert.ok(p.distanceTo(start[i]) < 0.015, `Punkt ${i} bewegt sich ${(p.distanceTo(start[i]) * 100).toFixed(1)} cm`)); }
});

test("FA-E-51: Auf einer Stufe liegt der Stoff auf der Stufe, nicht auf dem Boden des Raums", () => {
  const lowest = (step: number) => {
    const root = new Object3D(), bones = Array.from({ length: 4 }, () => new Object3D());
    root.position.y = step; bones[0]!.position.y = 0.3; root.add(bones[0]!); bones.slice(1).forEach((b, k) => { b.position.y = -0.2; bones[k]!.add(b); });
    root.updateMatrixWorld(true);
    const springs = createSprings([{ name: "schoss", bones, tip: new Vector3(0, -0.2, 0), options: HAIR, index: 0 }], [], root);
    for (let f = 0; f < 120; f++) { root.updateMatrixWorld(true); springs.update(DT); }
    root.updateMatrixWorld(true);
    return Math.min(...bones.map((b) => b.getWorldPosition(new Vector3()).y)) - step;
  };
  const [flat, row3] = [lowest(0), lowest(0.4)];
  assert.ok(Math.abs(row3 - flat) < 1e-6, `auf der Stufe hängt er bis ${row3.toFixed(3)} m, am Boden bis ${flat.toFixed(3)} m`);
});
