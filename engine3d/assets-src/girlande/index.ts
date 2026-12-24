// Wimpelkette vor dem Portal, 15 Wimpel aus dünner bemalter Pappe wie in der Zeichnung, von Hand geschnitten. Die Rosetten
// an den Enden stehen fest, die Kette pendelt um die Mitte. Ursprung auf Raumnull, 3 cm vor dem Portalbalken.
import type { BufferGeometry, Object3D } from "three";
import { defineAsset, type Kit, type V2, type V3 } from "../kit/index.ts";
import { finish } from "../kit/solid.ts";

const HALF = 2.1, TOP = 4.15, SAG = 0.45, PIVOT = 4, WIDE = 0.155, LONG = 0.205;
/** Kupfer, Ziegelrot, Gold im Wechsel. */
const TONES = [0.22, -0.1, 0.66], BACKWARDS = 11;
/** Höhe der Schnur, eine Parabel wie der Bogen der Zeichnung. */
const line = (x: number) => TOP - SAG * (1 - (x / HALF) ** 2), slope = (x: number) => (Math.atan((2 * SAG * x) / HALF ** 2) * 180) / Math.PI;

/** Ein Wimpel, Oberkante im Ursprung. Er rollt sich quer etwas ein und hebt unten die Spitze, jeder anders. */
function pennant(kit: Kit, i: number, tone: number, random: () => number): BufferGeometry {
  const w = WIDE * (0.95 + 0.1 * random()), h = LONG * (0.93 + 0.14 * random()), tip = (random() - 0.5) * 0.02, roll = 0.5 + 1.6 * random(), lift = (random() - 0.35) * 0.9;
  const shape: V2[] = [[-w / 2, 0], [-w / 2 + 0.004, -0.012], [tip - 0.003, -h], [tip + 0.004, -h + 0.002], [w / 2 - 0.005, -0.01], [w / 2, 0]];
  const flat = kit.refine(kit.extrude(shape, { depth: 0.003, bevel: 0, rim: 0, center: true }), 0.085);
  const bent = kit.deform(flat, (p) => { p.z += -roll * p.x * p.x * 5 * (0.5 - p.y / h) + lift * p.y * p.y; });
  return kit.place(kit.paint(kit.paintWear(bent, { amount: 0.3 }), { tone: tone + (random() - 0.5) * 0.08 }), { rotate: [0, i === BACKWARDS ? 180 : 0, 0] });
}

function chain(kit: Kit): Object3D {
  const random = kit.rng("wimpel"), cards: BufferGeometry[] = [], cord = Array.from({ length: 33 }, (_, i): V3 => { const x = (HALF - 0.022) * ((2 * i) / 32 - 1); return [x, line(x) - PIVOT, 0]; });
  for (let i = 0; i < 15; i++) {
    const x = -1.89 + i * 0.27, tilt = slope(x) + (random() - 0.5) * 5, turn = (random() - 0.5) * 22, tone = TONES[i % 3];
    const place = { at: [x, line(x) - PIVOT - 0.002, 0.001] as V3, rotate: [0, turn, tilt * 0.8] as V3 };
    // Umgeschlagener Rand, in dem die Schnur läuft
    const hem = kit.paint(kit.paintWear(kit.tube([[-WIDE * 0.47, 0, 0], [0, 0.0005, 0], [WIDE * 0.47, 0, 0]], 0.0085, { radial: 6, crease: 70 }), { amount: 0.3 }), { tone: (i === BACKWARDS ? 0.4 : tone) - 0.14 });
    cards.push(kit.place(pennant(kit, i, tone, random), place), kit.place(hem, { ...place, rotate: [0, 0, tilt] }));
  }
  return kit.pivot("girlande", [0, PIVOT, 0], kit.mesh(kit.merge(...cards), "pappe"), kit.mesh(kit.tube(cord, 0.0045, { radial: 5 }), "papier"));
}

/** Rosette aus getriebenem Blech: zwölf gewölbte Blätter. Nur die Schauseite, hinten liegt der Portalbalken. */
function petals(): BufferGeometry {
  const turn = 48, rings: [r: number, z: number, notch: number][] = [[0.012, 0.006, 0], [0.028, 0.01, 0], [0.05, 0.021, 0.3], [0.068, 0.014, 0.7], [0.076, 0.004, 1], [0.074, -0.002, 1]], points: number[] = [], index: number[] = [];
  for (let i = 0; i < turn; i++) for (const [r, z, notch] of rings) { const a = (i / turn) * Math.PI * 2, leaf = Math.sqrt(Math.abs(Math.sin(a * 6))), q = r - 0.011 * notch * (1 - leaf); points.push(Math.cos(a) * q, Math.sin(a) * q, z * (0.35 + 0.65 * (r > 0.03 ? leaf : 1))); }
  const n = rings.length;
  for (let i = 0; i < turn; i++) for (let k = 0; k < n - 1; k++) { const p = i * n + k, q = ((i + 1) % turn) * n + k; index.push(p, p + 1, q + 1, p, q + 1, q); }
  return finish({ points, index }, { crease: 50 });
}

export default defineAsset({
  id: "girlande",
  budget: { triangles: 4000, size: [4.35, 0.73, 0.08], tolerance: 0.05 },
  build(kit) {
    kit.ambient({ distance: 0.05, growth: 0, ground: false, wall: false });
    const leaves = petals(), knob = kit.lathe([[0, 0], [0.03, 0], [0.034, 0.008], [0.03, 0.02], [0.016, 0.03], [0, 0.033]], { segments: 14, bevel: 0 }), ends = [-HALF, HALF];
    return kit.group(
      kit.part("girlande", chain(kit)),
      kit.mesh(kit.merge(...ends.map((x, i) => kit.place(leaves, { at: [x, TOP, -0.028], rotate: [0, 0, i * 9] }))), "messing"),
      kit.mesh(kit.merge(...ends.map((x) => kit.place(knob, { at: [x, TOP, -0.02], up: [0, 0, 1] }))), "gold"),
    );
  },
});
