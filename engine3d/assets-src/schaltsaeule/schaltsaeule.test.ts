// Hauptschalter: Bewegung und Lichtbogen aus world3d gegen die Maße des Assets.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { createSpring } from "../../src/world/flywheel.ts";
import { ARC, KNIFE, REST, THROW, TOUCH } from "./layout.ts";

const RAD = Math.PI / 180;

test("FA-E-32: Hauptschalter: Das Messer endet senkrecht in den Federn, der Lichtbogen springt bei der Berührung", () => {
  const { motions, parts } = JSON.parse(readFileSync(new URL("../../world3d/maschinenraum/pult.json", import.meta.url), "utf8")) as { motions: Record<string, { b: { rx: number }; hz: number; damping: number }>; parts: Record<string, { drives: { clip?: string; mode?: string }[] }> };
  const m = motions["schalter-messer"], spring = createSpring(m.hz, m.damping), path: number[] = [];
  spring.set(1, 0);
  for (let i = 1; i <= 150; i++) path.push(spring.value(i / 100));
  assert.equal(m.b.rx, -THROW);
  assert.equal(REST + THROW, 180);
  assert.ok(Math.max(...path) < 1.001, "schlägt durch die Schieferplatte");
  const touch = (path.findIndex((v) => (1 - v) * THROW < TOUCH) + 1) / 100;
  assert.ok(touch > ARC.from && touch < ARC.to, `Berührung bei ${touch} s, Lichtbogen ${ARC.from} bis ${ARC.to} s`);
  assert.ok(parts["schalter-an"].drives.some((d) => d.clip === "lichtbogen" && d.mode === "once"), "Lichtbogen fehlt");
  assert.ok(KNIFE.grip * Math.sin(REST * RAD) + KNIFE.pivot[2] < 0.22, "Griff ragt weiter als die Säule");
});
