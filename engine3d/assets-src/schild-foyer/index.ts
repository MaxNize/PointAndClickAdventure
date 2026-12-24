// Museumsschild der Rotunde: dunkle Tafel mit Messingrand, darauf der Grundriss des Rundbaus mit vier Türen, Tor und Brunnen.
// Vorlage: foyer/room.svg, Rechteck bei 1478, 560. Lio liest: „Die Rotunde. Jede Tür ist ein Hotspot mit Ausgang …“
// Die Wand dahinter ist rund (Radius 6 m, 7 mm Stich auf der Breite), das Schild sitzt deshalb auf vier Abstandsbolzen.
import { defineAsset, type Kit, type V2, type V3 } from "../kit/index.ts";
import { cast, starOutline } from "../siegelpresse/parts.ts";
import { letters } from "../schild-dinge/letters.ts";
import { DOORS } from "../foyer-huelle/plan.ts";

const W = 0.56, H = 0.62, Y = 1.61, Z = 0.028;
const RAD = Math.PI / 180;

export default defineAsset({
  id: "schild-foyer",
  budget: { triangles: 2000, size: [W, H, 0.05], tolerance: 0.012 },
  build(kit: Kit) {
    kit.ambient({ growth: 0, distance: 0.08 });
    const front = 0.0075;
    const board = kit.place(kit.extrude(kit.rect(W - 0.008, H - 0.008, 0.024, 3), { depth: 0.016, bevel: 0.003, segments: 1, rim: 0 }), { at: [0, 0, -0.008] });
    const frame = (w: number, h: number, t: number, r: number, depth: number, bevel: number) => kit.extrude({ outline: kit.rect(w, h, r, 3), holes: [kit.rect(w - 2 * t, h - 2 * t, Math.max(0.004, r - t), 3)] }, { depth, bevel, segments: 1, rim: 0 });
    const rim = kit.merge(kit.place(cast(kit, frame(W, H, 0.013, 0.028, 0.025, 0.003), { wear: 0.9 }), { at: [0, 0, -0.0125] }), kit.place(cast(kit, frame(W - 0.066, H - 0.066, 0.005, 0.016, 0.003, 0), { wear: 0.6 }), { at: [0, 0, front] }));
    // Grundriss: Mauerring mit Lücken an Türen und Tor, Kreis des Brunnens, Stern für das Tor
    const plan: V2 = [0, 0.02], R = 0.118, gaps = [...DOORS, 0, 180], arcs: number[][] = gaps.slice().sort((a, b) => a - b).map((g, i, all) => [g + (g === 0 || g === 180 ? 13 : 8), (all[i + 1] ?? all[0] + 360) - ((all[i + 1] ?? 180) % 180 === 0 ? 13 : 8)]);
    const on = (deg: number, r: number): V2 => [plan[0] + Math.sin(deg * RAD) * r, plan[1] + Math.cos(deg * RAD) * r];
    const wall = arcs.map(([a, b]) => { const n = Math.max(2, Math.round((b - a) / 14)), side = (r: number) => Array.from({ length: n + 1 }, (_, i) => on(a + ((b - a) * i) / n, r)); return kit.extrude([...side(R - 0.007).reverse(), ...side(R + 0.007)].reverse(), { depth: 0.004, bevel: 0, rim: 0 }); });
    const doors = DOORS.map((d) => { const [x, y] = on(d, R + 0.028); return kit.place(kit.bevelBox(0.03, 0.013, 0.004, { bevel: 0 }), { at: [x, y, 0.002], rotate: [0, 0, -d] }); });
    const fountain = kit.extrude({ outline: kit.circle(0.027, 14), holes: [kit.circle(0.018, 14)] }, { depth: 0.004, bevel: 0, rim: 0 }), star = kit.extrude(starOutline(0.026), { depth: 0.005, bevel: 0, rim: 0 }), [sx, sy] = on(0, R + 0.03);
    const title = letters(kit, "DIE ROTUNDE", { height: 0.036, depth: 0.004 }), small = [[0.36, -0.178], [0.36, -0.204], [0.24, -0.23]].map(([l, y]) => kit.place(kit.bevelBox(l, 0.0075, 0.003, { bevel: 0 }), { at: [-0.18 + l / 2, y, front + 0.0015] }));
    const flat = kit.merge(...[...wall, ...doors, kit.place(fountain, { at: [plan[0], plan[1] + 0.015, 0] })].map((g) => kit.place(g, { at: [0, 0, front] })), kit.place(title.geometry, { at: [-0.18, 0.214, front], scale: [0.36 / title.width, 1, 1] }), ...small);
    const pegs = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]): V3 => [a * (W / 2 - 0.05), b * (H / 2 - 0.05), 0]);
    const studs = kit.merge(kit.rivets(pegs.map(([x, y]): V3 => [x, y, front]), { radius: 0.0085, segments: 7 }), pegs.map((p) => kit.place(kit.lathe([[0.008, -0.011], [0.008, 0.026], [0, 0.026]], { segments: 6, bevel: 0 }), { at: [p[0], p[1], -0.02], rotate: [90, 0, 0] })));
    const sign = kit.group(kit.mesh(cast(kit, board, { wear: 0.4 }), "holz-dunkel"), kit.mesh(rim, "messing"), kit.mesh(kit.paint(flat, { tone: 0.75 }), "papier"), kit.mesh(kit.paint(kit.place(star, { at: [sx, sy, front] }), { wear: 0.1 }), "gold"), kit.mesh(studs, "messing"));
    sign.position.set(0, Y, Z);
    return kit.group(sign, kit.hotspot("hotspot-schild-foyer", kit.place(kit.bevelBox(0.62, 0.68, 0.1, { bevel: 0 }), { at: [0, Y, 0.05] })), kit.marker("anchor", "schild-foyer", [0, Y, 0.05], [0, 0, 1]));
  },
});
