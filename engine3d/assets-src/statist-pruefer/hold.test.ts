// Feder und Klemmbrett in allen Bewegungen: Die Spitze ruht auf dem Papier, schreibt beim Benoten wirklich und geht nie durch das Brett.
import assert from "node:assert/strict";
import { test } from "node:test";
import { Matrix4, type Vector3 } from "three";
import { readAdopted } from "../kit/import/delivery.ts";
import { planFigure } from "../kit/import/figure.ts";
import { createStage } from "../kit/import/poseStage.ts";
import { BOARD } from "./board.ts";
import { NIB, withHold } from "./hold.ts";

const { delivery, changes } = readAdopted("statist-pruefer", new URL("./", import.meta.url)), { source } = await planFigure(delivery, changes), clips = withHold(source), stage = createStage({ ...source, clips });
/** Spitze der Feder im Raum des Bretts, 60 Bilder je Sekunde */
function tips(name: string): Vector3[] {
  const { duration } = clips.find((c) => c.name === name)!;
  return Array.from({ length: Math.round(duration * 60) }, (_, i) => { stage.load(name, i / 60); return NIB.clone().applyMatrix4(stage.bone("hand_r").matrixWorld).applyMatrix4(new Matrix4().copy(stage.bone("prop_l").matrixWorld).invert()); });
}
const above = (p: Vector3): number => (p.z - BOARD.paper) * 1000, onBoard = (p: Vector3): boolean => Math.abs(p.x) < BOARD.w && Math.abs(p.y) < BOARD.h;

test("FA-E-35: Die Feder des Prüfers geht in keiner Bewegung durch das Klemmbrett", () => {
  for (const { name } of clips) for (const p of tips(name)) assert.ok(!onBoard(p) || above(p) > 0, `${name}: ${above(p).toFixed(1)} mm`);
});

test("FA-E-35: Beim Benoten schreibt er auf dem Papier und hebt die Feder zwischen den Zeilen", () => {
  const high = tips("benoten").map(above), downs = high.filter((h, i) => i > 0 && i < high.length - 1 && h <= high[i - 1]! && h < high[i + 1]! && h < 1);
  assert.ok(downs.length >= 10, `${downs.length} Abstriche berühren das Papier`);
  assert.ok(Math.max(...high) > 5 && Math.max(...high) < 15, `${Math.max(...high).toFixed(1)} mm zwischen den Zeilen`);
});

test("FA-E-35: Jede Bewegung beginnt und endet mit der Feder auf dem Papier, dann zuckt beim Wechsel nichts", () => {
  for (const { name } of clips) for (const p of [tips(name)[0]!, tips(name).at(-1)!]) assert.ok(Math.abs(above(p) - 0.4) < 0.6, `${name}: ${above(p).toFixed(1)} mm`);
});
