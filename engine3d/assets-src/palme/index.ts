// Kentiapalme links im Vordergrund: gusseiserner Kübel auf drei Füßen, sieben gefiederte Wedel. Zur Wand hin bleibt sie
// schmal, in den Saal hängt sie weit über. In der Standardkamera ragen nur ihre rechten Wedel ins Bild.
import { defineAsset } from "../kit/index.ts";
import { finish, orient, type V2, type V3 } from "../kit/solid.ts";

const RAD = Math.PI / 180, SOIL = 0.43, PILASTER = -0.27;
const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], unit = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** `turn` 0 zeigt in den Saal (+X), 90 zur Kamera (+Z). `lean` ist die Neigung am Fuß und an der Spitze, 0 senkrecht, 180 abwärts. */
type Frond = { turn: number; length: number; lean: V2; pairs: number; from?: number };
const FRONDS: Frond[] = [
  { turn: 14, length: 1.46, lean: [8, 116], pairs: 21 },
  { turn: -34, length: 1.36, lean: [14, 122], pairs: 20 },
  { turn: 58, length: 1.34, lean: [16, 112], pairs: 18 },
  { turn: -10, length: 1.12, lean: [30, 134], pairs: 17 },
  { turn: 104, length: 1.34, lean: [9, 104], pairs: 18 },
  { turn: -98, length: 1.3, lean: [11, 108], pairs: 17 },
  { turn: 178, length: 1.36, lean: [0, 19], pairs: 18, from: 0.36 },
];
const PARTS = 14;

function rib({ turn, length, lean }: Frond): { at: (t: number) => V3; along: (t: number) => V3; points: V3[] } {
  const c = Math.cos(turn * RAD), s = Math.sin(turn * RAD), along = (t: number): V3 => { const a = (lean[0] + (lean[1] - lean[0]) * t ** 1.7) * RAD; return [Math.sin(a) * c, Math.cos(a), Math.sin(a) * s]; };
  const points: V3[] = [[c * 0.03, SOIL - 0.02, s * 0.03]];
  for (let i = 0; i < PARTS; i++) points.push(add(points[i]!, along((i + 0.5) / PARTS), length / PARTS));
  return { along, points, at: (t) => { const f = Math.min(PARTS - 1e-6, t * PARTS), i = Math.floor(f), k = f - i; return add(points[i]!, add(points[i + 1]!, points[i]!, -1), k); } };
}

/** Fiederblatt: unten flach, oben mit Mittelrippe, 15 Dreiecke. Es steht schräg nach vorn ab und hängt unter seinem Gewicht durch. */
function leaflet(from: V3, along: V3, out: V3, length: number, width: number, droop: number, forward: number): { points: number[]; index: number[] } {
  const dir = unit(add([along[0] * forward, along[1] * forward, along[2] * forward], out)), points: number[] = [], index: number[] = [], shape = [[0, 0.42], [0.36, 1], [0.74, 0.72]] as const;
  const spot = (t: number): V3 => { const [x, y, z] = add(from, dir, length * t * (1 - 0.16 * droop * t)); return [x, y - length * droop * t * t * 0.62, z]; };
  for (const [t, w] of shape) {
    const p = spot(t), d = unit(add(spot(t + 0.05), p, -1)), side = unit(cross(d, [along[0], along[1] + 0.35, along[2]])), up = cross(side, d), y = up[1] < 0 ? -1 : 1, half = (width / 2) * w;
    points.push(...add(p, side, half), ...add(p, up, y * width * 0.13), ...add(p, side, -half));
  }
  points.push(...spot(1));
  for (let j = 0; j < 2; j++) for (let k = 0; k < 3; k++) { const a = j * 3 + k, b = j * 3 + ((k + 1) % 3); index.push(a, b, a + 3, b, b + 3, a + 3); }
  for (let k = 0; k < 3; k++) index.push(6 + k, 6 + ((k + 1) % 3), 9);
  return { points, index };
}

export default defineAsset({
  id: "palme",
  budget: { triangles: 8000, size: [1.33, 1.81, 1.92] },
  build(kit) {
    kit.ambient({ growth: 0, distance: 0.3, wall: false });
    const random = kit.rng("palme"), clamp = (v: number) => Math.max(0, Math.min(1, v));
    // Vor dem Pilaster (8 cm vor der Wand) legen sich die Blätter an, statt hindurchzugehen
    const shy = (points: number[]) => { for (let i = 0; i < points.length; i += 3) { const near = PILASTER + 0.075, x = points[i]!; if (x < near) points[i] = near - 0.07 * (1 - Math.exp((x - near) / 0.07)); } return points; };
    const leaves = FRONDS.flatMap((frond) => {
      const { at, along } = rib(frond), first = frond.from ?? 0.34;
      return Array.from({ length: frond.pairs * 2 + 1 }, (_, i) => {
        const last = i === frond.pairs * 2, side = i % 2 ? 1 : -1, t = last ? 1 : first + (1 - first) * ((Math.floor(i / 2) + 0.25 * (i % 2)) / frond.pairs) ** 0.94, u = (t - first) / (1 - first), d = along(t);
        const out = unit(cross(d, [0, 1, 0.002])), size = (0.13 + 0.2 * Math.sin(Math.PI * clamp(0.16 + u * 0.78)) ** 0.9) * (0.92 + 0.16 * random());
        const g = finish(orient(((raw) => ({ points: shy(raw.points), index: raw.index }))(last ? leaflet(at(1), d, [0, 0, 0], 0.15, 0.022, 0.5, 1) : leaflet(at(t), d, [out[0] * side, out[1] * side + 0.24, out[2] * side], size, 0.03 + 0.012 * Math.sin(Math.PI * u), 0.62 + 0.3 * random(), 0.55 + 0.75 * u))), { crease: 50 });
        kit.paint(g, { tone: 0.25 + (random() - 0.5) * 0.6 });
        g.userData.painted = true;
        return g;
      });
    });
    const stems = FRONDS.map((f) => kit.tube(rib(f).points.filter((_, i) => i % 2 === 0), 0.0085, { radial: 5, bend: 0, taper: (t) => 1.35 - 1.05 * t }));
    // Kübel: bauchig, mit Wulst und Messingreif. Die Erde liegt 3 cm unter dem Rand
    const pot = kit.lathe([[0, 0.05], [0.15, 0.05], [0.17, 0.06], [0.2, 0.16], [0.222, 0.28], [0.226, 0.36], [0.215, 0.41], [0.235, 0.425], [0.246, 0.44], [0.246, 0.458], [0.232, 0.466], [0.216, 0.46], [0.208, 0.43], [0, 0.43]], { segments: 26, bevel: 0.002 });
    const hoops = [[0.2065, 0.185], [0.2265, 0.37]].map(([r, y]) => kit.place(kit.lathe([[r! - 0.004, -0.007], [r! + 0.004, -0.006], [r! + 0.0065, 0], [r! + 0.004, 0.006], [r! - 0.004, 0.007]], { segments: 26, bevel: 0 }), { at: [0, y!, 0] }));
    const feet = [30, 150, 270].map((a) => kit.place(kit.lathe([[0, 0], [0.022, 0], [0.03, 0.016], [0.026, 0.034], [0.018, 0.062], [0, 0.062]], { segments: 9, bevel: 0 }), { at: [Math.cos(a * RAD) * 0.135, 0, Math.sin(a * RAD) * 0.135] }));
    const rings = [15, 195].map((a) => { const r = 0.236, x = Math.cos(a * RAD) * r, z = Math.sin(a * RAD) * r; return kit.place(kit.tube(kit.ring(0.034, 10), 0.005, { closed: true, radial: 5 }), { at: [x, 0.315, z], rotate: [0, 90 - a, 0] }); });
    const soil = kit.deform(kit.place(kit.lathe([[0, 0.428], [0.206, 0.428], [0.18, 0.438], [0.1, 0.448], [0.04, 0.452], [0, 0.452]], { segments: 18, bevel: 0 }), {}), ([x, y, z]) => [x, y + 0.007 * kit.noise(x * 22, 0, z * 22), z]);
    return kit.group(kit.mesh(kit.merge(...leaves), "leder"), kit.mesh(kit.merge(...stems), "leder"), kit.mesh(kit.merge(pot, ...feet), "gusseisen"), kit.mesh(kit.merge(...hoops, ...rings), "messing"), kit.mesh(soil, "tafel"));
  },
});
