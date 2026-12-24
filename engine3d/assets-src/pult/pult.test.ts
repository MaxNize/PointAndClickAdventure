// Pult: world3d und Bauteile rechnen mit denselben Zahlen, jeder Zustand ist schaltbar und am Bild zu unterscheiden.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { LEVER, LEVER_DOWN, LEVER_UP, leverPivot, SECTOR, STATIONS } from "./layout.ts";

type Drive = { do: string; motion?: string; node?: string; on?: number; off?: number };
const json = (path: string) => JSON.parse(readFileSync(new URL(`../../${path}`, import.meta.url), "utf8"));
const fragment = json("world3d/maschinenraum/pult.json") as { motions: Record<string, { node: string; a: { rx: number }; b: { rx: number }; damping: number }>; parts: Record<string, { drives: Drive[]; pair?: string }> };
const RAD = Math.PI / 180;
/** Mitte des Knaufs [y, z] bei `rx` Grad Ausschlag aus der Ruhelage. */
const knob = (rx: number): [number, number] => { const [, y, z] = leverPivot(0), a = (LEVER_DOWN - rx) * RAD; return [y + Math.sin(a) * LEVER.length, z + Math.cos(a) * LEVER.length]; };

test("FA-E-32: Pult: Hebel stehen in beiden Lagen genau in ihrer Raste", () => {
  for (const { lever } of STATIONS) {
    const m = fragment.motions[`hebel-${lever}`];
    assert.equal(m.node, `pivot:hebel-${lever}`);
    assert.equal(m.a.rx, 0);
    assert.ok(Math.abs(LEVER_DOWN - m.b.rx - LEVER_UP) < 0.01, "obere Raste");
    // Federt er über, bleibt der Raststein in der Lücke der Bahn
    const overshoot = Math.exp((-Math.PI * m.damping) / Math.sqrt(1 - m.damping ** 2)) * Math.abs(m.b.rx);
    assert.ok(overshoot < SECTOR.notch, `schwingt ${overshoot.toFixed(1)} Grad über`);
  }
});

test("FA-E-32: Pult: Oben und unten liegen am Schirm über 35 cm auseinander, beide im Klickkörper des Grundrisses", () => {
  const down = knob(0), up = knob(-2 * LEVER.swing);
  assert.ok(up[0] - down[0] > 0.35, `nur ${(up[0] - down[0]).toFixed(2)} m`);
  for (const [y, z] of [down, up]) assert.ok(y > 0.55 && y < 1.3 && z > 0.05 && z < 0.425, `Knauf bei ${y.toFixed(2)}, ${z.toFixed(2)}`);
});

test("FA-E-32: Pult: Jede Lampe schaltet Schein, Zeichen und Wendel, aus ist ganz dunkel", () => {
  for (const { lamp } of STATIONS) {
    const glow = fragment.parts[`lampe-${lamp}`].drives.filter((d) => d.do === "glow");
    assert.deepEqual(glow.map((d) => d.node), ["schein", "zeichen", "wendel"].map((n) => `part:lampe-${lamp}-${n}`));
    for (const d of glow) assert.ok(d.off === 0 && d.on! >= 0.4);
  }
});
