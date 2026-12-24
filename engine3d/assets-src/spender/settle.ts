// Schüttet die Zahnräder einmal in die Kugel und schreibt ihre Ruhelage nach pile.json. Von Hand starten, wenn sich
// GLOBE oder LOOSE ändern: `node --import ./tools/lib/alias.mjs assets-src/spender/settle.ts`. Der Bau liest nur das Ergebnis.
import fs from "node:fs";
import RAPIER from "@dimforge/rapier3d-compat";
import { rng } from "../kit/paint.ts";
import { GLOBE, LOOSE } from "./layout.ts";

await RAPIER.init();
const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 }), random = rng("spender/pile"), fixed = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
world.timestep = 1 / 240;
// Räder von 12 cm: Die Vorgaben von Rapier meinen meterhohe Körper und lassen sie sonst mehrere Millimeter einsinken
world.lengthUnit = 0.05;
world.numSolverIterations = 12;
// Kugel als viele dicke Platten, die sie von außen berühren. Boden waagerecht, in der Mitte die Königswelle.
const planes = 220, limit = GLOBE.inner - 0.003, half = 0.1;
/** Platte mit Oberseite im Abstand `at` von der Mitte, Normale `n` zeigt nach innen. */
const plate = (n: { x: number; y: number; z: number }, at: number, size: number) => {
  const w = 1 + n.y, l = Math.hypot(n.z, w, n.x) || 1, turn = w < 1e-6 ? { x: 1, y: 0, z: 0, w: 0 } : { x: n.z / l, y: 0, z: -n.x / l, w: w / l };
  world.createCollider(RAPIER.ColliderDesc.cuboid(size, half, size).setTranslation(-n.x * (at + half), -n.y * (at + half), -n.z * (at + half)).setRotation(turn).setFriction(0.2), fixed);
};
for (let i = 0; i < planes; i++) {
  const y = 1 - (2 * (i + 0.5)) / planes, r = Math.sqrt(1 - y * y), a = i * 2.399963;
  if (y * limit < GLOBE.floor - 0.03) continue;
  plate({ x: -Math.cos(a) * r, y: -y, z: -Math.sin(a) * r }, limit, 0.045);
}
plate({ x: 0, y: 1, z: 0 }, -GLOBE.floor, 0.4);
world.createCollider(RAPIER.ColliderDesc.cylinder(0.3, GLOBE.rod + 0.001), fixed);

const bodies: { body: InstanceType<typeof RAPIER.RigidBody>; scale: number }[] = [];
for (let i = 0; i < LOOSE.count; i++) {
  const a = i * 2.4, scale = LOOSE.scale[0] + (LOOSE.scale[1] - LOOSE.scale[0]) * random();
  const q = [random() - 0.5, random() - 0.5, random() - 0.5, random() - 0.5], l = Math.hypot(...q);
  const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(Math.cos(a) * 0.085, 0.13, Math.sin(a) * 0.085).setRotation({ x: q[0] / l, y: q[1] / l, z: q[2] / l, w: q[3] / l }).setCcdEnabled(true).setAngularDamping(0.4));
  // Zylinder von Rapier stehen auf Y, das Rad dreht um Z
  world.createCollider(RAPIER.ColliderDesc.cylinder((LOOSE.width * scale) / 2 + 0.0006, LOOSE.outer * scale + 0.0004).setRotation({ x: Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2 }).setFriction(0.32).setRestitution(0.1), body);
  bodies.push({ body, scale });
  for (let k = 0; k < 90; k++) world.step();
}
// Rütteln. Räder am Glas drehen sich dabei mit der Fläche nach außen, sonst sieht man von vorn nur Kanten.
for (let k = 0; k < 10; k++) {
  for (const { body } of bodies) body.applyImpulse({ x: 0, y: body.mass() * (k < 7 ? 0.7 : 0.3), z: 0 }, true);
  for (let i = 0; i < 300; i++) {
    for (const { body } of bodies) {
      const p = body.translation(), r = Math.hypot(p.x, p.y, p.z), { x, y, z, w } = body.rotation();
      body.resetTorques(false);
      if (r < 0.12) continue;
      const axis = [2 * (x * z + w * y), 2 * (y * z - w * x), 1 - 2 * (x * x + y * y)], out = [p.x / r, p.y / r, p.z / r], s = axis[0] * out[0] + axis[1] * out[1] + axis[2] * out[2] < 0 ? -1 : 1, f = body.mass() * 0.9 * s;
      body.addTorque({ x: (axis[1] * out[2] - axis[2] * out[1]) * f, y: (axis[2] * out[0] - axis[0] * out[2]) * f, z: (axis[0] * out[1] - axis[1] * out[0]) * f }, true);
    }
    world.step();
  }
}
for (const { body } of bodies) body.resetTorques(true);
// Zum Schluss fast ohne Schwere: Der Druck lässt nach, und die Räder kommen auseinander
for (const g of [9.81, 3, 0.8]) { world.gravity = { x: 0, y: -g, z: 0 }; for (const { body } of bodies) body.wakeUp(); for (let i = 0; i < 1200; i++) world.step(); }
const round = (v: number) => Math.round(v * 1e4) / 1e4;
const pile = bodies.map(({ body, scale }) => { const p = body.translation(), q = body.rotation(); return [p.x, p.y, p.z, q.x, q.y, q.z, q.w, scale].map(round); }).sort((a, b) => a[1] - b[1]);
fs.writeFileSync(new URL("./pile.json", import.meta.url), `[\n${pile.map((p) => `  ${JSON.stringify(p)}`).join(",\n")}\n]\n`);
console.log(`${pile.length} Räder, höchstes ${pile.at(-1)![1]} m über der Mitte, schnellstes ${Math.max(...bodies.map(({ body }) => Math.hypot(body.linvel().x, body.linvel().y, body.linvel().z))).toFixed(5)} m/s, außen ${Math.max(...pile.map((p) => Math.hypot(p[0], p[1], p[2]))).toFixed(3)} m`);
