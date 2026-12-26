import assert from "node:assert/strict";
import { test } from "node:test";
import { Box3, Vector3 } from "three";
import { assemble } from "../kit/import/assemble.ts";
import { HOLLOW } from "../../src/materials/bend.ts";
import { FLASK_BEND, splitGlass } from "./glass.ts";
import { slim } from "./model.ts";
import { NETS } from "./parts.ts";
import { readSource } from "./source.ts";

const source = await readSource(), net = NETS.find((n) => n.name === "glas")!, whole = { net, slims: await slim(source, net) };
const triangles = (nets: readonly (typeof whole)[]) => nets.reduce((sum, n) => sum + n.slims.reduce((s, x) => s + x.index.length / 3, 0), 0);

test("FA-E-35: Vitas Kolben: Seine ganze Außenwand zeigt von der Mitte seines Netzes weg, sonst bricht das Glas nur auf einer Seite", () => {
  const nets = splitGlass(whole, source.bones), center = new Vector3().setFromMatrixPosition(source.inverses[source.bones.findIndex((b) => b.name === "liquid")]!.clone().invert());
  assert.deepEqual(nets.map((n) => n.net.name), ["glas", "glas-guertel"]);
  assert.equal(triangles(nets), triangles([whole]), "kein Dreieck geht verloren");
  const g = assemble(net, nets[0]!.slims, ({ keep }) => new Float32Array(keep.length).fill(1)), { position, normal } = g.attributes, middle = new Box3().setFromBufferAttribute(position as never).getCenter(new Vector3());
  const p = new Vector3(), n = new Vector3();
  let outer = 0, wrong = 0;
  for (let i = 0; i < position!.count; i++) {
    p.fromBufferAttribute(position!, i); n.fromBufferAttribute(normal!, i);
    const out = p.clone().sub(center);
    // Bauch: Kugel um das Gelenk des Tranks, Normale nach außen. `outside` in src/materials/glass.ts rechnet dasselbe.
    if (out.length() > 0.038 || n.dot(out.normalize()) < 0.9) continue;
    outer++;
    if (n.dot(p.sub(middle)) < 0) wrong++;
  }
  assert.ok(outer > 200, `${outer} Punkte`);
  assert.equal(wrong, 0, `${wrong} von ${outer} Punkten`);
});

test("FA-E-32: Vitas Kolben bricht am Rand so stark wie jedes andere hohle Glas seiner Größe", () => {
  assert.equal(FLASK_BEND, HOLLOW * 0.0363);
});
