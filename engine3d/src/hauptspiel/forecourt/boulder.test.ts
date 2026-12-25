// Gebrochene Feldsteine: geschlossen, nach außen gewandt, mit Kanten, und auf jedem Rechner gleich.
import assert from "node:assert/strict";
import test from "node:test";
import { Vector3 } from "three/webgpu";
import { boulder } from "./boulder.ts";
import { dice } from "./soil/fields.ts";

const corners = (g: ReturnType<typeof boulder>, name: "position" | "normal") => Array.from({ length: g.attributes.position!.count }, (_, i) => new Vector3().fromBufferAttribute(g.attributes[name]!, i));

test("FA-E-40: Ein Feldstein ist ringsum geschlossen und blickt überall nach außen", () => {
  for (let seed = 1; seed <= 40; seed++) {
    const g = boulder([9, 12, 14][seed % 3]!, 0.09, dice(seed)), p = corners(g, "position"), n = corners(g, "normal"), sum = new Vector3();
    let volume = 0;
    for (let i = 0; i < p.length; i += 3) {
      const [a, b, c] = [p[i]!, p[i + 1]!, p[i + 2]!], face = b.clone().sub(a).cross(c.clone().sub(a));
      sum.add(face); volume += face.dot(a) / 6;
      assert.ok(face.dot(n[i]!.clone().add(n[i + 1]!).add(n[i + 2]!)) >= 0, `Stein ${seed}: Dreieck ${i / 3} blickt nach innen`);
    }
    // Bei einem geschlossenen Körper heben sich alle Flächen auf.
    assert.ok(sum.length() < 1e-4, `Stein ${seed}: offen, Rest ${sum.length()}`);
    assert.ok(volume > 1.4 && volume < 4.8, `Stein ${seed}: Rauminhalt ${volume.toFixed(2)}`);
    assert.ok(Math.max(...p.map((v) => v.length())) < 1.45, `Stein ${seed}: Spitze`);
  }
});

test("FA-E-40: Ein Feldstein hat ebene Seiten mit eigener Normale, keine Kugel", () => {
  const normals = corners(boulder(14, 0.09, dice(5)), "normal"), sides = new Set(normals.map((v) => v.toArray().map((x) => x.toFixed(3)).join()));
  assert.ok(sides.size >= 10 && sides.size <= 14, `${sides.size} Seiten`);
});
