// Prellstein am Rand des Hofs: Er hält Wagenräder von der Mauer ab und trägt ihre Schrammen. Eine Kette führt zur linken Mauer und schließt
// den Weg zurück in die Akademie. Der Schnee darauf gehört nicht hierher. Ursprung: Mitte der Standfläche.
import type { BufferGeometry } from "three";
import { cast } from "../kit/fittings.ts";
import { defineAsset, type Kit, type V2, type V3 } from "../kit/index.ts";

/** Bis zur Innenseite der linken Mauer */
const WALL = -3.1, HOOK: V3 = [-0.21, 0.525, 0], EYE: V3 = [WALL + 0.09, 0.62, 0];
/** Halbmesser in der Höhe y: unten breit, oben eine flache Kappe */
const PROFILE: readonly V2[] = [[0.2, 0], [0.2, 0.05], [0.196, 0.12], [0.184, 0.26], [0.174, 0.4], [0.165, 0.52], [0.158, 0.6], [0.146, 0.64], [0.118, 0.672], [0.07, 0.692], [0, 0.7]];
const near = (d: number, r: number) => Math.max(0, 1 - Math.abs(d) / r);

/** Achtkantig zugehauen, von Hand und deshalb nie ganz gerade. Rechts vorn haben Naben eine Rille geschliffen. */
function stone(kit: Kit): BufferGeometry {
  const { noise } = kit, raw = kit.refine(kit.place(kit.lathe([[0, 0], ...PROFILE], { segments: 8, bevel: 0, crease: 24 }), { rotate: [0, 22.5, 0] }), 0.055);
  const scar = ([x, y, z]: V3) => near(Math.atan2(z, x) - 0.95, 0.75) * near(y - 0.36, 0.05);
  const g = kit.deform(raw, (p) => {
    const r = Math.hypot(p.x, p.z);
    if (r < 1e-5) return;
    const chip = 0.055 * Math.max(0, noise(p.x * 13, p.y * 11, p.z * 13, 4) - 0.56), s = 1 + 0.07 * (noise(p.x * 6, p.y * 5, p.z * 6, 9) - 0.5) - (chip + 0.02 * scar([p.x, p.y, p.z])) / Math.max(r, 0.05);
    p.x *= s; p.z *= s;
  }, { crease: 30 });
  kit.uv(g, "wall");
  kit.paint(g, { tone: -0.9, dirt: 0.15 });
  kit.paint(g, { tone: -1, dirt: 0.9, where: ([x, y, z]) => Math.max(near(y, 0.16), 2 * (noise(x * 7, y * 3, z * 7, 1) - 0.56)) });
  kit.paint(g, { tone: -0.4, wear: 0.35, where: (p) => 1.3 * scar(p) });
  g.userData.painted = true;
  return g;
}

/** Kette aus groben Gliedern: 84 Dreiecke je Glied, halb so viele wie `kit.chain` */
function chain(kit: Kit, path: readonly V3[]): BufferGeometry {
  const { places } = kit.chainLinks({ path, length: 0.1, width: 0.062, wire: 0.021 }), oval = [1, -1].flatMap((s) => [0.15, 1.05, 2.09, 2.99].map((a): V3 => [s * 0.0205 * Math.cos(a), s * (0.0195 + 0.0205 * Math.sin(a)), 0]));
  const link = kit.tube(oval, 0.0105, { closed: true, radial: 5 });
  return kit.merge(...places.map((p) => kit.place(link, p)));
}

/** Zwei Eisenreifen, Öse mit Ring, die Kette im Durchhang und ihr Schild an der Mauer */
function iron(kit: Kit): BufferGeometry {
  const hoop = (y: number, r: number) => kit.place(kit.lathe([[r - 0.02, 0], [r + 0.007, 0], [r + 0.005, 0.042], [r - 0.02, 0.042]], { segments: 48, bevel: 0.003, bevelSegments: 1 }), { at: [0, y, 0] });
  const loop = (at: V3, r: number, turn: number) => kit.place(kit.tube(Array.from({ length: 16 }, (_, i): V3 => { const a = (i / 16) * 2 * Math.PI; return [r * Math.cos(a), r * Math.sin(a) - r, 0]; }), 0.0085, { closed: true, radial: 7 }), { at, rotate: [0, turn, 0] });
  const n = 24, from: V3 = [HOOK[0] - 0.012, HOOK[1] - 0.07, 0], to: V3 = [EYE[0] + 0.012, EYE[1] - 0.07, 0], sag = 0.34;
  const path = Array.from({ length: n + 1 }, (_, i): V3 => { const t = i / n; return [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t - sag * 4 * t * (1 - t), 0]; });
  const plate = kit.place(kit.lathe([[0, 0], [0.085, 0], [0.085, 0.012], [0.03, 0.03], [0.02, 0.075], [0, 0.08]], { segments: 20, bevel: 0.002, bevelSegments: 1 }), { at: [WALL, EYE[1], 0], rotate: [0, 0, -90] });
  const staple = kit.tube([[-0.13, HOOK[1] + 0.024, 0], [HOOK[0], HOOK[1] + 0.02, 0], [HOOK[0], HOOK[1] - 0.02, 0], [-0.13, HOOK[1] - 0.024, 0]], 0.01, { bend: 0.016, radial: 8 });
  const studs = kit.rivets([0.5, 2.1, 3.6, 5.2].map((a): V3 => [0.172 * Math.cos(a), 0.545, 0.172 * Math.sin(a)]), { radius: 0.011, segments: 7 });
  return cast(kit.merge(hoop(0.505, 0.166), hoop(0.14, 0.194), staple, studs, plate, loop(HOOK, 0.042, 90), loop([EYE[0] - 0.012, EYE[1] + 0.012, 0], 0.042, 90), chain(kit, path)), { wear: 0.55, dirt: 0.45 });
}

export default defineAsset({
  id: "tore-poller",
  budget: { triangles: 20000, size: [3.31, 0.71, 0.4], tolerance: 0.06 },
  build(kit) {
    kit.ambient({ distance: 0.18, growth: 0.1, ground: true, wall: false });
    return kit.group(
      kit.mesh(stone(kit), "putz"), kit.mesh(iron(kit), "gusseisen"),
      kit.hotspot("hotspot-hof", kit.place(kit.bevelBox(0.4, 0.7, 0.4, { bevel: 0 }), { at: [0, 0.35, 0] })),
    );
  },
});
