import assert from "node:assert/strict";
import { test } from "node:test";
import { Color, Group, Vector3 } from "three/webgpu";
import type { FigureNight } from "../materials/night.ts";
import { carried, eyeLight } from "./figureLight.ts";

const FRAME = 1 / 60;
function face(known = 2, fresh = true) {
  const root = new Group(), eyes = ["eye_l", "eye_r"].map((name) => { const o = new Group(); o.name = name; root.add(o); return o; });
  const night: FigureNight = { known, soul: new Color(1, 0.5, 0.25), eyes: [new Vector3(), new Vector3()], height: 1.6 }, step = eyeLight(root, night, fresh, night.soul.clone());
  step(0, 1);
  /** Lider so lange so weit offen. Gibt die Stärke des Scheins je Bild zurück. */
  const hold = (open: number, seconds: number, own = 1) => Array.from({ length: Math.round(seconds / FRAME) }, () => { for (const e of eyes) e.scale.setScalar(open); step(FRAME, own); return night.soul.r; });
  return { night, hold };
}

test("FA-E-35: Bei geschlossenen Augen liegt kein Schein mehr im Gesicht, danach kommt er ganz zurück, in derselben Farbe", () => {
  const { night, hold } = face();
  assert.ok(hold(0, 0.4).at(-1)! < 0.05);
  hold(1, 1);
  assert.ok(night.soul.r > 0.99 && Math.abs(night.soul.g / night.soul.r - 0.5) < 1e-6 && Math.abs(night.soul.b / night.soul.r - 0.25) < 1e-6);
});

test("FA-E-35: Ein Lidschlag dämpft den Schein weich, ohne Sprung und ohne ihn zu löschen", () => {
  const { hold } = face(), light = [1, ...hold(0.5, 0.04), ...hold(0, 0.12), ...hold(0.5, 0.04), ...hold(1, 0.4)], steps = light.slice(1).map((v, i) => Math.abs(v - light[i]!));
  assert.ok(Math.max(...steps) < 0.15, `größter Schritt je Bild ${Math.max(...steps)}`);
  assert.ok(Math.min(...light) > 0.2 && light.at(-1)! > 0.95);
});

test("FA-E-35: Augenpunkte der Fremden haben keine Lider, und die Welle des Wandels leuchtet auch bei geschlossenen Augen", () => {
  assert.equal(face(0).hold(0, 0.4, 0).at(-1), 1);
  assert.equal(face(1.5).hold(0, 0.4).at(-1), 1);
});

test("FA-E-35: Figuren im alten Stoff behalten ihren Schein", () => { assert.equal(face(2, false).hold(0, 0.4).at(-1), 1); });

test("FA-E-91: Ist der Kolben weg, liegt auch sein Schein nicht mehr auf Hand und Rock, und mit ihm kommt er wieder", () => {
  const root = new Group(), prop = new Group(), liquid = new Group(), night: FigureNight = { known: 2, soul: new Color(), eyes: [new Vector3(), new Vector3()], height: 1.6 };
  liquid.name = "liquid"; prop.add(liquid); root.add(prop); root.scale.setScalar(0.5);
  const step = carried(root, night, true), at = (size: number) => { prop.scale.setScalar(size); step(); return night.carry!.color.g; }, full = at(1);
  assert.ok(full > 0.5);
  assert.ok(at(1e-4) < 1e-3, "Schein ohne Kolben");
  assert.equal(at(1), full);
});
