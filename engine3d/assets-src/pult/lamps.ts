// Lampentafel: Schieferplatte im Gussrahmen, drei Lampen mit Wendel hinter Glas, gefräste Zeichen, Kontrollstreifen.
// Was leuchtet, sind eigene Teile: part:lampe-<name>-schein, -zeichen und -wendel.
import type { BufferGeometry, Object3D } from "three";
import type { Kit, V2, V3 } from "../kit/index.ts";
import { stroke, studs, worn } from "../kit/switchgear.ts";
import { turned } from "../siegelpresse/parts.ts";
import { BOARD, LAMP, SIGN, SIGNS, STATIONS, STRIP } from "./layout.ts";

const PLATE = { w: 1.47, h: 0.64, depth: 0.022 } as const;
const F = BOARD.face, SCREWS: V2[] = [[-1, -1], [1, -1], [1, 1], [-1, 1]];

function board(kit: Kit): Object3D[] {
  const frame = kit.extrude({ outline: kit.rect(BOARD.w, BOARD.h, 0.055, 4), holes: [kit.rect(PLATE.w, PLATE.h, 0.032, 4)] }, { depth: 0.17, bevel: 0.01, segments: 2, rim: 0 });
  const wells = STATIONS.map(({ x }) => kit.place(kit.lathe([[0, 0], [LAMP.radius + 0.004, 0], [LAMP.radius + 0.004, 0.1], [0, 0.1]], { segments: 22, bevel: 0 }), { at: [x, LAMP.y, F - 0.06], rotate: [90, 0, 0] }));
  const slate = kit.csg.cut(kit.place(kit.extrude(kit.rect(PLATE.w + 0.004, PLATE.h + 0.004, 0.03, 4), { depth: PLATE.depth, bevel: 0 }), { at: [0, BOARD.y, F - PLATE.depth] }), [
    ...wells,
    ...STATIONS.map(({ x, lamp }) => kit.place(kit.extrude(stroke(SIGNS[lamp], SIGN.width + 0.004, SIGN.width / 2 + 0.002), { depth: 0.05, bevel: 0 }), { at: [x, SIGN.y, F - 0.011] })),
    ...STATIONS.map(({ x }) => kit.place(kit.extrude(kit.rect(STRIP.w, STRIP.h, STRIP.h / 2 - 0.001, 3), { depth: 0.05, bevel: 0 }), { at: [x, STRIP.y, F - 0.009] })),
  ]);
  // Blendschirm: hält das Licht der Deckenlampe von den Gläsern fern
  const visor = kit.extrude([[-0.75, 0.24], [0.75, 0.24], [0.73, 0.345], [-0.73, 0.345]].map(([x, z]): V2 => [x, z]), { depth: 0.012, bevel: 0.004, segments: 2, rim: 0, round: 0.03 });
  const screws = SCREWS.map(([a, b]): V3 => [a * (PLATE.w / 2 - 0.035), BOARD.y + b * (PLATE.h / 2 - 0.035), F - 0.001]);
  const posts = [-1, 1].map((s) => kit.place(kit.lathe([[0, 1.11], [0.062, 1.11], [0.062, 1.128], [0.05, 1.134], [0.032, 1.17], [0.03, 1.61], [0.05, 1.645], [0.05, 1.66], [0, 1.66]], { segments: 14, bevel: 0 }), { at: [s * 0.665, 0, -0.25] }));
  return [
    kit.mesh(worn(kit.place(frame, { at: [0, BOARD.y, BOARD.back] }), { wear: 1, tone: 0.05 }), "gusseisen"),
    kit.mesh(worn(kit.merge(...posts), { wear: 0.6, axis: 1 }), "gusseisen"),
    kit.mesh(worn(kit.place(visor, { at: [0, BOARD.y + BOARD.h / 2 + 0.034, -0.4], rotate: [94, 0, 0] }), { wear: 1, flats: [[0, 0.997, 0.07]] }), "gusseisen"),
    kit.mesh(kit.paint(slate, { tone: -0.3 }), "tafel"),
    kit.mesh(studs(screws, 0.014), "messing"),
    ...rear(kit),
  ];
}

/** Rückseite: verschraubtes Blech mit Lüftungsschlitzen über den Lampen. */
function rear(kit: Kit): Object3D[] {
  const vents = STATIONS.flatMap(({ x }) => [0, 1, 2, 3].map((i) => kit.rect(0.16, 0.012, 0).map(([u, v]): V2 => [u + x, v + 0.05 + i * 0.032])));
  const sheet = kit.extrude({ outline: kit.rect(1.5, 0.67, 0.03, 3), holes: vents }, { depth: 0.006, bevel: 0 });
  const at = [-0.72, -0.24, 0.24, 0.72].flatMap((x) => [-0.305, 0.305].map((y): V3 => [x, BOARD.y + y, BOARD.back - 0.005]));
  return [kit.mesh(worn(kit.place(sheet, { at: [0, BOARD.y, BOARD.back - 0.004] }), { wear: 0 }), "nietenstahl"), kit.mesh(studs(at, 0.01, [0, 0, -1]), "nietenstahl")];
}

/** Fassung, Glas und Birne, Mitte der Lampe im Ursprung, Schieferfläche bei z = 0. */
function lamp(kit: Kit, at: V3): Object3D[] {
  const r = LAMP.radius, put = (g: BufferGeometry) => kit.place(g, { at });
  const cap = (z: number, k: number): V2[] => Array.from({ length: 5 }, (_, i): V2 => { const t = i / 4; return [t * (r - 0.004) * k, z + 0.052 * k * Math.sqrt(1 - (t * 0.94) ** 2) - 0.018]; });
  const lens = [...cap(0.012, 1), ...cap(0.007, 0.985).reverse()] as V2[];
  const bulb = kit.lathe([[0, 0.092], [0.012, 0.09], [0.028, 0.078], [0.034, 0.06], [0.03, 0.04], [0.017, 0.016], [0.015, 0], [0, 0]], { segments: 12, bevel: 0, crease: 60 });
  return [
    kit.mesh(put(worn(turned(kit, [[r + 0.01, 0.004], [r + 0.01, -0.006], [0.166, -0.006], [0.166, 0.008], [0.158, 0.016], [r + 0.01, 0.016]], 28), { wear: 1, axis: 2 })), "gusseisen"),
    kit.mesh(put(turned(kit, [[r - 0.006, 0.006], [0.144, 0.006], [0.144, 0.018], [0.138, 0.03], [0.128, 0.034], [r - 0.006, 0.03]], 32)), "messing"),
    kit.mesh(studs(kit.ring(0.155, 6, { center: [at[0], at[1], at[2] + 0.015], start: 30 }), 0.0075), "messing"),
    // Rauchglas: Aus ist die Lampe dunkel, an überstrahlt der Spiegel es
    kit.mesh(put(turned(kit, lens, 22)), "glas-rauch", { castShadow: false }),
    kit.mesh(put(kit.place(bulb, { at: [0, -0.036, -0.046], rotate: [28, 0, 0] })), "glas", { castShadow: false }),
    kit.mesh(put(kit.place(kit.lathe([[0, -0.03], [0.02, -0.03], [0.021, -0.012], [0.017, -0.007], [0.021, -0.001], [0.016, 0.01], [0, 0.01]], { segments: 9, bevel: 0 }), { at: [0, -0.036, -0.046], rotate: [28, 0, 0] })), "messing"),
  ];
}

/** Hohlspiegel, der sich mit der Farbe der Lampe füllt. */
const mirror = (kit: Kit, at: V3) => kit.place(turned(kit, [[0, -0.062], [0.05, -0.057], [0.096, -0.032], [0.119, 0.004], [0.121, 0.004], [0.121, -0.066], [0, -0.066]], 24), { at });
/** Wendel als Bogen zwischen zwei Haltern. */
function filament(kit: Kit, at: V3): BufferGeometry {
  const n = 45, coil = Array.from({ length: n + 1 }, (_, i): V3 => { const t = i / n, a = t * 7 * 2 * Math.PI, bow = (t - 0.5) * 0.05; return [bow, 0.052 + 0.012 * Math.sin(t * Math.PI) + Math.sin(a) * 0.0058, Math.cos(a) * 0.0058]; });
  const holders = [-1, 1].map((s) => kit.tube([[s * 0.007, 0, 0], [s * 0.012, 0.03, 0], [s * 0.025, 0.053, 0]], 0.0014, { radial: 4 }));
  return kit.place(kit.merge(kit.tube(coil, 0.0026, { radial: 3 }), ...holders), { at: [at[0], at[1] - 0.036, at[2] - 0.046], rotate: [28, 0, 0] });
}

/** Kupferrohre vom Pult zur Tafel. Sie laufen, wie die Schaltung rechnet: A und B zu UND, B und C zu ODER, C zu NICHT. */
function conduits(kit: Kit): Object3D[] {
  const y0 = 1.11, y1 = 1.66, z = -0.25, runs: V3[][] = [
    [[-0.53, y0, z], [-0.53, y1, z]], [[0.5, y0, z], [0.5, y1, z]], [[0.04, y0, z - 0.02], [0.04, y1, z - 0.02]],
    [[-0.04, y0, z], [-0.04, 1.4, z], [-0.43, 1.4, z], [-0.43, y1, z]], [[0.4, y0, z], [0.4, 1.33, z], [0.13, 1.33, z], [0.13, y1, z]],
  ];
  const ends = runs.flatMap((p) => [p[0], p[p.length - 1]]), collar = (x: number, y: number, cz: number, up: number) => kit.place(kit.lathe([[0, 0], [0.022, 0], [0.022, 0.012], [0.016, 0.02], [0.0125, 0.034], [0, 0.034]], { segments: 6, bevel: 0 }), { at: [x, y, cz], up: [0, up, 0] });
  return [
    kit.mesh(kit.merge(...runs.map((p) => kit.tube(p, 0.011, { bend: 0.05, bendSegments: 4, radial: 7 }))), "kupfer"),
    kit.mesh(kit.merge(...ends.map(([x, y, cz]) => collar(x, y > 1.4 ? 1.652 : 1.119, cz, y > 1.4 ? -1 : 1))), "messing"),
  ];
}

export function lamps(kit: Kit): Object3D[] {
  return [
    ...board(kit), ...conduits(kit),
    ...STATIONS.flatMap(({ x, lamp: name, glow }) => {
      const at: V3 = [x, LAMP.y, F], outline = stroke(SIGNS[name], SIGN.width, SIGN.width / 2), rim = stroke(SIGNS[name], SIGN.width + 0.018, SIGN.width / 2 + 0.009);
      const strip = kit.place(kit.extrude(kit.rect(STRIP.w - 0.004, STRIP.h - 0.004, STRIP.h / 2 - 0.003, 3), { depth: 0.013, bevel: 0.005, segments: 1, rim: 0 }), { at: [x, STRIP.y, F - 0.008] });
      return [
        ...lamp(kit, at),
        // Zeichen: gefräste Rille mit Messingkante, darin Glas
        kit.mesh(kit.place(kit.extrude({ outline: rim, holes: [outline] }, { depth: 0.006, bevel: 0.0018, segments: 1, rim: 0 }), { at: [x, SIGN.y, F - 0.001] }), "messing"),
        kit.mesh(kit.place(kit.extrude({ outline: kit.rect(STRIP.w + 0.016, STRIP.h + 0.016, STRIP.h / 2 + 0.007, 3), holes: [kit.rect(STRIP.w - 0.002, STRIP.h - 0.002, STRIP.h / 2 - 0.002, 3)] }, { depth: 0.007, bevel: 0.002, segments: 1, rim: 0 }), { at: [x, STRIP.y, F - 0.001] }), "messing"),
        kit.part(`lampe-${name}-schein`, kit.mesh(mirror(kit, at), glow, { castShadow: false })),
        kit.part(`lampe-${name}-zeichen`, kit.mesh(kit.merge(kit.place(kit.extrude(outline, { depth: 0.008, bevel: 0.002, segments: 1, rim: 0 }), { at: [x, SIGN.y, F - 0.01] }), strip), glow, { castShadow: false })),
        kit.part(`lampe-${name}-wendel`, kit.mesh(filament(kit, at), glow, { castShadow: false })),
        kit.marker("light", `lampe-${name}`, [x, LAMP.y, F + 0.16], [0, 0, 1]),
      ];
    }),
    kit.marker("anchor", "lampen-blick", [0, LAMP.y, F]),
    kit.hotspot("hotspot-lampen", kit.place(kit.bevelBox(1.68, 0.84, 0.3, { bevel: 0 }), { at: [0, BOARD.y, -0.24] })),
  ];
}
