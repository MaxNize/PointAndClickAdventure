// Pförtnerluke: ein Eichenrahmen mit kleinem Dach vor der Mauer. Der Laden ist halb zugeschoben, dahinter ist niemand, nur Schlüssel am
// Brett und auf der Bank ein Stück Kernseife. Ursprung: an der Mauer auf Bodenhöhe unter der Mitte der Luke.
import type { BufferGeometry } from "three";
import { cast } from "../kit/fittings.ts";
import { defineAsset, type Kit, type V3 } from "../kit/index.ts";
import { plankOf } from "../lehrsaal-huelle/slab.ts";
import { icicles } from "../tore-laterne/bracket.ts";

/** Lichte Öffnung wie der Klickkörper: Breite, Höhe, Mitte. `front` ist die Vorderseite des Rahmens. */
const OPEN = { w: 0.7, h: 0.8, y: 1.5 } as const, POST = 0.085, FRONT = 0.17, BACK = 0.045, SILL = 1.06, HALF = OPEN.w / 2, LOW = OPEN.y - OPEN.h / 2;
export const HIGH = OPEN.y + OPEN.h / 2;
const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };

/** Pfosten, Sturz mit Kerbschnitt und die Streben unter dem Dach */
function frame(kit: Kit): BufferGeometry[] {
  const post = (s: number) => kit.place(plankOf(kit, POST, OPEN.h + 0.02, FRONT, { bevel: 0.012, rows: 5, hewn: 3 + s, tone: -0.1 }), { at: [s * (HALF + POST / 2), OPEN.y, FRONT / 2] });
  const lintel = kit.place(plankOf(kit, 0.1, OPEN.w + 2 * POST + 0.08, FRONT + 0.02, { bevel: 0.014, rows: 6, hewn: 8, tone: 0.1 }), { at: [0, HIGH + 0.05, FRONT / 2 + 0.01], rotate: [0, 0, -90] });
  const strut = (s: number) => kit.place(kit.extrude([[0, 0], [0.05, 0], [0.1, 0.02], [0.135, 0.05], [0.14, 0.064], [0.035, 0.146], [0, 0.15]], { depth: 0.045, bevel: 0.007, segments: 1, rim: 0 }), { at: [s * 0.4 - 0.0225, HIGH + 0.02, FRONT + 0.005], rotate: [0, -90, 0] });
  return [post(-1), post(1), lintel, ...[-1, 1].map((s) => own(kit.paint(kit.uv(kit.place(strut(s), { at: [s < 0 ? 0 : 0.045, 0, 0] }), "grain", { along: "y" }), { tone: -0.2, wear: 0.25 }))) ].map((g) => own(kit.paint(g, { wear: 0.3, dirt: 0.25, where: ([x, y, z]) => kit.noise(x * 9, y * 4, z * 9, 2) })));
}

/** Pultdach aus drei Reihen gespaltener Schindeln */
function roof(kit: Kit): BufferGeometry[] {
  const roll = kit.rng("schindeln"), out: BufferGeometry[] = [], tilt = 38;
  for (let row = 0; row < 3; row++) for (let x = -0.47; x < 0.46;) {
    const w = Math.min(0.07 + 0.05 * roll(), 0.475 - x), long = 0.19 + 0.02 * roll(), t = 0.055 + row * 0.115;
    if (w > 0.02) out.push(own(kit.paint(kit.uv(kit.place(kit.bevelBox(w - 0.005, long, 0.014, { bevel: 0.003, segments: 1, rim: 0 }), { at: [x + w / 2, HIGH + 0.31 - t * Math.sin((tilt * Math.PI) / 180) + 0.01 * (2 - row) * 0.4, 0.035 + t * Math.cos((tilt * Math.PI) / 180)], rotate: [-(90 - tilt) + 5, 0, 3 * (roll() - 0.5)] }), "grain", { along: "y", offset: [x * 7, row] }), { tone: -0.75 + 0.8 * roll(), dirt: 0.5 * roll(), wear: 0.2 })));
    x += w;
  }
  out.push(own(kit.paint(kit.place(plankOf(kit, 0.045, 0.95, 0.06, { bevel: 0.008, rows: 4, hewn: 5 }), { at: [0, HIGH + 0.325, 0.03], rotate: [0, 0, -90] }), { tone: -0.3 })));
  return out;
}

/** Schiebeladen links: vier Bretter, zwei Eisenbänder, ein Knauf */
function shutter(kit: Kit): { wood: BufferGeometry[]; iron: BufferGeometry[] } {
  const w = 0.385, x0 = -HALF - 0.01, z = 0.122, n = 4, roll = kit.rng("laden");
  const wood = Array.from({ length: n }, (_, i) => own(kit.paint(kit.place(plankOf(kit, w / n - 0.004, OPEN.h - 0.012, 0.024, { bevel: 0.004, rows: 4, tone: -0.45 + 0.6 * roll() }), { at: [x0 + (w * (i + 0.5)) / n, OPEN.y, z + 0.003 * roll()] }), { wear: 0.25, dirt: 0.2 })));
  const band = [-0.25, 0.25].flatMap((d) => [kit.place(kit.bevelBox(w - 0.02, 0.036, 0.008, { bevel: 0.002, segments: 1, rim: 0 }), { at: [x0 + w / 2, OPEN.y + d, z + 0.018] }), kit.rivets([0.05, 0.145, 0.24, 0.335].map((q): V3 => [x0 + q, OPEN.y + d, z + 0.021]), { radius: 0.0075, segments: 7 })]);
  const knob = kit.place(kit.lathe([[0, 0], [0.022, 0], [0.022, 0.005], [0.009, 0.009], [0.009, 0.02], [0.021, 0.03], [0.018, 0.043], [0, 0.048]], { segments: 14, bevel: 0 }), { at: [x0 + w - 0.045, OPEN.y - 0.02, z + 0.012], rotate: [90, 0, 0] });
  // Zwei Schienen, in denen er läuft. Rechts sind sie blank geschoben.
  const rails = [LOW + 0.008, HIGH - 0.008].map((y) => kit.place(kit.bevelBox(OPEN.w, 0.016, 0.04, { bevel: 0.003, segments: 1, rim: 0 }), { at: [0, y, z + 0.004] }));
  return { wood, iron: [...band, knob, ...rails] };
}

/** Ein alter Schlüssel, der Ring oben, der Bart zeigt nach rechts */
const key = (kit: Kit, long: number): BufferGeometry => kit.merge(
  kit.tube(Array.from({ length: 12 }, (_, i): V3 => { const a = (i / 12) * 2 * Math.PI; return [0.017 * Math.cos(a), 0.02 * Math.sin(a) - 0.02, 0]; }), 0.0036, { closed: true, radial: 6 }),
  kit.tube([[0, -0.038, 0], [0, -0.04 - long, 0]], 0.0042, { radial: 6 }), kit.place(kit.bevelBox(0.02, 0.022, 0.005, { bevel: 0.001, segments: 1, rim: 0 }), { at: [0.012, -0.03 - long, 0] }));

/** Was man rechts vom Laden sieht: Rückwand, Schlüsselbrett, Bord mit Buch, Seife auf ihrer Schale */
function inside(kit: Kit) {
  const x = 0.19, wall = own(kit.paint(kit.place(kit.bevelBox(OPEN.w + 0.02, OPEN.h + 0.02, 0.02, { bevel: 0 }), { at: [0, OPEN.y, BACK - 0.01] }), { tone: -1, dirt: 0.8 }));
  const rack = kit.place(plankOf(kit, 0.05, 0.29, 0.014, { bevel: 0.003, rows: 2, tone: 0.5 }), { at: [x, HIGH - 0.13, BACK + 0.007], rotate: [0, 0, -90] }), board = kit.place(plankOf(kit, 0.07, 0.31, 0.02, { bevel: 0.004, rows: 2, tone: 0.3 }), { at: [x, OPEN.y - 0.08, BACK + 0.035], rotate: [90, 0, 90] });
  const keys = [0.07, 0.045, 0.085, 0.055].map((long, i) => kit.place(key(kit, long), { at: [x - 0.105 + i * 0.07, HIGH - 0.135, BACK + 0.026], rotate: [0, 0, (i % 2 ? -1 : 1) * 4] })), hooks = kit.rivets([0, 1, 2, 3].map((i): V3 => [x - 0.105 + i * 0.07, HIGH - 0.13, BACK + 0.014]), { radius: 0.006, height: 0.018, segments: 7 });
  const book = [0.052, 0.04, 0.047].map((h, i) => own(kit.paint(kit.place(kit.bevelBox(0.026, h * 3.2, 0.055, { bevel: 0.003, segments: 1, rim: 0 }), { at: [x - 0.1 + i * 0.031, OPEN.y - 0.069 + h * 1.6, BACK + 0.034], rotate: [0, 0, i === 2 ? -7 : 0] }), { tone: [0.4, -0.3, 0.9][i]!, wear: 0.4 })));
  const top = SILL + 0.045, soap = kit.deform(kit.refine(kit.bevelBox(0.115, 0.05, 0.07, { bevel: 0.014, segments: 3, rim: 0 }), 0.02), (p) => { p.y -= p.y > 0 ? 0.011 * Math.exp(-((p.x / 0.035) ** 2) - (p.z / 0.03) ** 2) : 0; });
  const cake = own(kit.paint(kit.place(soap, { at: [x - 0.01, top + 0.036, 0.13], rotate: [0, -14, 0] }), { tone: 1 }));
  const dish = kit.place(kit.lathe([[0, 0], [0.05, 0], [0.085, 0.012], [0.088, 0.018], [0.08, 0.017], [0.048, 0.007], [0, 0.007]], { segments: 26, bevel: 0 }), { at: [x - 0.01, top, 0.13] });
  return { wall, wood: [rack, board].map(own), metal: [...keys, hooks], book, cake, dish: cast(dish, { wear: 0.5, tone: 0.3 }) };
}

/** Bank aus Stein auf zwei Kragsteinen */
function sill(kit: Kit): BufferGeometry[] {
  const top = kit.place(kit.refine(kit.bevelBox(0.96, 0.085, 0.26, { bevel: 0.014, segments: 2, rim: 0 }), 0.16), { at: [0, SILL, 0.12] }), corbel = (x: number) => kit.place(kit.extrude([[0, 0], [0.05, 0.01], [0.075, 0.05], [0.13, 0.08], [0.18, 0.09], [0.18, 0.15], [0, 0.15]], { depth: 0.1, bevel: 0.01, segments: 1, rim: 0 }), { at: [x + 0.05, SILL - 0.192, 0], rotate: [0, -90, 0] });
  return [top, corbel(-0.33), corbel(0.33)].map((g, i) => own(kit.paint(kit.paint(kit.uv(g, "wall"), { tone: i ? -0.6 : -0.15, wear: 0.2, dirt: 0.3 }), { dirt: 0.6, tone: -0.7, where: ([x, y]) => Math.max(0, kit.noise(x * 6, y * 9, i) - 0.5) * 2 })));
}

export default defineAsset({
  id: "tore-luke",
  budget: { triangles: 14000, size: [0.96, 1.4, 0.34], tolerance: 0.08 },
  build(kit) {
    kit.ambient({ distance: 0.18, ground: false, wall: false });
    const { wood, iron } = shutter(kit), room = inside(kit), small = { castShadow: false };
    const roll = kit.rng("traufe"), ice = icicles(kit, [-0.4, -0.31, -0.26, -0.12, 0.05, 0.2, 0.27, 0.41].map((x) => [[x, HIGH + 0.068, 0.345], 0.03 + 0.075 * roll(), 0.006 + 0.003 * roll()] as const), "luke");
    return kit.group(
      kit.mesh(own(kit.merge(...frame(kit), ...wood, ...room.wood)), "holz"), kit.mesh(own(kit.merge(...roof(kit))), "holz-dunkel"), kit.mesh(own(kit.merge(...sill(kit))), "putz"),
      kit.mesh(cast(kit.merge(...iron), { wear: 0.6, dirt: 0.3 }), "gusseisen"), kit.mesh(kit.merge(...room.metal), "messing", small), kit.mesh(room.wall, "tafel", small), kit.mesh(own(kit.merge(...room.book)), "leder", small),
      kit.mesh(room.cake, "papier", small), kit.mesh(room.dish, "eisen-matt", small), kit.part("luken-eis", kit.mesh(ice, "glas", small)),
      kit.hotspot("hotspot-pfoertnerluke", kit.place(kit.bevelBox(OPEN.w, OPEN.h, 0.06, { bevel: 0 }), { at: [0, OPEN.y, 0.03] })),
    );
  },
});
