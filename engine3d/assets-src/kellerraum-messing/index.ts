// Verschluss aus Messing: Handrad. Auf allem, was nach oben zeigt, liegt Staub wie Filz, das Metall darunter ist blind.
import type { BufferGeometry } from "three";
import { defineAsset } from "../kit/index.ts";
import { noise } from "../kit/paint.ts";
import type { V2, V3 } from "../kit/solid.ts";
import { own } from "../krankenfluegel-schreibtisch/things.ts";
import { handwheel } from "../kellerraum-verschluesse/handles.ts";
import { AXIS, BODY, drain, FACE, GRIP, handle, inlet, onStem, rosette, target, TILT, uneven } from "../kellerraum-verschluesse/valve.ts";

const R = 0.021, RIM = 0.098;
export default defineAsset({
  id: "kellerraum-messing",
  budget: { triangles: 9000, size: [0.22, 0.47, 0.22], tolerance: 0.06 },
  build(kit) {
    kit.ambient({ distance: 0.1, growth: 0.05, ground: true, wall: false });
    const blind = (g: BufferGeometry) => own(kit.paint(g, { tone: -0.35, wear: 0, dirt: 0.95 }));
    const body = onStem(kit, [[0, -0.036], [0.026, -0.034], [0.033, -0.02], [0.034, 0], [0.033, 0.02], [0.028, 0.034], [0.032, 0.036], [0.032, 0.048], [0.02, 0.054], [0.012, 0.07], [0.0085, 0.072], [0.0085, 0.112], [0, 0.112]], 24);
    // Filz: rund gewölbter Streifen, der auf Rohren und Kranz liegt. `up` ist oben im Bezug des Teils.
    const pad = (wide: number, high: number): V2[] => Array.from({ length: 9 }, (_, i): V2 => { const a = (Math.PI * i) / 8; return [Math.cos(a) * wide, -0.002 + Math.sin(a) * high]; });
    const felt = (g: BufferGeometry, seed: number) => { const out = uneven(g, 0.0026, 70, seed); kit.paint(out, { tone: 0.35, dirt: 0.36 }); kit.paint(out, { dirt: 0.55, where: ([a, b, c]) => noise(a * 40, b * 40, c * 40, seed) }); return own(out); };
    const strip = (path: readonly V3[], wide: number, high: number, normal: V3, seed: number) => felt(kit.tube(path, wide, { profile: pad(wide, high), normal, taper: (t) => 0.35 + 0.75 * Math.sin(Math.PI * Math.min(0.97, Math.max(0.03, t))) ** 0.45, crease: 80 }), seed);
    // Oben auf dem Kranz und auf den Speichen, im Bezug des geneigten Rads zeigt oben nach +Y und etwas nach +Z
    const tilt = (TILT * Math.PI) / 180, up: V3 = [0, Math.cos(tilt), Math.sin(tilt)], arc = (from: number, to: number, r: number, lift: number): V3[] => Array.from({ length: 23 }, (_, i): V3 => { const a = from + ((to - from) * i) / 22; return [Math.cos(a) * r, Math.sin(a) * r + up[1] * lift, up[2] * lift]; });
    const onWheel = [strip(arc(0.12, Math.PI - 0.12, RIM, 0.0065), 0.0125, 0.0078, up, 3), strip(arc(-0.35, -Math.PI + 0.35, RIM, 0.0075), 0.0095, 0.0062, up, 5), felt(kit.place(kit.lathe([[0, -0.004], [0.021, -0.004], [0.019, 0.006], [0.011, 0.011], [0, 0.012]], { segments: 14, bevel: 0 }), { at: [0, 0.012, 0.012], rotate: [32, 0, 0] }), 6)];
    const heap = (at: V3, r: number, high: number, seed: number, rotate: V3 = [0, 0, 0]) => felt(kit.place(kit.lathe([[0, -0.006], [r, -0.006], [r * 0.93, high * 0.4], [r * 0.6, high * 0.85], [0, high]], { segments: 16, bevel: 0, crease: 80 }), { at, rotate }), seed);
    const still = [heap([0, BODY[1] + 0.024, BODY[2] - 0.004], 0.031, 0.017, 7), heap([0, GRIP[1] - 0.026, GRIP[2] - 0.034], 0.0125, 0.02, 8, [20, 0, 0]), strip([[-0.044, BODY[1] + 0.02, FACE + 0.007], [0, BODY[1] + 0.053, FACE + 0.007], [0.044, BODY[1] + 0.02, FACE + 0.007]].flatMap((p, i, all): V3[] => (i ? [[(p[0] + all[i - 1][0]) / 2, (p[1] + all[i - 1][1]) / 2 + 0.007, p[2]], p as unknown as V3] : [p as unknown as V3])), 0.009, 0.009, [0, 1, 0], 9)];
    const ringed = felt(kit.place(kit.lathe([[R - 0.002, 0.012], [R + 0.017, 0.006], [R + 0.016, 0.019], [R + 0.006, 0.027], [R - 0.002, 0.026]], { segments: 20, bevel: 0, crease: 80 }), { at: [0, 0, AXIS] }), 10);
    return kit.group(
      kit.mesh(blind(kit.merge(body, inlet(kit, R), ...drain(kit, R), ...rosette(kit, R, 0.05))), "messing"), kit.mesh(kit.merge(...still, ringed), "stein"),
      handle(kit, "messing", kit.mesh(blind(kit.merge(handwheel(kit))), "messing"), kit.mesh(kit.merge(onWheel), "stein")), target(kit, "messing"),
    );
  },
});
