import assert from "node:assert/strict";
import { test } from "node:test";
import { BoxGeometry, CylinderGeometry, Mesh, SphereGeometry, type NodeMaterial } from "three/webgpu";
import { bendOf } from "./bend.ts";
import { createLibrary } from "./library.ts";
import { VelvetMaterial } from "./roomMaterial.ts";
import { setSheen } from "./switches.ts";

test("FA-E-32: Glas: Scheiben brechen nicht, hohle Gläser nach ihrem Halbmesser, eine Linse vergrößert", () => {
  const bend = (mesh: Mesh) => bendOf(mesh).toArray();
  assert.deepEqual(bend(new Mesh(new BoxGeometry(1, 0.5, 0.008))), [0, 0]);
  const [ball, hollow] = bend(new Mesh(new SphereGeometry(0.1, 24, 16)));
  assert.ok(Math.abs(ball! - 0.03) < 1e-3 && hollow === 0, `${ball}`);
  const [magnify, lens] = bend(new Mesh(new SphereGeometry(0.05, 24, 16).scale(1, 1, 0.1)));
  assert.ok(magnify === 0 && lens === 0.4, `${magnify} ${lens}`);
  // Zusammengefasste Netze sind breiter als ein Glas, die Verschiebung bleibt begrenzt
  assert.equal(bend(new Mesh(new CylinderGeometry(3, 3, 6)))[0], 0.08);
  // Vergrößert gebaut zählt die Größe im Raum
  const scaled = new Mesh(new SphereGeometry(10, 24, 16)); scaled.scale.setScalar(0.01); scaled.updateMatrixWorld();
  assert.ok(Math.abs(bend(scaled)[0]! - 0.03) < 1e-3);
  const own = new Mesh(new BoxGeometry()); own.userData.refract = 0.02;
  assert.equal(bend(own)[0], 0.02);
  assert.deepEqual(bendOf(null).toArray(), [0, 0]);
});

test("FA-E-32: Glas: glas, glas-rauch und wasser lassen Normale und Bewegung dahinter stehen und werden nie undurchsichtig sortiert", () => {
  const library = createLibrary();
  for (const name of ["glas", "glas-rauch", "wasser"] as const) {
    const m = library.get(name);
    assert.ok(m.outputNode && m.mrtNode?.has("normal") && m.mrtNode.has("velocity"), name);
    assert.ok(m.transparent && !m.depthWrite, name);
  }
  assert.equal(library.get("messing").outputNode, null);
});

test("FA-E-32: Samt: Der Schalter tauscht das Programm am selben Material, aus bleibt kein Schimmer übrig", () => {
  const library = createLibrary(), velvet = library.get("samt") as NodeMaterial & VelvetMaterial, turned = library.changing("samt") as typeof velvet;
  try {
    assert.ok(velvet instanceof VelvetMaterial && velvet.useSheen && turned.useSheen);
    assert.equal(velvet.emissiveNode, null, "leuchtet nicht von selbst");
    const { version } = velvet;
    setSheen(false);
    assert.equal(library.get("samt"), velvet);
    assert.ok(!velvet.useSheen && !turned.useSheen && velvet.version > version);
  } finally { setSheen(true); }
  assert.ok(velvet.useSheen);
  library.dispose();
});
