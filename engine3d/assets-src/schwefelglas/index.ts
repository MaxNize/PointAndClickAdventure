// Vorratsglas mit Schwefel für die Semesterprüfung (K1-R05): Standglas mit breitem Korken, darin dieselben Brocken wie in der Eisenschale
// (pruefungsaufgaben). Der Ursprung liegt unter der Mitte auf dem Regalboden.
import type { BufferGeometry, Object3D } from "three";
import { bottle, type Vessel } from "../kit/bottle.ts";
import { defineAsset } from "../kit/index.ts";
import { rng } from "../kit/paint.ts";
import { stroke } from "../kit/scrawl.ts";
import type { V2 } from "../kit/solid.ts";
import { label, shelve } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";
import { chunk, painted, RAW } from "../pruefungsaufgaben/schwefel.ts";

const LINE: V2[] = [[0.054, 0], [0.0605, 0.003], [0.0625, 0.01], [0.0625, 0.07], [0.0622, 0.118], [0.057, 0.134], [0.048, 0.143], [0.0455, 0.149], [0.0455, 0.162]];
const FULL = 0.112, TOP = 0.172;

/** Brocken in Lagen, am Glas plattgedrückt, darüber ein kleiner Haufen */
function lumps(kit: Kit, { inner }: Vessel): BufferGeometry {
  const random = rng("schwefelglas"), out: BufferGeometry[] = [];
  for (let i = 0; i < 64; i++) {
    const t = i / 63, y = 0.016 + (FULL - 0.024) * t, a = i * 2.39996, q = i % 4 ? 0.047 : 0.02, r = 0.0135 + 0.0085 * random();
    out.push(chunk(kit, [Math.cos(a) * q, y + (i % 4 ? 0 : 0.012 * t), Math.sin(a) * q], r, r, i + 3));
  }
  return kit.deform(kit.merge(...out), (p) => { p.y = Math.max(0.0065, p.y); const r = Math.hypot(p.x, p.z), most = inner(Math.min(p.y, 0.14)) - 0.001; if (r > most) { p.x *= most / r; p.z *= most / r; } });
}

/** Breiter Korken, mit Schwefelstaub am Rand */
function stopper(kit: Kit): BufferGeometry {
  const g = kit.lathe([[0, TOP - 0.012], [0.041, TOP - 0.012], [0.0422, TOP], [0.0468, TOP + 0.0035], [0.047, TOP + 0.0135], [0.0445, TOP + 0.018], [0.03, TOP + 0.0186], [0.015, TOP + 0.0188], [0, TOP + 0.0188]], { segments: 48, bevel: 0, crease: 40 });
  kit.paint(g, { tone: -0.35, dirt: 0.25 });
  kit.paint(g, { tone: -0.9, dirt: 0.6, where: ([x, y, z]) => 2 * Math.max(0, kit.noise(x * 300, y * 300, z * 300) - 0.5) });
  g.userData.painted = true;
  return g;
}

/** Etikett mit dem alten Zeichen für Schwefel: Dreieck über einem Kreuz */
function sign(kit: Kit, r: number, y: number): BufferGeometry {
  const lines: V2[][] = [[[-0.0085, 0], [0.0085, 0.0004], [0.0002, 0.0145], [-0.0085, 0]], [[0, 0], [0.0004, -0.0125]], [[-0.0058, -0.0066], [0.006, -0.0062]]];
  const g = kit.deform(kit.merge(...lines.map((l) => stroke(kit, l, 0.0011))), (p) => { const a = p.x / r, q = r + 0.0022 + p.z; p.y += y; p.x = Math.sin(a) * q; p.z = Math.cos(a) * q; });
  g.userData.painted = true;
  return g;
}

export default defineAsset({
  id: "schwefelglas",
  budget: { triangles: 20000, size: [0.125, 0.192, 0.125], tolerance: 0.015 },
  build(kit) {
    kit.ambient({ distance: 0.05, dirt: 0.2, wall: false, growth: 0.05 });
    const jar = bottle(kit, { line: LINE, neck: 0.0455, top: TOP, level: FULL, wall: 0.003, floor: 0.006, segments: 60 }), glass = kit.mesh(jar.glass, "glas"), Y = 0.056;
    // Sonst rückte das gebrochene Bild die Brocken am Rand sichtbar vom Glas weg
    glass.userData.refract = 0.004;
    const things: Object3D[] = [
      glass, kit.mesh(painted(kit, lumps(kit, jar), RAW, 5, -0.03), "bild", { castShadow: false }),
      kit.mesh(stopper(kit), "papier"),
      ...shelve(kit, label(kit, { y: Y, w: 0.05, h: 0.046, rows: 0, tone: 0.5 }, 0.0632)), kit.mesh(sign(kit, 0.0632, Y - 0.001), "tafel", { castShadow: false }),
    ];
    return kit.group(kit.part("schwefelglas", ...things), kit.hotspot("hotspot-vorrat", kit.place(kit.bevelBox(0.15, 0.2, 0.14, { bevel: 0 }), { at: [0, 0.1, 0] })));
  },
});
