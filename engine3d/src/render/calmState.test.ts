import assert from "node:assert/strict";
import { test } from "node:test";
import { Color, Matrix4, Texture, Vector4 } from "three/webgpu";
import { CalmState, Noted } from "./calmState.ts";

const see = (n: Noted, ...values: unknown[]) => { n.start(); for (const v of values) n.value(v); return n.end(); };

test("FA-E-33: Vergleicht die Engine Werte eines Netzes, zählt bei Vektor, Farbe und Matrix der Inhalt, bei Texturen Verweis und Fassung", () => {
  const n = new Noted(), v = new Vector4(1, 2, 3, 4), c = new Color(0.1, 0.2, 0.3), m = new Matrix4(), t = new Texture();
  assert.equal(see(n, v, c, m, t, 1), true, "der erste Vergleich gilt als Änderung");
  assert.equal(see(n, v.clone(), c.clone(), m.clone(), t, 1), false);
  v.w = 5; assert.equal(see(n, v, c, m, t, 1), true, "im selben Objekt geändert");
  c.b = 0; assert.equal(see(n, v, c, m, t, 1), true);
  m.elements[12] = 1; assert.equal(see(n, v, c, m, t, 1), true);
  t.needsUpdate = true; assert.equal(see(n, v, c, m, t, 1), true);
  assert.equal(see(n, v, c, m, t.clone(), 1), true);
  assert.equal(see(n, v, c, m), true, "ein Wert fehlt");
  assert.equal(see(n, v, c, m), false);
});

test("FA-E-33: Ein Netz ruht erst nach einem zweiten gleichen Bild, nach jeder Bewegung von vorn", () => {
  const s = new CalmState();
  assert.equal(s.rest(true, 1), false);
  assert.equal(s.rest(false, 1), false, "zweiter Durchgang im selben Bild: Die vorige Lage steht noch im Bewegungsvektor");
  assert.equal(s.rest(false, 2), false);
  assert.equal(s.rest(false, 3), true);
  assert.equal(s.rest(true, 4), false);
  assert.equal(s.rest(false, 5), false);
  assert.equal(s.rest(false, 6), true);
  s.noted.start().put(1); s.noted.end(); s.forget(); s.noted.start().put(1);
  assert.equal(s.noted.end(), true, "nach dem Vergessen gilt alles als neu");
  assert.equal(s.rest(false, 7), false);
});
