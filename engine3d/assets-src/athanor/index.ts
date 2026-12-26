// Der Athanor, der „faule Heinz“ der Alchemisten: links der Kohlenturm, der das Feuer von selbst nachlegt, rechts der runde Ofen mit
// Klappe, darüber ein Sandbad unter der Kupferhaube und ein gläserner Helm. Ziel der Türfahrt, also trägt die Glut das Bild.
// Ursprung: Mitte der Standfläche, vorn ist +Z. Der Raum dreht ihn mit dem Rücken an die linke Wand.
import type { BufferGeometry, Object3D } from "three";
import { defineAsset } from "../kit/index.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

const R = 0.35, AT = { x: 0.16, z: 0.02 }, FIRE = { y: 0.62, w: 0.17, h: 0.2 }, TOWER = { x: -0.36, z: -0.12, half: 0.17, top: 2.02 };
const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };
const glow = <T extends Object3D>(o: T, value: number): T => { o.userData.glow = value; return o; };
/** Ruß über der Klappe und an den Fugen des Turms, Asche unten */
const soot = (kit: Kit, g: BufferGeometry): BufferGeometry => {
  kit.paint(g, { tone: -1, dirt: 0.2, where: ([x, y, z]) => (z > 0 ? Math.max(0, 1 - Math.hypot((x - AT.x) * 1.5, y - FIRE.y - 0.32) / 0.34) : 0) * (0.6 + 0.6 * kit.noise(x * 9, y * 7, 3)) });
  return own(kit.paint(g, { dirt: 0.5, where: ([, y]) => Math.max(0, 1 - y / 0.22) * 0.7 }));
};
const arch = (w: number, h: number, steps = 8): V2[] => [[-w, 0], [w, 0], ...Array.from({ length: steps + 1 }, (_, i): V2 => { const a = (Math.PI * i) / steps; return [Math.cos(a) * w, h + Math.sin(a) * w]; })];

type Lay = (w: number, d: number, at: V3, turn: number) => void;
const COURSE = 0.07;
/** Hier bleibt der runde Ofen offen: oben die Klappe, unten das Aschenloch */
const open = (x: number, y: number, z: number): boolean => z > 0 && ((Math.abs(x) < 0.2 && y > FIRE.y - 0.03 && y < FIRE.y + FIRE.h + 0.16) || (Math.abs(x) < 0.13 && y < 0.42));
function drum(lay: Lay): void {
  for (let r = 0; r < 17; r++) {
    const y = 0.16 + (r + 0.5) * COURSE, q = R - Math.max(0, r - 13) * 0.018, n = 13;
    for (let i = 0; i < n; i++) {
      const a = ((i + (r % 2) / 2) / n) * 2 * Math.PI, x = Math.sin(a) * (q - 0.045), z = Math.cos(a) * (q - 0.045);
      if (!open(x, y, z)) lay((2 * Math.PI * q) / n - 0.009, 0.09, [AT.x + x, y, AT.z + z], (a * 180) / Math.PI);
    }
  }
}
/** Ziegel einer Turmseite, abwechselnd halb und halb oder kurz und lang: Breite und Mitte */
const pair = (r: number): readonly (readonly [number, number])[] => { const h = TOWER.half; return r % 2 ? [[h - 0.009, -h / 2], [h - 0.009, h / 2]] : [[h * 0.56, -h * 0.72], [h * 1.44 - 0.01, h * 0.28]]; };
function tower(lay: Lay): void {
  const { x, z, half, top } = TOWER, d = half - 0.04;
  for (let r = 0, y = 0.16 + COURSE / 2; y < top; r++, y += COURSE) for (let s = 0; s < 4; s++) {
    // Vorn fehlt in jeder sechsten Schicht ein Ziegel: Zugloch
    const a = (s * Math.PI) / 2, bricks = s === 0 && r % 6 === 4 ? pair(r).slice(0, 1) : pair(r);
    for (const [w, u] of bricks) lay(w, 0.08, [x + Math.cos(a) * u + Math.sin(a) * d, y, z - Math.sin(a) * u + Math.cos(a) * d], (a * 180) / Math.PI);
  }
}
/** Ziegel einzeln, keiner liegt ganz gerade */
function bricks(kit: Kit): BufferGeometry[] {
  const random = kit.rng("athanor"), out: BufferGeometry[] = [];
  const lay: Lay = (w, d, at, turn) => { out.push(kit.paint(kit.place(kit.bevelBox(w, COURSE - 0.008, d, { bevel: 0.007, segments: 1, rim: 0 }), { at, rotate: [(random() - 0.5) * 1.2, turn, (random() - 0.5) * 1.2] }), { tone: 0.35 + (random() - 0.5) * 1.1, wear: 0.2 })); };
  drum(lay); tower(lay);
  return out;
}
/** Sockel, Gesims, Gewände der Klappe */
function stone(kit: Kit): BufferGeometry[] {
  const slab = (w: number, h: number, d: number, at: V3, tone: number) => kit.paint(kit.place(kit.bevelBox(w, h, d, { bevel: 0.014, segments: 1, rim: 0 }), { at }), { tone, wear: 0.2 });
  const frame = kit.place(kit.extrude({ outline: arch(FIRE.w + 0.055, FIRE.h, 10), holes: [arch(FIRE.w - 0.005, FIRE.h, 10).map(([x, y]): V2 => [x, y + 0.02]).reverse()] }, { depth: 0.16, bevel: 0.01, segments: 1, rim: 0 }), { at: [AT.x, FIRE.y - 0.06, AT.z + R - 0.12] });
  return [slab(1.08, 0.16, 0.82, [0, 0.08, 0], -0.4), kit.paint(frame, { tone: -0.6 }), slab(0.42, 0.05, 0.42, [TOWER.x, TOWER.top + 0.025, TOWER.z], -0.2),
    kit.paint(kit.place(kit.lathe([[0, 0], [R - 0.02, 0], [R + 0.02, 0.015], [R + 0.02, 0.05], [0, 0.05]], { segments: 30 }), { at: [AT.x, 0.16 + 17 * 0.07, AT.z] }), { tone: -0.3 })];
}
/** Hohlraum mit Rost, hinten dunkel: Die Glut darin sieht man durch die offene Klappe und die Risse der Zuglöcher */
const chamber = (kit: Kit): BufferGeometry[] => [
  own(kit.paint(kit.place(kit.lathe([[0, 0], [0.24, 0], [0.24, 1.0], [0, 1.0]], { segments: 14 }), { at: [AT.x, 0.17, AT.z - 0.03] }), { tone: -1, dirt: 0.1 })),
  own(kit.paint(kit.place(kit.bevelBox(0.17, 1.8, 0.17, { bevel: 0 }), { at: [TOWER.x, 1.07, TOWER.z] }), { tone: -1 })),
];
function coals(kit: Kit): BufferGeometry[] {
  const random = kit.rng("kohlen"), out: BufferGeometry[] = [];
  for (let i = 0; i < 46; i++) {
    const x = (random() - 0.5) * 0.31, z = 0.2 + random() * 0.13, r = 0.018 + random() * 0.022, y = 0.018 + Math.max(0, 0.055 - Math.abs(x) * 0.28) * random();
    out.push(kit.place(kit.deform(kit.bevelBox(r * 2, r * 1.6, r * 1.8, { bevel: r * 0.4, segments: 1, rim: 0 }), (p) => { p.multiplyScalar(0.8 + 0.5 * kit.noise(p.x * 40 + i, p.y * 40, p.z * 40)); }), { at: [AT.x + x, FIRE.y - 0.01 + y, AT.z + z], rotate: [random() * 90, random() * 180, random() * 90] }));
  }
  return out;
}
/** Flammenzungen als flache, gebogene Blätter */
const tongues = (kit: Kit): BufferGeometry[] => [[-0.115, 0.07, 0.24], [-0.085, 0.13, 0.21], [-0.05, 0.1, 0.27], [-0.02, 0.19, 0.23], [0.02, 0.13, 0.26], [0.045, 0.21, 0.21], [0.08, 0.12, 0.25], [0.11, 0.08, 0.22]].map(([x, h, z], i) =>
  kit.place(kit.deform(kit.refine(kit.extrude([[-0.016, 0], [0.016, 0], [0.021, h * 0.3], [0.008, h * 0.7], [0, h], [-0.009, h * 0.66], [-0.021, h * 0.28]], { depth: 0.006, bevel: 0.001, segments: 1, rim: 0 }), 0.03), (p) => { p.x += Math.sin(p.y * 24 + i * 2) * 0.012; }), { at: [AT.x + x, FIRE.y + 0.03, AT.z + z], rotate: [0, (i - 3.5) * 11, 0] }));

/** Eisen: Reifen, Rost, Klappe mit Guckloch, Deckel des Turms, Kette, Schürhaken */
function iron(kit: Kit): BufferGeometry[] {
  const hoop = (y: number) => kit.place(kit.extrude({ outline: kit.circle(R + 0.012, 40), holes: [kit.circle(R - 0.004, 40).reverse()] }, { depth: 0.045, bevel: 0.003, segments: 1, rim: 0 }), { at: [AT.x, y, AT.z], rotate: [-90, 0, 0] });
  const lid = kit.place(kit.lathe([[0, 0], [0.175, 0], [0.18, 0.02], [0.13, 0.09], [0.05, 0.16], [0.02, 0.17], [0.022, 0.2], [0.032, 0.22], [0.02, 0.245], [0, 0.25]], { segments: 26 }), { at: [TOWER.x, TOWER.top + 0.05, TOWER.z] });
  const flue = kit.tube([[TOWER.x + 0.2, 1.78, TOWER.z - 0.05], [0.1, 1.78, -0.2], [0.1, 2.1, -0.24], [0.0, 3.05, -0.24]], 0.075, { radial: 18, bend: 0.12 });
  const bars = Array.from({ length: 7 }, (_, i) => kit.tube([[AT.x - 0.15 + i * 0.05, FIRE.y - 0.03, AT.z + 0.14], [AT.x - 0.15 + i * 0.05, FIRE.y - 0.03, AT.z + 0.35]], 0.009, { radial: 6 }));
  const poker = kit.tube([[0.53, 0.02, 0.37], [0.5, 1.0, 0.3], [0.5, 1.07, 0.29], [0.47, 1.09, 0.29], [0.46, 1.03, 0.3]], 0.008, { radial: 6, bend: 0.02 }), tongs = kit.tube([[0.49, 0.02, 0.34], [0.47, 0.9, 0.31]], 0.007, { radial: 6 });
  return [hoop(0.47), hoop(1.1), hoop(1.27), lid, flue, ...bars, poker, tongs, kit.place(kit.lathe([[0.075, 0], [0.095, 0], [0.095, 0.03], [0.075, 0.03]], { segments: 20 }), { at: [0.075, 2.12, -0.24] })].map((g) => kit.paint(g, { tone: -0.2, dirt: 0.15 }));
}
/** Klappe um ihr linkes Band, geschlossen gebaut */
function flap(kit: Kit): Object3D {
  const w = FIRE.w * 2 - 0.02, plate = kit.extrude(arch(w / 2, FIRE.h, 10), { depth: 0.022, bevel: 0.004, segments: 1, rim: 0 }), cross = [0.05, 0.2].map((y) => kit.place(kit.bevelBox(w + 0.03, 0.032, 0.014, { bevel: 0.004, segments: 1, rim: 0 }), { at: [0.005, y, 0.03] }));
  const ring = kit.tube(kit.circle(0.03, 14).map(([x, y]): V3 => [w / 2 - 0.05 + x, 0.125 + y, 0.045]), 0.006, { radial: 6, closed: true }), nails = kit.rivets([0.05, 0.2].flatMap((y) => [-0.12, -0.04, 0.04, 0.12].map((x): V3 => [x, y, 0.037])), { radius: 0.009, segments: 7 });
  const g = kit.place(kit.merge([plate, ...cross, nails].map((o) => kit.paint(o, { tone: -0.1, wear: 0.15 }))), { at: [w / 2, 0, 0] });
  return kit.pivot("ofenklappe", [AT.x - w / 2, FIRE.y - 0.035, AT.z + R + 0.045], kit.mesh(g, "gusseisen"), kit.mesh(kit.paint(kit.place(ring, { at: [w / 2, 0, 0] }), { wear: 0.7 }), "messing"));
}
/** Kupferhaube über dem Sandbad mit drei Mondsicheln als Zuglöcher, darauf der gläserne Helm, dessen Schnabel in die Vorlage tropft */
function still(kit: Kit): Object3D[] {
  const y = 1.4, dome = kit.lathe([[R - 0.05, 0], [R - 0.02, 0.012], [R - 0.03, 0.05], [R - 0.07, 0.15], [R - 0.17, 0.25], [0.1, 0.29], [0.085, 0.31], [0.085, 0.36], [0.07, 0.36]], { segments: 40 });
  const bulb = kit.lathe([[0, 0.32], [0.055, 0.32], [0.062, 0.42], [0.11, 0.5], [0.13, 0.58], [0.11, 0.67], [0.05, 0.73], [0, 0.74], [0, 0.735], [0.046, 0.725], [0.105, 0.665], [0.125, 0.58], [0.105, 0.503], [0.057, 0.422], [0.05, 0.325], [0, 0.325]], { segments: 28, bevel: 0 });
  const beak = kit.tube([[AT.x + 0.09, y + 0.64, AT.z + 0.02], [AT.x + 0.24, y + 0.6, AT.z + 0.1], [AT.x + 0.36, y + 0.2, AT.z + 0.18]], 0.016, { radial: 10, bend: 0.06, taper: (t: number) => 1 - t * 0.5 });
  const flask = kit.place(kit.lathe([[0, 0], [0.03, 0.002], [0.062, 0.05], [0.055, 0.09], [0.02, 0.13], [0.018, 0.2], [0.024, 0.205], [0.016, 0.2], [0.05, 0.088], [0.057, 0.05], [0.028, 0.006], [0, 0.005]], { segments: 22, bevel: 0 }), { at: [AT.x + 0.365, y - 0.14, AT.z + 0.19] });
  const bracket = [kit.place(kit.lathe([[0, 0], [0.075, 0], [0.075, 0.012], [0, 0.012]], { segments: 20 }), { at: [AT.x + 0.365, y - 0.155, AT.z + 0.19] }), kit.tube([[AT.x + 0.36, y - 0.15, AT.z + 0.18], [AT.x + 0.29, y - 0.28, AT.z + 0.12]], 0.008, { radial: 6 })];
  const patina = kit.paint(dome, { dirt: 0.6, where: ([x, v, z]) => Math.max(0, kit.noise(x * 7, v * 9, z * 7) - 0.42) * 2 });
  return [kit.mesh(kit.place(patina, { at: [AT.x, y, AT.z] }), "kupfer"), kit.mesh(kit.merge([kit.place(bulb, { at: [AT.x, y, AT.z] }), beak, flask]), "glas", { castShadow: false }), kit.mesh(kit.merge(bracket), "messing")];
}

export default defineAsset({
  id: "athanor",
  budget: { triangles: 65000, size: [1.13, 3.12, 0.85], tolerance: 0.12 },
  build(kit) {
    kit.ambient({ distance: 0.25, growth: 0.06, detail: 0.1, ground: true, wall: false });
    return kit.group(
      kit.mesh(kit.merge([...bricks(kit), ...stone(kit)].map((g) => soot(kit, g))), "stein"),
      // Mörtel und Brennraum für sich, sonst malt die Verdeckung die Ziegel davor schwarz
      kit.pivot("brennraum", [0, 0, 0], kit.mesh(kit.merge(chamber(kit)), "stein")),
      kit.mesh(kit.merge(iron(kit)), "gusseisen"),
      kit.pivot("glut", [0, 0, 0], glow(kit.mesh(kit.merge(coals(kit)), "leuchten-glut", { castShadow: false }), 0.9)),
      kit.pivot("flammen", [0, 0, 0], glow(kit.mesh(kit.merge(tongues(kit)), "leuchten-glut", { castShadow: false }), 0.75)),
      flap(kit), ...still(kit),
      kit.hotspot("hotspot-athanor", kit.place(kit.bevelBox(1.12, 2.35, 0.86, { bevel: 0 }), { at: [0, 1.17, 0] })),
      kit.marker("emit", "funken", [AT.x, FIRE.y + 0.08, AT.z + 0.36], [0, 0.4, 1]),
      kit.marker("light", "ofen", [AT.x, FIRE.y + 0.12, AT.z + 0.72]),
    );
  },
});
