// Gegenstand „Starker Heiltrank“ (K1-R06): hohe kantige Flasche statt der kleinen Kugel, damit man beide im Fach nie verwechselt. Dunkelrot,
// am Boden ein heller Satz, aus dem Fäden aufsteigen. Am Hals der Thymian aus der fremden Küche, oben Siegelwachs. Ursprung: Mitte der Standfläche.
import type { BufferGeometry } from "three";
import { nothing, sprig, sprigMeshes } from "../heilkraut/sprig.ts";
import { bottle, cork, type Vessel } from "../kit/bottle.ts";
import { defineAsset } from "../kit/index.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

const LINE: V2[] = [[0.03, 0], [0.036, 0.0015], [0.0385, 0.008], [0.0385, 0.03], [0.0385, 0.07], [0.0385, 0.112], [0.0365, 0.126], [0.028, 0.139], [0.018, 0.148], [0.0145, 0.158], [0.014, 0.18]];
const NECK = 0.014, TOP = 0.187, LEVEL = 0.137, TIE = 0.153;

/** Fäden dicht unter dem Glas, unten zusammen, oben auseinander. Sie enden, bevor die Oberfläche kommt. */
function wisps(kit: Kit, { inner }: Vessel): BufferGeometry[] {
  return [[0, 1.5, 0.94], [0.5, 1.9, 0.6], [1.1, 1.15, 0.78], [1.7, 1.6, 0.5], [2.2, 1.7, 0.97], [2.8, 1.3, 0.66], [3.3, 1.5, 0.85], [3.9, 1.8, 0.55], [4.4, 1.35, 0.92], [5, 1.7, 0.7], [5.6, 1.4, 0.82]].map(([start, turn, up], k) => kit.tube(Array.from({ length: 30 }, (_, i): V3 => {
    const t = i / 29, y = 0.028 + (LEVEL * up! - 0.028) * t, a = start! + turn! * t + 0.22 * Math.sin(t * 9 + k), r = inner(y) - 0.0004;
    return [Math.cos(a) * r, y, Math.sin(a) * r];
  }), 0.0029, { radial: 7, bend: 0, taper: (t) => (1.35 - 1.25 * t) * (0.85 + 0.2 * Math.sin(t * 14 + k * 2)) }));
}

/** Das Kraut setzt sich ab und leuchtet: eine helle Schicht am Boden, oben gezackt, aus ihr steigen die Fäden */
function ember(kit: Kit, { inner }: Vessel): BufferGeometry {
  const up = Array.from({ length: 13 }, (_, i): V2 => { const y = 0.0065 + 0.0025 * i; return [inner(y) - 0.0001, y]; });
  return kit.deform(kit.lathe([[0, 0.0062], [up[0]![0] * 0.95, 0.0062], ...up, [0.02, 0.0365], [0, 0.0365]], { segments: 72, bevel: 0, crease: 50 }), (p) => {
    const a = Math.atan2(p.z, p.x), k = Math.max(0, (p.y - 0.008) / 0.0285);
    p.y += k * k * (0.0075 * Math.sin(a * 3 + 0.5) + 0.0055 * Math.sin(a * 5 + 2) + 0.003 * Math.sin(a * 11));
  });
}

/** Siegelwachs über Korken und Lippe, eine Nase länger als die anderen */
function wax(kit: Kit): BufferGeometry {
  const cap = kit.lathe(kit.curve([[0, 0.203], [0.009, 0.2025], [0.0155, 0.199], [0.0178, 0.191], [0.0196, 0.186], [0.0192, 0.18], [0.016, 0.1775]], 4), { segments: 40, bevel: 0, crease: 70 });
  const runs = [[0.5, 0.013], [1.35, 0.022], [2.4, 0.011], [3.5, 0.018], [4.5, 0.012], [5.5, 0.016]].map(([a, long]) => kit.tube(Array.from({ length: 9 }, (_, i): V3 => { const t = i / 8, y = 0.185 - long! * t, on = y > 0.179 ? 0.0188 : 0.0162; return [Math.cos(a!) * on, y, Math.sin(a!) * on]; }), 0.0026, { radial: 9, bend: 0, taper: (t) => 0.85 - 0.25 * t + 0.4 * Math.exp(-(((t - 0.92) / 0.12) ** 2)) }));
  return kit.merge(kit.deform(cap, (p) => { p.y += 0.0011 * Math.sin(Math.atan2(p.z, p.x) * 3) * Math.min(1, Math.hypot(p.x, p.z) / 0.01); }), ...runs);
}

/** Zweige am Hals, sie liegen schräg über der Schulter */
function herbs(kit: Kit) {
  const all = nothing(), opt = { pairs: 12, leaf: 0.0115, stem: 0.0011, bare: 0.2 };
  sprig(kit, [[-0.012, 0.171, 0.0165], [0.002, TIE, 0.0195], [0.021, 0.13, 0.038], [0.029, 0.098, 0.0435], [0.0265, 0.07, 0.049]], { ...opt, seed: "vorn", bloom: 5 }, all);
  sprig(kit, [[0.01, 0.169, 0.017], [0.0, TIE, 0.02], [-0.009, 0.128, 0.044], [-0.0125, 0.103, 0.0465]], { ...opt, seed: "kurz", pairs: 8, bloom: 3 }, all);
  return all;
}

export default defineAsset({
  id: "starker-heiltrank",
  budget: { triangles: 30000, size: [0.082, 0.203, 0.094], tolerance: 0.02 },
  build(kit) {
    kit.ambient({ distance: 0.025, dirt: 0, ground: false, wall: false });
    const flask = bottle(kit, { line: LINE, neck: NECK, top: TOP, level: LEVEL }), drink = kit.mesh(flask.drink, "leuchten-rot"), bright = kit.mesh(kit.merge(ember(kit, flask), ...wisps(kit, flask)), "leuchten-orange");
    drink.userData.glow = 0.07; bright.userData.glow = 0.8;
    const twine = kit.tube(Array.from({ length: 96 }, (_, i): V3 => { const a = i * 0.29; return [Math.cos(a) * 0.0172, TIE - 0.0035 + i * 0.00008, Math.sin(a) * (0.0172 + 0.0042 * Math.max(0, Math.sin(a)) ** 4)]; }), 0.0011, { radial: 6, bend: 0 });
    return kit.group(
      kit.mesh(flask.glass, "glas"), drink, bright, kit.mesh(cork(kit, { r: 0.0112, y: TOP - 0.002, high: 0.012, sunk: 0.012, seed: "stark", tilt: 1 }), "papier"),
      kit.mesh(wax(kit), "wachs"), kit.mesh(kit.paint(twine, { tone: 0.8 }), "papier"), kit.pivot("zweig", [0, 0, 0], ...sprigMeshes(kit, herbs(kit))),
    );
  },
});
