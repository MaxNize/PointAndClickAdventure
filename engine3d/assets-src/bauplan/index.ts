// Bauplan des Uhrwerkvogels: dunkel lavierter Bogen mit Kupferstrichen, mit zwei Reißnägeln an der Wand. Unten rollt sich
// das Papier ab. Gezeichnet ist derselbe Vogel, der halbfertig auf der Werkbank steht, daneben sein Flügel einzeln.
import type { BufferGeometry, Vector3 } from "three";
import { defineAsset, type Kit, type V2, type V3 } from "../kit/index.ts";
import { letters } from "../schild-dinge/letters.ts";

const W = 0.67, FROM = 2.84, TO = 3.38, H = TO - FROM, MID = (FROM + TO) / 2;
/** Einheiten des SVG (Mitte des Blatts 679, 240) → Meter auf dem Blatt. */
const px = (x: number, y: number): V2 => [(x - 679) * 0.006, (240 - y) * 0.006];

/** Wie weit das Papier an diesem Punkt von der Wand absteht: unten gerollt, oben an den Nägeln fest, in der Mitte gewellt. */
function lift(x: number, y: number): number {
  const u = x / (W / 2), v = (y + H / 2) / H;
  return 0.003 + 0.03 * Math.max(0, 1 - v * 3) ** 2 * (0.75 + 0.25 * u) + 0.006 * (1 - u * u) * Math.sin(v * Math.PI) + 0.012 * Math.max(0, u - 0.72) * Math.max(0, 1 - v * 1.6) * 6;
}
const bend = (kit: Kit, g: BufferGeometry) => kit.deform(g, (p: Vector3) => { p.z += lift(p.x, p.y); }, { crease: 60 });

/** Legt eine flache Form auf die Vorderseite von `ground`: Das Netz des Papiers ist grob, `lift` allein stäche hindurch. */
function onto(kit: Kit, g: BufferGeometry, ground: BufferGeometry, off: number): BufferGeometry {
  const p = ground.attributes.position, n = ground.attributes.normal, faces: V3[][] = [];
  for (let i = 0; i < ground.index!.count; i += 3) {
    const at = [0, 1, 2].map((k) => ground.index!.getX(i + k));
    if (at.every((v) => n.getZ(v) > 0.5)) faces.push(at.map((v): V3 => [p.getX(v), p.getY(v), p.getZ(v)]));
  }
  const height = (x: number, y: number) => {
    for (const [a, b, c] of faces) {
      const area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]), u = ((b[0] - x) * (c[1] - y) - (b[1] - y) * (c[0] - x)) / area, v = ((c[0] - x) * (a[1] - y) - (c[1] - y) * (a[0] - x)) / area;
      if (u >= -1e-4 && v >= -1e-4 && u + v <= 1.0001) return a[2] * u + b[2] * v + c[2] * (1 - u - v);
    }
    throw new Error(`bauplan: Punkt ${x.toFixed(3)}, ${y.toFixed(3)} liegt neben dem Blatt`);
  };
  return kit.deform(g, (q: Vector3) => { q.z += height(q.x, q.y) + off; }, { crease: 60 });
}

export default defineAsset({
  id: "bauplan",
  budget: { triangles: 2000, size: [W, H, 0.04], tolerance: 0.02 },
  build(kit) {
    kit.ambient({ growth: 0, distance: 0.08 });
    const split = (points: readonly V2[]) => points.flatMap((p, i): V2[] => { const q = points[i + 1], n = q ? Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.16) : 1; return Array.from({ length: q ? n : 1 }, (_, k): V2 => (q ? [p[0] + ((q[0] - p[0]) * k) / n, p[1] + ((q[1] - p[1]) * k) / n] : p)); });
    const line = (points: readonly V2[], width = 0.0032, closed = false) => kit.tube((closed ? points : split(points)).map(([x, y]): V3 => [x, y, 0]), 0, { profile: [[-width * 0.85, 0], [width * 0.85, 0], [0, 0.0012]], normal: [0, 0, 1], closed, crease: 80 });
    const oval = (x: number, y: number, rx: number, ry: number, n: number): V2[] => Array.from({ length: n }, (_, i) => { const a = (i / n) * 2 * Math.PI; return px(x + Math.cos(a) * rx, y + Math.sin(a) * ry); });
    const cog = Array.from({ length: 9 }, (_, i) => [[-0.3, 6.4], [-0.16, 8.6], [0.16, 8.6], [0.3, 6.4]].map(([a, r]) => { const w = ((i + a) / 9) * 2 * Math.PI; return px(668 + Math.cos(w) * r, 247 + Math.sin(w) * r); })).flat();
    const ink = kit.merge(
      // Vogel: Körper, Kopf, Schnabel, Schwanz, Beine, im Bauch das Rad
      line(oval(670, 245, 25, 16, 18), 0.0042, true), line(oval(699, 226, 10.5, 10.5, 14), 0.0042, true), line([px(708, 222), px(721, 227), px(708, 231)], 0.0042), line([px(646, 240), px(630, 228), px(633, 243), px(626, 251), px(647, 249)], 0.0036),
      line(cog, 0.0026, true), line(oval(668, 247, 2.4, 2.4, 6), 0.0024, true), line([px(661, 261), px(659, 271)]), line([px(679, 261), px(681, 271)]), line([px(651, 271), px(689, 271)]),
      // Flügel, einzeln herausgezeichnet, mit gestricheltem Weg zum Gelenk
      line([px(640, 219), px(650, 206), px(672, 203), px(684, 209), px(668, 217), px(640, 219)], 0.0036), line([px(652, 215), px(660, 206)], 0.0022), line([px(662, 214), px(671, 205)], 0.0022), line([px(668, 220), px(669, 223)], 0.0024), line([px(669, 226), px(670, 229)], 0.0024),
      // Maßlinien
      line([px(634, 278), px(724, 278)], 0.0024), line([px(634, 275), px(634, 281)], 0.0024), line([px(724, 275), px(724, 281)], 0.0024), line([px(727, 214), px(727, 262)], 0.0024), line([px(724, 214), px(730, 214)], 0.0024), line([px(724, 262), px(730, 262)], 0.0024),
      // Hinweislinie zum Aufziehschlüssel
      line([px(655, 232), px(652, 224)], 0.003), line(oval(648.6, 221.4, 3.2, 3.2, 7), 0.0026, true), line(oval(655, 220.6, 3.2, 3.2, 7), 0.0026, true),
    );
    const words = kit.place(letters(kit, "VOGEL", { height: 0.03, depth: 0.0007, weight: 0.16 }).geometry, { at: [...px(692, 209), 0] });
    // Beide Lagen haben dasselbe Netz, sonst stechen sie an den Wölbungen durcheinander
    const sheet = bend(kit, kit.refine(kit.bevelBox(W, H, 0.0012, { bevel: 0 }), 0.17)), wash = kit.place(sheet, { at: [0, 0, 0.0015], scale: [1 - 0.018 / W, 1 - 0.018 / H, 1] });
    kit.paint(sheet, { tone: 0.1 }); kit.paint(wash, { tone: 0.35, where: ([x, y]) => kit.noise(x * 6, y * 6, 0) });
    kit.paint(wash, { wear: 0.8, where: ([x, y]) => (Math.abs(y) < 0.03 || Math.abs(x - 0.02) < 0.03 ? 0.4 : 0) });
    sheet.userData.painted = wash.userData.painted = true;
    const pins = [-1, 1].map((s): V3 => [s * (W / 2 - 0.028), H / 2 - 0.026, lift(s * (W / 2 - 0.028), H / 2 - 0.026) + 0.0014]);
    const g = kit.group(kit.mesh(sheet, "papier"), kit.mesh(wash, "tafel"), kit.mesh(kit.paint(onto(kit, kit.merge(ink, words), wash, 0.0014), { tone: 0.35 }), "papier", { castShadow: false }), kit.mesh(kit.rivets(pins, { radius: 0.0095, segments: 8 }), "messing"));
    g.position.y = MID;
    return kit.group(g);
  },
});
