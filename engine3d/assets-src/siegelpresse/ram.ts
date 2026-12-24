// Spindel und Stempel, dazu Wachs und Prägung. Der Stempel hängt an der Kugel der Spindel, seine Gleitschuhe laufen in
// den Nuten der Säulen. Kaputt ist er um diese Kugel gekippt und klemmt in der rechten Nut.
import type { Object3D } from "three";
import type { Kit, V2 } from "../kit/index.ts";
import { DIE, RAM, STRIKE, THREAD, WAX } from "./layout.ts";
import { axle, cast, facetStar, nipples, scallops } from "./parts.ts";

/** Höhe über dem Drehpunkt des Stempels. */
const y = (world: number) => world - RAM.ball;

function spindle(kit: Kit): Object3D {
  const from = 0.036, length = 0.73 - from;
  const thread = kit.screw({ ...THREAD, length, segments: 20, step: 22.5, crest: 0.32, root: 0.36 });
  // Passfedernut über die ganze Länge: Über sie dreht das Kegelrad die Spindel. Zugleich sieht man daran, dass sie dreht.
  const key = kit.csg.cut(thread, kit.place(kit.bevelBox(0.02, 0.0105, length + 0.02, { bevel: 0 }), { at: [THREAD.radius, 0, length / 2] }), { along: "z", crease: 40 });
  kit.paint(key, { wear: 1, where: ([a, b]) => (Math.hypot(a, b) > THREAD.radius - 0.002 ? 1 : 0) });
  kit.paint(key, { dirt: 0.75, where: ([a, b]) => (Math.hypot(a, b) < THREAD.radius - 0.006 ? 1 : 0) });
  key.userData.painted = true;
  const neck = kit.place(kit.lathe([[0, -0.03], [0.03, -0.03], [0.043, -0.012], [0.045, 0.004], [0.034, 0.024], [0.034, 0.05], [0, 0.05]], { segments: 20, bevel: 0 }), { rotate: [90, 0, 0] });
  return axle(kit, "spindel", [0, RAM.ball, 0], [-90, 0, 0], kit.mesh(kit.place(key, { at: [0, 0, from] }), "stahl-blank"), kit.mesh(kit.paint(neck, { wear: 0.9 }), "stahl-blank"));
}

function stamp(kit: Kit): Object3D {
  const { half: h, depth: d, shoe } = RAM, slab = (from: number, to: number, w: number, z: number, round: number) => kit.place(kit.extrude(kit.roundCorners([[-w, y(from)], [w, y(from)], [w * 0.985, y(to)], [-w * 0.985, y(to)]] as V2[], (i) => (i > 1 ? round : 0.004), { segments: 4 }), { depth: z * 2, bevel: 0.009, segments: 2, rim: 0, center: true }), {});
  // Kugelpfanne mit Klemmring, darin steckt das Ende der Spindel
  const socket = kit.lathe([[0.036, 0.02], [0.05, 0.03], [0.062, 0.036], [0.084, 0.036], [0.09, 0.03], [0.09, 0.008], [0.1, 0.004], [0.1, -0.034], [0.036, -0.034]], { segments: 28, bevel: 0 });
  const shoes = [-1, 1].map((s) => kit.place(kit.bevelBox(shoe - h + 0.03, 0.16, 0.066, { bevel: 0.006, rim: 0 }), { at: [(s * (shoe + h - 0.03)) / 2, y(1.404), 0] }));
  const lugs = [-1, 1].map((s) => kit.place(kit.bevelBox(0.06, 0.2, 0.13, { bevel: 0.01, rim: 0 }), { at: [s * (h + 0.018), y(1.404), 0] }));
  // Prägestempel: Trommel aus Messing, unten das Siegelbild vertieft. Vorn bleibt sie rund: Eine ebene Fläche für den Stern
  // stünde im Funkenlicht als helles Rechteck mit harten Kanten da, auf der Rundung läuft der Schein weich aus.
  const { radius: r, bottom, top } = DIE, depth = WAX.relief + 0.002;
  const drum = kit.csg.cut(kit.lathe([[0, y(bottom)], [r, y(bottom)], [r, y(bottom) + 0.014], [r - 0.006, y(bottom) + 0.018], [r - 0.006, y(bottom) + 0.026], [r, y(bottom) + 0.03], [r, y(top) - 0.006], [r - 0.006, y(top)], [0, y(top)]], { segments: 40, bevel: 0 }), [
    kit.place(facetStar(0.055, depth + 0.001, 0.01, 0.004), { at: [0, y(bottom), 0], rotate: [-90, 0, 0] }),
    kit.place(kit.extrude({ outline: scallops(0.081, 16, 0.009, 3), holes: [kit.circle(0.073, 24)] }, { depth: depth + 0.01, bevel: 0 }), { at: [0, y(bottom) - 0.01, 0], rotate: [-90, 0, 0] }),
  ]);
  kit.paint(kit.paintWear(drum, { amount: 0.5 }), { wear: 0.9, where: ([, py]) => (py < y(bottom) + 0.001 ? 1 : 0) });
  const front = d + 0.0085;
  return kit.pivot("stempel", [0, RAM.ball, 0],
    kit.mesh(cast(kit, kit.merge(slab(1.326, 1.536, h, d, 0.042), slab(1.316, 1.33, h - 0.01, d - 0.008, 0.004), slab(1.272, 1.32, h + 0.004, d + 0.007, 0.004), ...lugs), { tone: 0.08, axis: 2 }), "gusseisen"),
    kit.mesh(cast(kit, kit.merge(socket, kit.lathe([[0, y(1.206)], [0.176, y(1.206)], [0.176, y(1.262)], [0.19, y(1.276)], [0, y(1.276)]], { segments: 32, bevel: 0 })), { axis: 1, wear: 0.5 }), "gusseisen"),
    kit.mesh(kit.merge(kit.bevelBox(h * 1.8, 0.006, 0.004, { bevel: 0 })).translate(0, y(1.476), d - 0.0005), "nietenstahl"),
    kit.mesh(kit.paint(kit.merge(...shoes), { wear: 0.6, dirt: 0.35 }), "stahl-blank"),
    kit.mesh(kit.rivets([[-0.228, y(1.398), d - 0.001], [0.228, y(1.398), d - 0.001]], { radius: 0.019, segments: 12 }), "messing"),
    kit.mesh(kit.rivets(kit.ring(0.073, 6, { axis: "y", center: [0, 0.035, 0] }), { radius: 0.0085, up: [0, 1, 0], segments: 6 }), "nietenstahl"),
    kit.mesh(nipples(kit, [-1, 1].map((s) => [[s * (h - 0.02), y(1.3), front], [0, 0, 1]] as const)), "messing"),
    kit.mesh(drum, "messing"),
    // Leuchten nur, wenn die Presse läuft: Stern und erhitzter Rand
    kit.part("stempel-glut",
      kit.mesh(kit.place(facetStar(0.044, 0.009, 0.007), { at: [0, y(bottom) + 0.077, r - 0.001] }), "leuchten-gold", { castShadow: false }),
      kit.mesh(kit.lathe([[r - 0.007, y(bottom) + 0.0185], [r - 0.001, y(bottom) + 0.0185], [r - 0.001, y(bottom) + 0.0255], [r - 0.007, y(bottom) + 0.0255]], { segments: 40, bevel: 0 }), "leuchten-flamme", { castShadow: false })),
  );
}

/** Rohling und Relief. In Ruhe steckt das Relief unter der glatten Oberfläche, der Schlag hebt es heraus. */
function wax(kit: Kit): Object3D[] {
  const { radius: r, top, lift, relief } = WAX, seal = kit.merge(
    kit.place(facetStar(0.052, relief, 0.004, 0.0028), { rotate: [-90, 0, 0] }),
    kit.place(kit.extrude({ outline: scallops(0.0795, 16, 0.0085, 3), holes: [kit.circle(0.0745, 24)] }, { depth: relief + 0.0025, bevel: 0.002, segments: 1, rim: 0 }), { at: [0, -0.004, 0], rotate: [-90, 0, 0] }));
  return [
    kit.pivot("wachs", [0, top, 0], kit.mesh(kit.lathe([[0, -0.03], [r, -0.03], [r, -0.008], [r - 0.004, -0.002], [r - 0.012, 0], [0, 0]], { segments: 36, bevel: 0 }), "wachs")),
    kit.pivot("praegung", [0, STRIKE - lift, 0], kit.mesh(seal, "wachs")),
  ];
}

export const ram = (kit: Kit): Object3D[] => [spindle(kit), stamp(kit), ...wax(kit)];
