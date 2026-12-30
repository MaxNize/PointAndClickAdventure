import assert from "node:assert/strict";
import { test } from "node:test";
import { BoxGeometry, CylinderGeometry, DirectionalLight, Mesh, PointLight, SphereGeometry, type Light, type NodeMaterial } from "three/webgpu";
import { bendOf } from "./bend.ts";
import { createLibrary } from "./library.ts";
import { RoomMaterial, VelvetMaterial } from "./roomMaterial.ts";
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
  for (const name of ["glas", "glas-alt", "glas-rauch", "wasser"] as const) {
    const m = library.get(name);
    assert.ok(m.outputNode && m.mrtNode?.has("normal") && m.mrtNode.has("velocity"), name);
    assert.ok(m.transparent && !m.depthWrite, name);
  }
  assert.equal(library.get("messing").outputNode, null);
});

test("FA-E-34: Glas: Der Rand folgt Abstand und Blickwinkel statt der Krümmung zum Nachbarpunkt, Wasser bleibt, wie es ist", () => {
  const library = createLibrary();
  for (const name of ["glas", "glas-alt", "glas-rauch"] as const) {
    const m = library.get(name) as RoomMaterial;
    assert.ok(m.ownRough && m.normalNode, name);
    assert.equal(new RoomMaterial().copy(m).ownRough, m.ownRough, "auch die Fassung zum Ausblenden");
  }
  for (const name of ["wasser", "messing"] as const) assert.equal((library.get(name) as RoomMaterial).ownRough, null, name);
});

test("FA-E-40: Altes Glas spiegelt weiches Licht ohne Schatten nicht, Sonne und Laterne schon", () => {
  const library = createLibrary(), sun = Object.assign(new DirectionalLight(), { castShadow: true }), fill = new DirectionalLight(), lantern = new PointLight(), old = library.get("glas-alt") as RoomMaterial;
  /** Welche Lampen beim Lichtmodell der Fläche ankommen */
  const reached = (m: RoomMaterial) => {
    const seen: Light[] = [], stop = Object.assign(new RoomMaterial(), { ignores: m.ignores });
    stop.limitLamps = (model) => { const { direct } = model as unknown as { direct(input: unknown, b: unknown): void }; for (const light of [sun, fill, lantern]) { try { direct({ get lightNode() { return { light }; }, get lightDirection() { seen.push(light); throw new Error("gerechnet"); } }, {}); } catch { /* bis hier genügt */ } } };
    stop.setupLightingModel();
    return seen;
  };
  assert.deepEqual(reached(old), [sun, lantern]);
  assert.deepEqual(reached(library.get("glas") as RoomMaterial), [sun, fill, lantern]);
  assert.equal(new RoomMaterial().copy(old).ignores, old.ignores, "auch die Fassung zum Ausblenden");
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

test("FA-E-32: Glut leuchtet selbst: Eine Lampe oder die Sonne macht sie nicht weiß, Eis und Wasser behalten ihre Antwort", () => {
  const library = createLibrary(), answers = (name: "leuchten-glut" | "leuchten-eis" | "leuchten-wasser") => (library.get(name) as { lampAnswer?: unknown }).lampAnswer !== undefined;
  assert.deepEqual([answers("leuchten-glut"), answers("leuchten-eis"), answers("leuchten-wasser")], [true, false, false]);
  library.dispose();
});
