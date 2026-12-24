// Der Vorhang hängt mitten im Portal. Sein Stoff bleibt im ganzen Clip in dem Raum, den vorhang.test.ts prüft.
// Hier steht die Gegenprobe: Nichts vom Portal ragt dort hinein, und Rollenbock, Girlande und Schiene haben ihren Platz.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { BufferGeometry } from "three";
import { createKit } from "../kit/index.ts";
import { frame, OPEN, TOP, valance } from "./rahmen.ts";
import { apron } from "./ruestwand.ts";

const { kit } = createKit("portal"), border = frame(kit), swags = valance(kit), all = { ...border, stoff: swags.cloth, fransen: swags.gold, latte: swags.wood, ruestwand: apron(kit).wood };
const each = (list: readonly BufferGeometry[], f: (x: number, y: number, z: number) => void) => { for (const g of list) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) f(p.getX(i), p.getY(i), p.getZ(i)); } };

test("FA-E-32: Portal: kein Teil ragt in den Weg des Vorhangs", () => {
  for (const [name, list] of Object.entries(all)) each(list, (x, y, z) => {
    if (Math.abs(x - 4.8) > 2.094 || y < 0.96 || y > 3.97) return;
    assert.ok(y > 3.5 ? z < 1.56 || z > 1.68 : z < 1.483 || z > 1.79, `${name} bei ${x.toFixed(3)} / ${y.toFixed(3)} / ${z.toFixed(3)}`);
  });
});

test("FA-E-32: Schabracke: bleibt hinter den Wimpeln (z 1,80) und verdeckt die Schiene (Unterkante 3,938)", () => {
  each([...swags.cloth, ...swags.gold, ...swags.wood], (_, y, z) => assert.ok(z < 1.8 && y > 3.5, `y ${y.toFixed(3)}, z ${z.toFixed(3)}`));
  for (const g of swags.cloth) {
    let left = 9, low = 9;
    each([g], (x) => { left = Math.min(left, x); });
    each([g], (x, y) => { if (x < left + 0.01) low = Math.min(low, y); });
    // Tiefste Kamera: 2,0 m hoch, 5,8 m vor dem Portal. Bis zur Schiene 7 cm dahinter steigt der Blick 2,5 cm
    assert.ok(low + 0.025 < 3.938, `am Stoß endet der Stoff bei ${low.toFixed(3)}`);
  }
});

test("FA-E-32: Balken: oben eben für den Rollenbock, vorn bei den Rosetten nicht vor z 1,80", () => {
  each(border.wood, (x, y, z) => {
    assert.ok(y <= TOP + 1e-6, `y ${y}`);
    for (const end of [OPEN.left, OPEN.right]) if (Math.hypot(x - end, y - 4.15) < 0.08) assert.ok(z <= 1.8005, `z ${z}`);
  });
});
