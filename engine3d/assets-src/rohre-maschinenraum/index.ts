// Rohrleitungen des Maschinenraums: Deckenrohr mit Manometer, es geht rechts in das Wandrohr neben der Tür über. Raumfest.
// Die Leitung trägt die Schautafel und nimmt die Zuleitung der Schaltsäule auf.
import type { BufferGeometry, Object3D } from "three";
import { defineAsset, type Kit, type V2, type V3 } from "../kit/index.ts";
import { cast, flange, nuts, turned } from "../kit/fittings.ts";
import { hexes } from "../kit/switchgear.ts";
import { COLUMNS, GIRDER, H, W } from "../maschinenraum-huelle/layout.ts";
import { EYE, FEED, FLANGES, GAUGE, HANGERS, LEFT, PIPE, RIGHT } from "./layout.ts";

const ALONG: V3 = [0, 0, 90];
const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };
/** Muffe oder Schelle um das Rohr, Mitte bei y = 0, Achse Y. */
const sleeve = (kit: Kit, r: number, out: number, tall: number, segments = 20) => kit.lathe([[r * 0.97, -tall / 2], [r + out * 0.7, -tall / 2], [r + out, -tall / 2 + 0.006], [r + out, tall / 2 - 0.006], [r + out * 0.7, tall / 2], [r * 0.97, tall / 2]], { segments, bevel: 0, crease: 40 });
const THICK = 0.018;
/** Sechs Schrauben je Flanschseite, 24 Dreiecke je Kopf: die Muttern aus `fittings` kosten hier ein Drittel des Budgets. */
function heads(kit: Kit, at: number): BufferGeometry {
  const one = kit.lathe([[0, 0], [0.0125, 0], [0.0125, 0.012], [0, 0.0135]], { segments: 6, bevel: 0, crease: 20 }), y = THICK * 1.14;
  return kit.merge(...kit.ring(at, 6, { axis: "y", start: 30 }).flatMap(([x, , z]) => [1, -1].map((s) => kit.place(one, { at: [x, s * y, z], up: [0, s, 0] }))));
}
/** Wand-, Boden- und Deckenscheibe mit vier Schrauben, liegt bei y = 0 auf und zeigt nach +Y. */
function rosette(kit: Kit, r: number): BufferGeometry {
  const at = [45, 135, 225, 315].map((a): V3 => [Math.cos((a * Math.PI) / 180) * r * 1.42, 0.014, Math.sin((a * Math.PI) / 180) * r * 1.42]);
  return kit.merge(kit.lathe([[r * 0.97, 0], [r * 1.7, 0], [r * 1.7, 0.012], [r * 1.66, 0.016], [r * 1.16, 0.018], [r * 1.04, 0.05], [r * 0.97, 0.05]], { segments: 20, bevel: 0, crease: 40 }), nuts(at, 0.013, [0, 1, 0], 0.004));
}

/** Bügelschelle quer um das Deckenrohr, Flacheisen hinauf zum Hauptträger. */
function hanger(kit: Kit, x: number): BufferGeometry {
  const foot: V3 = [x, GIRDER.bottom - 0.004, GIRDER.z0 + 0.04], top: V3 = [x, PIPE.y + PIPE.r * 0.9, PIPE.z + PIPE.r * 0.4];
  return kit.merge(kit.place(sleeve(kit, PIPE.r, 0.01, 0.05), { at: [x, PIPE.y, PIPE.z], rotate: ALONG }),
    kit.tube([top, foot], 0.01, { profile: kit.rect(0.036, 0.009), normal: [1, 0, 0] }), kit.place(kit.bevelBox(0.09, 0.01, 0.07, { bevel: 0.002, segments: 1, rim: 0 }), { at: foot }));
}

/** Schelle mit Öse nach unten für die Ketten der Schautafel. */
function eye(kit: Kit, x: number): BufferGeometry {
  return kit.merge(kit.place(sleeve(kit, PIPE.r, 0.013, 0.07), { at: [x, PIPE.y, PIPE.z], rotate: ALONG }),
    kit.place(kit.bevelBox(0.03, 0.03, 0.03, { bevel: 0.004, segments: 1, rim: 0 }), { at: [x, PIPE.y - PIPE.r - 0.012, PIPE.z] }),
    kit.tube(kit.ring(0.016, 12, { axis: "x" }).map(([, y, z]): V3 => [x, EYE + 0.004 + y, PIPE.z + z]), 0.005, { closed: true, radial: 6 }));
}

/** Manometer: Gussgehäuse mit Messingring, dunkles Blatt mit Strichen und rotem Feld, leicht nach unten geneigt. */
function gauge(kit: Kit): Object3D[] {
  const { x, y, r } = GAUGE, z = PIPE.z + 0.02, tilt: V3 = [9, 0, 0], put = (g: BufferGeometry) => kit.place(g, { at: [x, y, z], rotate: tilt });
  const ray = (a: number, from: number, to: number, w: number, h: number) => kit.place(kit.bevelBox(to - from, w, 0.003, { bevel: 0 }), { at: [Math.cos((a * Math.PI) / 180) * (from + to) / 2, Math.sin((a * Math.PI) / 180) * (from + to) / 2, h], rotate: [0, 0, a] });
  const sweep = (k: number) => 225 - k * 270, ticks = Array.from({ length: 11 }, (_, i) => ray(sweep(i / 10), r * (i % 5 ? 0.62 : 0.52), r * 0.74, i % 5 ? 0.0055 : 0.009, 0.023));
  const arc = (from: number, to: number, a: number, b: number): V2[] => [...Array.from({ length: 9 }, (_, i): V2 => { const t = ((a + ((b - a) * i) / 8) * Math.PI) / 180; return [Math.cos(t) * to, Math.sin(t) * to]; }), ...Array.from({ length: 9 }, (_, i): V2 => { const t = ((b + ((a - b) * i) / 8) * Math.PI) / 180; return [Math.cos(t) * from, Math.sin(t) * from]; })];
  const hand = kit.pivot("leitungsdruck", [x, y, z], kit.mesh(kit.merge(kit.extrude([[-0.0055, -0.03], [0.0055, -0.03], [0.002, r * 0.66], [-0.002, r * 0.66]], { depth: 0.003, bevel: 0 }).translate(0, 0, 0.03)), "lack-rot"));
  hand.rotation.set((tilt[0] * Math.PI) / 180, 0, 0.62);
  return [
    kit.mesh(cast(put(turned([[0, -0.05], [r * 0.7, -0.05], [r * 0.96, -0.03], [r * 0.96, 0.03], [r * 0.86, 0.03], [r * 0.86, 0.018], [0, 0.018]], { segments: 32 })), { wear: 0.3 }), "gusseisen"),
    kit.mesh(kit.merge(put(turned([[r * 0.83, 0.02], [r * 0.99, 0.02], [r, 0.034], [r * 0.93, 0.046], [r * 0.85, 0.04], [r * 0.83, 0.03]], { segments: 32 })), put(kit.merge(...ticks, turned([[0, 0.018], [0.014, 0.018], [0.014, 0.036], [0.008, 0.042], [0, 0.042]], { segments: 10 }))),
      // Anschluss an die Leitung mit Absperrhahn
      kit.tube([[x, PIPE.y - PIPE.r + 0.01, PIPE.z], [x, y + r * 0.92, PIPE.z]], 0.016, { radial: 10 }), hexes([[x, PIPE.y - PIPE.r - 0.022, PIPE.z]], 0.03, [0, 1, 0]), kit.tube([[x - 0.05, y + r + 0.045, PIPE.z], [x + 0.035, y + r + 0.045, PIPE.z]], 0.011, { radial: 8 }), kit.place(kit.bevelBox(0.012, 0.075, 0.018, { bevel: 0.003, segments: 1, rim: 0 }), { at: [x + 0.04, y + r + 0.02, PIPE.z] })), "messing"),
    kit.mesh(put(turned([[0, 0.012], [r * 0.86, 0.012], [r * 0.86, 0.02], [0, 0.02]], { segments: 32 })), "tafel"),
    kit.mesh(put(kit.extrude(arc(r * 0.66, r * 0.74, sweep(0.76), sweep(1)), { depth: 0.003, bevel: 0 }).translate(0, 0, 0.0205)), "lack-rot"),
    hand,
  ];
}

/** Absperrventil im Wandrohr neben der Tür, das Rad zeigt in den Raum. */
function valve(kit: Kit, y: number): { iron: BufferGeometry; brass: BufferGeometry } {
  const { x, z } = RIGHT, r = PIPE.r, out = z + 0.235, rim = 0.095;
  return {
    iron: kit.merge(kit.place(kit.lathe([[r * 0.9, -0.15], [r * 1.25, -0.13], [r * 1.42, -0.05], [r * 1.42, 0.05], [r * 1.25, 0.13], [r * 0.9, 0.15]], { segments: 20, bevel: 0 }), { at: [x, y, z] }), kit.place(turned([[0, 0], [0.058, 0], [0.058, 0.075], [0.074, 0.08], [0.074, 0.098], [0.03, 0.102], [0.022, 0.15], [0, 0.15]], { segments: 16 }), { at: [x, y, z + 0.06] })),
    brass: kit.merge(kit.tube(kit.ring(rim, 20).map(([dx, dy]): V3 => [x + dx, y + dy, out]), 0.0095, { closed: true, radial: 7 }), ...[20, 80, 140].map((a) => kit.place(kit.bevelBox(rim * 1.95, 0.014, 0.01, { bevel: 0.002, segments: 1, rim: 0 }), { at: [x, y, out], rotate: [0, 0, a] })), kit.place(turned([[0, -0.03], [0.011, -0.03], [0.011, -0.014], [0.022, -0.012], [0.022, 0.014], [0.012, 0.02], [0, 0.02]], { segments: 10 }), { at: [x, y, out] }), hexes([[x - 0.05, y + 0.05, z + 0.16], [x + 0.05, y + 0.05, z + 0.16], [x - 0.05, y - 0.05, z + 0.16], [x + 0.05, y - 0.05, z + 0.16]], 0.01)),
  };
}

export default defineAsset({
  id: "rohre-maschinenraum",
  budget: { triangles: 14000, size: [W, H, 0.783], tolerance: 0.02 },
  build(kit): Object3D {
    kit.ambient({ distance: 0.18, growth: 0.015, ground: false, wall: false });
    const { y, z, r, from, bend } = PIPE, joints: [at: V3, rotate: V3, radius: number][] = [
      ...FLANGES.map((x): [V3, V3, number] => [[x, y, z], ALONG, r]), [[LEFT.x, 2.52, LEFT.z], [0, 0, 0], LEFT.r], [[RIGHT.x, 0.82, RIGHT.z], [0, 0, 0], r], [[RIGHT.x, 2.62, RIGHT.z], [0, 0, 0], r],
    ];
    const rings = joints.map(([at, rotate, radius]) => { const wide = radius * 1.6, f = flange(radius, { bolts: 1, segments: 18, thick: THICK, wide }); return { metal: kit.place(cast(f.rings, { axis: 1, wear: 0.7, tone: 0.1 }), { at, rotate }), bolts: kit.place(heads(kit, (radius * 1.12 + wide) / 2), { at, rotate }) }; });
    const tap = valve(kit, 1.62), wallHook = (x: number, wall: number, py: number, pz: number) => kit.merge(kit.place(sleeve(kit, r, 0.01, 0.045), { at: [x, py, pz] }), kit.place(kit.bevelBox(Math.abs(wall - x), 0.04, 0.012, { bevel: 0 }), { at: [(wall + x) / 2, py, pz] }));
    const run = kit.tube([[RIGHT.x, 0, RIGHT.z], [RIGHT.x, y, RIGHT.z], [RIGHT.x, y, z], [from, y, z], [from, y, 0.012]], r, { bend, bendSegments: 5, radial: 16 });
    // Rohre ohne `cast`: Auf runden Flächen hielte es jede schräge Normale für eine Kante und malte Flecken
    const soot = (g: BufferGeometry) => { const out = kit.paint(g, { tone: 0.05 }); kit.paint(out, { dirt: 0.5, where: ([px, py, pz], n) => Math.max(0, n[1]) * kit.noise(px * 3, py * 3, pz * 3) }); out.userData.painted = true; return out; };
    return kit.group(
      kit.mesh(soot(kit.merge(run, kit.tube([[LEFT.x, 0, LEFT.z], [LEFT.x, H, LEFT.z]], LEFT.r, { radial: 16 }), tap.iron)), "gusseisen"), kit.mesh(own(kit.merge(...rings.map((f) => f.metal))), "gusseisen"),
      // Schellen, Halter und Scheiben als `pivot:`, sonst werfen sie Verdeckungsflecken auf das Rohr
      kit.pivot("halter", [0, 0, 0],
        kit.mesh(cast(kit.merge(...[4.95, 8.95].map((x) => hanger(kit, x)), ...HANGERS.map((x) => eye(kit, x)), wallHook(LEFT.x, 0, 1.3, LEFT.z), wallHook(RIGHT.x, W, 2.1, RIGHT.z),
          // Vor der Stütze umschließt eine breite Schelle Rohr und Knotenblech
          kit.place(sleeve(kit, r, 0.016, 0.15), { at: [COLUMNS[1], y, z], rotate: ALONG }), kit.place(sleeve(kit, r, 0.014, 0.11), { at: [FEED, y, z], rotate: ALONG }),
          kit.place(rosette(kit, r), { at: [from, y, 0.012], rotate: [90, 0, 0] }), kit.place(rosette(kit, r), { at: [RIGHT.x, 0, RIGHT.z] }), kit.place(rosette(kit, LEFT.r), { at: [LEFT.x, 0, LEFT.z] }), kit.place(rosette(kit, LEFT.r), { at: [LEFT.x, H, LEFT.z], rotate: [180, 0, 0] })), { wear: 0.22, tone: 0.18 }), "gusseisen"),
        kit.mesh(kit.merge(...rings.map((f) => f.bolts), hexes([COLUMNS[1], FEED, 4.95, 8.95].flatMap((x): V3[] => [[x - 0.012, y - 0.045, z + r * 0.86 + 0.014], [x + 0.012, y + 0.045, z + r * 0.86 + 0.014]]), 0.009)), "nietenstahl", { castShadow: false })),
      // Stutzen mit Überwurfmutter: Hier geht die Zuleitung der Schaltsäule in die Leitung
      kit.mesh(kit.merge(tap.brass, kit.place(kit.lathe([[0, 0.06], [0.036, 0.06], [0.036, 0.022], [0.03, 0.016], [0.03, -0.012], [0.02, -0.02], [0, -0.02]], { segments: 6, bevel: 0, crease: 20 }), { at: [FEED, y - r - 0.03, z] })), "messing"),
      ...gauge(kit),
    );
  },
});
