// Glocke für alle, die hinauswollen: Bronze an einem geschmiedeten Arm, ein Hebel und ein Seil mit Griff bis in Brusthöhe. Es hat gefroren,
// an Rand, Hebel und Arm hängen Zapfen. Ursprung: an der Mauer auf Bodenhöhe unter der Glocke.
import type { BufferGeometry } from "three";
import { cast } from "../kit/fittings.ts";
import { defineAsset, type Kit, type V2, type V3 } from "../kit/index.ts";
import { bracket, icicles, type Icicle } from "../tore-laterne/bracket.ts";

const Z = 0.42, LOW = 2.575, ARM = 3.06, ROPE = { x: 0.42, top: 3.0, low: 1.3 } as const, AXLE = 2.985;

/** Außen und innen gewölbt, mit Schlagring, zwei Wülsten und einer Krone */
function bell(kit: Kit): BufferGeometry {
  const outer: V2[] = [[0.158, 0], [0.161, 0.012], [0.154, 0.034], [0.138, 0.062], [0.142, 0.068], [0.136, 0.076], [0.121, 0.115], [0.111, 0.165], [0.106, 0.215], [0.11, 0.222], [0.106, 0.23], [0.101, 0.262], [0.086, 0.293], [0.055, 0.31], [0.034, 0.314]];
  const inner: V2[] = [[0, 0.285], [0.07, 0.272], [0.092, 0.21], [0.108, 0.11], [0.136, 0.034], [0.146, 0]];
  const body = kit.place(kit.lathe([[0, 0.314], ...[...outer].reverse(), ...[...inner].reverse()], { segments: 44, bevel: 0, crease: 38 }), { at: [0, LOW, Z] });
  // Zwölf Blätter in einem Fries zwischen den Wülsten
  const leaves = Array.from({ length: 12 }, (_, i) => kit.place(kit.place(kit.extrude([[0, -0.024], [0.011, -0.004], [0, 0.026], [-0.011, -0.004]], { depth: 0.006, bevel: 0.002, segments: 1, rim: 0 }), { at: [0, LOW + 0.186, 0.104], rotate: [-8, 0, 0] }), { rotate: [0, i * 30, 0] })).map((g) => kit.place(g, { at: [0, 0, Z] }));
  const crown = [0, 90].map((a) => kit.place(kit.tube([[-0.03, 0, 0], [-0.034, 0.03, 0], [0, 0.052, 0], [0.034, 0.03, 0], [0.03, 0, 0]], 0.009, { bend: 0.02, radial: 8 }), { at: [0, LOW + 0.31, Z], rotate: [0, a, 0] }));
  const g = kit.merge(body, ...leaves, ...crown);
  kit.paint(g, { tone: -0.55, dirt: 0.35 });
  kit.paint(g, { dirt: 0.75, where: ([x, y, z]) => Math.max(0, kit.noise(x * 12, y * 5, z * 12, 6) - 0.45) * 2 });
  kit.paint(g, { wear: 0.75, where: ([, y]) => Math.max(0, 1 - Math.abs(y - LOW - 0.02) / 0.03) + 0.7 * Math.max(0, 1 - Math.abs(y - LOW - 0.226) / 0.012) });
  g.userData.painted = true;
  return g;
}

/** Klöppel, Welle in zwei Augen am Arm, Hebel nach rechts mit Gegenknauf */
function iron(kit: Kit): BufferGeometry {
  const clapper = [kit.tube([[0, LOW + 0.28, Z], [0.012, LOW - 0.01, Z]], 0.007, { radial: 7 }), kit.place(kit.lathe([[0, -0.034], [0.016, -0.03], [0.03, -0.008], [0.026, 0.014], [0.009, 0.03], [0, 0.03]], { segments: 14, bevel: 0 }), { at: [0.013, LOW + 0.002, Z] })];
  const eyes = [-0.075, 0.075].map((x) => kit.tube([[x * 0.25, ARM + 0.004, Z], [x, ARM - 0.02, Z], [x, AXLE - 0.012, Z]], 0.0095, { bend: 0.02, radial: 7 }));
  const lever = kit.tube([[-0.14, AXLE + 0.012, Z], [-0.05, AXLE, Z], [0.12, AXLE, Z], [0.3, AXLE + 0.034, Z], [ROPE.x, ROPE.top + 0.005, Z]], 0.0105, { bend: 0.05, radial: 8 });
  const knob = kit.place(kit.lathe([[0, -0.024], [0.02, -0.014], [0.024, 0], [0.02, 0.014], [0, 0.024]], { segments: 12, bevel: 0 }), { at: [-0.15, AXLE + 0.013, Z] });
  const eye = kit.tube(Array.from({ length: 12 }, (_, i): V3 => { const a = (i / 12) * 2 * Math.PI; return [ROPE.x + 0.016 * Math.cos(a), ROPE.top - 0.012 + 0.018 * Math.sin(a), Z]; }), 0.005, { closed: true, radial: 6 });
  return cast(kit.merge(...clapper, ...eyes, lever, knob, eye), { wear: 0.6, dirt: 0.3 });
}

/** Zwei Litzen umeinander, darunter Knoten, Holzgriff und Quaste */
function rope(kit: Kit): { hemp: BufferGeometry; grip: BufferGeometry } {
  const { x, top, low } = ROPE, from = top - 0.03, to = low + 0.17, n = 110, sway = (t: number) => 0.012 * Math.sin(Math.PI * t);
  const strands = [0, Math.PI].map((p) => kit.tube(Array.from({ length: n + 1 }, (_, i): V3 => { const t = i / n, a = p + t * 44 * Math.PI; return [x + sway(t) + 0.0062 * Math.cos(a), from + (to - from) * t, Z + 0.0062 * Math.sin(a)]; }), 0.0075, { radial: 5 }));
  const knot = (y: number, r: number) => kit.place(kit.lathe([[0, -r], [r * 0.8, -r * 0.7], [r, 0], [r * 0.75, r * 0.75], [0, r]], { segments: 10, bevel: 0 }), { at: [x, y, Z] });
  const tassel = kit.place(kit.lathe([[0, -0.075], [0.021, -0.07], [0.017, -0.03], [0.009, 0], [0, 0]], { segments: 11, bevel: 0 }), { at: [x, low + 0.07, Z] });
  const hemp = kit.paint(kit.merge(...strands, knot(to, 0.02), knot(low + 0.068, 0.017), tassel), { tone: -0.35, dirt: 0.35 });
  hemp.userData.painted = true;
  return { hemp, grip: kit.place(kit.lathe([[0, 0], [0.017, 0.002], [0.023, 0.02], [0.018, 0.045], [0.022, 0.072], [0.014, 0.086], [0, 0.088]], { segments: 16, bevel: 0 }), { at: [x, low + 0.076, Z] }) };
}

function ice(kit: Kit): BufferGeometry {
  const roll = kit.rng("rand"), rim = Array.from({ length: 13 }, (_, i): Icicle => { const a = (i / 13) * 2 * Math.PI + 0.3 * roll(); return [[0.153 * Math.cos(a), LOW + 0.004, Z + 0.153 * Math.sin(a)], 0.03 + 0.1 * roll() ** 2, 0.006 + 0.004 * roll()]; });
  const bar = [0.08, 0.14, 0.19, 0.31].map((z): Icicle => [[0.006 * (roll() - 0.5), ARM, z], 0.05 + 0.1 * roll(), 0.007 + 0.003 * roll()]), arm = [0.17, 0.215, 0.27, 0.33, 0.37].map((x): Icicle => [[x, AXLE + 0.05 * (x - 0.12) + 0.004, Z], 0.035 + 0.1 * roll(), 0.006 + 0.004 * roll()]);
  return icicles(kit, [...rim, ...bar, ...arm], "glockeneis");
}

export default defineAsset({
  id: "tore-glocke",
  budget: { triangles: 14000, size: [0.62, 1.9, 0.62], tolerance: 0.08 },
  build(kit) {
    kit.ambient({ distance: 0.14, ground: false, wall: false });
    const { hemp, grip } = rope(kit);
    return kit.group(
      kit.mesh(bell(kit), "messing"), kit.mesh(kit.merge(iron(kit), bracket(kit, ARM, 0.5, 0.3)), "gusseisen"), kit.mesh(hemp, "papier"), kit.mesh(grip, "holz"), kit.part("glocken-eis", kit.mesh(ice(kit), "glas", { castShadow: false })),
      kit.hotspot("hotspot-glocke", kit.place(kit.bevelBox(0.3, 0.34, 0.3, { bevel: 0 }), { at: [0, 2.75, Z] })),
    );
  },
});
