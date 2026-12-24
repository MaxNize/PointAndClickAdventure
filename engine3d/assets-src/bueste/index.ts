// Büste von Professor Polygon: seine Gussform. Das Gesicht wölbt sich nach innen, gemalt ist es, als käme es heraus.
// Alles an der Vorderseite ist Material `bild` und bleibt ruhig und dunkel, sonst verrät der Rand die Tiefe.
import { ShapeUtils, Vector2, type BufferGeometry, type Group, type Mesh } from "three";
import { defineAsset, type Kit, type V2, type V3 } from "../kit/index.ts";
import { finish } from "../kit/solid.ts";
import { albedo, facets, light, outline } from "./face.ts";

const MID = 1.525, FRONT = 0.17, W = 0.58, H = 0.91;
const octagon = (w: number, h: number, cut: number): V2[] => [[w / 2 - cut, -h / 2], [w / 2, -h / 2 + cut], [w / 2, h / 2 - cut], [w / 2 - cut, h / 2], [-w / 2 + cut, h / 2], [-w / 2, h / 2 - cut], [-w / 2, -h / 2 + cut], [-w / 2 + cut, -h / 2]];

const RAMP: [number, string][] = [[0, "#1c1014"], [0.16, "#38201f"], [0.4, "#7a4238"], [0.68, "#b8714e"], [1, "#e8a56e"]];
const PLATE: [number, string][] = [[0, "#120b0f"], [1, "#30201f"]];
const bytes = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
function ramp(t: number, stops: [number, string][]): string {
  const i = Math.max(1, stops.findIndex(([at]) => at >= t)), [a, from] = stops[i - 1]!, [b, to] = stops[i]!, k = Math.min(1, Math.max(0, (t - a) / (b - a))), p = bytes(from), q = bytes(to);
  return `#${p.map((v, c) => Math.round(v + (q[c]! - v) * k).toString(16).padStart(2, "0")).join("")}`;
}

/** Hohlform: die Höhenkarte nach hinten geklappt. Gerechnet wird das Licht an der gewölbten Form davor. */
function hollow(kit: Kit) {
  // Je Facette ein eigenes Netz, damit die Pupille ihren Ton nicht mit dem Augapfel mischt
  const parts = facets.map((f, i) => {
    const g = kit.refine(finish({ points: f.flatMap(([x, y, z]) => [x, y, -z]), index: [0, 1, 2] }), 0.085);
    return paintEach(kit, g, (p, n) => ramp(Math.min(1, light([p[0], p[1], -p[2]], [-n[0], -n[1], n[2]]) * albedo[i]!), RAMP));
  });
  return kit.place(kit.merge(...parts), { at: [0, MID, FRONT] });
}

/** Platte um die Öffnung. Der Kopf wirft einen gemalten Schatten auf sie, wie ihn nur ein gewölbter hätte. */
function plate(kit: Kit) {
  const rim = octagon(W - 0.016, H - 0.016, 0.06), all = [...rim, ...outline], to = (l: V2[]) => l.map(([x, y]) => new Vector2(x, y));
  const index = ShapeUtils.triangulateShape(to(rim), [to([...outline].reverse())]), points = [...rim, ...[...outline].reverse()];
  if (points.length !== all.length) throw new Error("Platte: Rand doppelt");
  const g = kit.refine(finish({ points: points.flatMap(([x, y]) => [x, y, 0]), index: index.flat() }), 0.11);
  return kit.place(paintEach(kit, g, (p, n) => ramp(Math.min(1, light(p, n) * 1.25), PLATE)), { at: [0, MID, FRONT] });
}

function paintEach(kit: Kit, g: ReturnType<Kit["refine"]>, shade: (p: V3, n: V3) => string) {
  const p = g.attributes.position!, n = g.attributes.normal!, tones = Array.from({ length: p.count }, (_, i) => shade([p.getX(i), p.getY(i), p.getZ(i)], [n.getX(i), n.getY(i), n.getZ(i)]));
  kit.paintColor(g, "#000000", { occlusion: 0 });
  const color = g.attributes.color!.array as Uint8Array;
  tones.forEach((hex, i) => bytes(hex).forEach((v, c) => { color[i * 4 + c] = v; }));
  return g;
}

/** Nur die Vorderseiten der Schrift: Auf dem Schild sieht man nicht mehr, und die Seiten kosten das Dreifache. */
function facesFront(g: BufferGeometry): BufferGeometry {
  const index = Array.from(g.index!.array), n = g.attributes.normal!, out: number[] = [];
  for (let i = 0; i < index.length; i += 3) if (n.getZ(index[i]!) > 0.9) out.push(index[i]!, index[i + 1]!, index[i + 2]!);
  g.setIndex(out);
  return g;
}

/** Zweiteiliger Formkasten aus Gusseisen: Wände, Rückwand, Flansch mit Schrauben. Nur von der Seite zu sehen. */
function flask(kit: Kit): Mesh[] {
  const ring = (w: number, h: number, wall: number, cut: number, depth: number, z: number) => kit.place(kit.extrude({ outline: octagon(w, h, cut), holes: [octagon(w - wall * 2, h - wall * 2, cut * 0.8)] }, { depth, bevel: 0.004, rim: 0, segments: 1 }), { at: [0, MID, z] });
  const bolts = [-1, 1].flatMap((s) => [-0.3, 0, 0.3].map((y): V3 => [s * 0.3, MID + y, 0.012])).concat([-0.14, 0.14].map((x): V3 => [x, MID + 0.465, 0.012]));
  return [ring(W, H, 0.014, 0.066, 0.29, -0.125), ring(0.62, 0.95, 0.022, 0.075, 0.024, -0.012), kit.place(kit.extrude(octagon(W, H, 0.066), { depth: 0.024, bevel: 0.006, rim: 0, segments: 1 }), { at: [0, MID, -0.15] }), kit.merge(bolts.map((at) => kit.place(kit.lathe([[0, 0], [0.009, 0], [0.009, 0.007], [0, 0.007]], { segments: 6, bevel: 0 }), { rotate: [90, 0, 0], at })))]
    .map((g) => kit.mesh(g, "gusseisen"));
}

/** Konsole an der rechten Wand, 28 Grad gegen die Büste gedreht: Brett, Kehle, Volute. Gerechnet in Raumachsen, Wand bei x 0,45. */
function bracket(kit: Kit): Group {
  const board = (front: number, half: number, cut: number, h: number, y: number) => kit.place(kit.extrude([[front + cut, -half], [0.46, -half], [0.46, half], [front + cut, half], [front, half - cut], [front, -half + cut]], { depth: h, bevel: 0.006, rim: 0 }), { rotate: [90, 0, 0], at: [0, y, 0] });
  const side = kit.curve([[0.46, 0.92], [-0.12, 0.92], [-0.15, 0.885], [-0.1, 0.845], [0, 0.835], [0.1, 0.79], [0.19, 0.7], [0.24, 0.6], [0.27, 0.53], [0.33, 0.49], [0.4, 0.5], [0.43, 0.55], [0.46, 0.56]], 3);
  const scroll = kit.place(kit.lathe([[0, 0], [0.052, 0], [0.052, 0.21], [0, 0.21]], { segments: 10, bevel: 0 }), { rotate: [90, 0, 0], at: [-0.095, 0.868, -0.105] });
  const parts = [board(-0.26, 0.3, 0.09, 0.042, 0.975), board(-0.225, 0.265, 0.08, 0.018, 0.936), kit.place(kit.extrude(side, { depth: 0.17, bevel: 0.006, rim: 0, segments: 1 }), { at: [0, 0, -0.085] }), scroll, kit.place(kit.bevelBox(0.05, 0.56, 0.3, { bevel: 0.008, rim: 0 }), { at: [0.44, 0.655, 0] })];
  const group = kit.group(...parts.map((g) => kit.mesh(kit.paintWear(g, { amount: 0.45 }), "stein")));
  group.rotation.y = (28 * Math.PI) / 180;
  return group;
}

export default defineAsset({
  id: "bueste",
  budget: { triangles: 3000, size: [0.877, 1.626, 0.826], tolerance: 0.06 },
  build(kit) {
    kit.ambient({ detail: 0, distance: 0.2, wall: false });
    const quiet = { castShadow: false }, sign = kit.place(facesFront(kit.text7("POLYGON", { height: 0.034, depth: 0.003, bevel: 0 })), { at: [0, 0.995, 0.2042] });
    return kit.group(
      kit.mesh(hollow(kit), "bild", quiet), kit.mesh(plate(kit), "bild", quiet), ...flask(kit), bracket(kit),
      // Sockelplatte, zwei Keile, Messingschild
      kit.mesh(kit.paintWear(kit.place(kit.bevelBox(0.66, 0.07, 0.4, { bevel: 0.008 }), { at: [0, 1.012, 0] }), { amount: 0.5 }), "stein"),
      ...[-0.17, 0.17].map((x) => kit.mesh(kit.place(kit.board(0.1, 0.03, 0.26, { bevel: 0 }), { at: [x, 1.06, 0] }), "holz-dunkel")),
      kit.mesh(kit.place(kit.bevelBox(0.32, 0.054, 0.006, { bevel: 0.0015 }), { at: [0, 1.012, 0.203] }), "messing"), kit.mesh(sign, "gusseisen"),
      // Lio greift hinein: Der Griff liegt in der Höhlung, auf Höhe des Kinns
      kit.marker("anchor", "bueste-griff", [-0.04, MID - 0.14, 0.02], [0, 0, 1]), kit.marker("anchor", "bueste-blick", [0, MID + 0.1, FRONT]),
      kit.hotspot("hotspot-bueste", kit.place(kit.bevelBox(0.68, 1.01, 0.42, { bevel: 0 }), { at: [0, MID, 0] })));
  },
});
