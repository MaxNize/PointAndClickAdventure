// Gegenstand „Notizbuch“ (K2-R04): das Heft von Reginas Bruder, in weiches Leder gebunden, die Ecken rund vom Tragen. Vorn schaut ein Zettel mit
// seinen Strichen fürs Summen heraus, hinten einer, auf dem er nur noch schreibt. Auf dem Deckel eine Feder. Ursprung unten in der Mitte, Rücken −X.
import type { BufferGeometry } from "three";
import { finer } from "../kit/finer.ts";
import { defineAsset } from "../kit/index.ts";
import { paper, ribbons } from "../kit/paper.ts";
import { scrawl } from "../kit/scrawl.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

const WIDE = 0.108, HIGH = 0.15, HALF = WIDE / 2, DEEP = 0.024, FRONT = DEEP / 2, SKIN = 0.0026;
const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };
const leather = (kit: Kit, g: BufferGeometry, tone: number) => own(kit.paint(kit.paintWear(kit.paint(g, { tone }), { amount: 0.6, dirt: 0.3, radius: 0.009 }), { wear: 0.55, where: ([x, y]) => 0.7 * Math.max(0, 1 - Math.hypot(HALF - x, Math.min(y, HIGH - y)) / 0.026) }));

/** Weicher Deckel: Er wölbt sich über den Seiten, die offenen Ecken rollen sich */
function cover(kit: Kit, side: 1 | -1): BufferGeometry {
  const flat = kit.refine(kit.extrude(kit.roundCorners([[-HALF, 0], [HALF, 0], [HALF, HIGH], [-HALF, HIGH]], 0.012, { segments: 6 }), { depth: SKIN, bevel: 0.0009, segments: 2, rim: 0 }), 0.0105);
  return kit.deform(kit.place(flat, { at: [0, 0, side > 0 ? FRONT - SKIN : -FRONT] }), (p) => {
    const open = Math.max(0, p.x / HALF) * (Math.abs(p.y / HIGH - 0.5) * 2);
    p.z += side * (0.0022 * Math.cos((p.x / HALF) * 1.3) + 0.0075 * open ** 5) - 0.0009 * Math.sin(p.y * 40) * Math.max(0, p.x / HALF);
  });
}
/** Lage des Deckels an einer Stelle, für alles, was auf ihm sitzt */
const lid = (x: number, y: number) => FRONT + 0.0022 * Math.cos((x / HALF) * 1.3) - 0.0009 * Math.sin(y * 40) * Math.max(0, x / HALF);

/** Feder, ins Leder geprägt und einmal vergoldet: Kiel, zwei Reihen Äste, eine Lücke */
function plume(): V2[][] {
  const shaft = (t: number): V2 => [-0.02 + 0.042 * t - 0.007 * Math.sin(t * Math.PI), 0.048 + 0.062 * t], out: V2[][] = [Array.from({ length: 12 }, (_, i) => shaft(i / 11))];
  for (let i = 0; i < 17; i++) for (const s of [1, -1] as const) {
    if (s > 0 && (i === 7 || i === 8)) continue;
    const t = 0.26 + i * 0.043, [x, y] = shaft(t), long = 0.0165 * Math.sin(Math.PI * Math.min(1, (t - 0.16) * 1.12)) + 0.002;
    out.push([[x, y], [x + s * long * 0.62 + 0.002, y + long * (s > 0 ? 0.12 : 0.5)], [x + s * long * 0.86 + 0.004, y + long * (s > 0 ? 0.5 : 0.95)]]);
  }
  return out;
}

export default defineAsset({
  id: "notizbuch-bruder",
  budget: { triangles: 26000, size: [0.12, 0.168, 0.04], tolerance: 0.014 },
  build(kit) {
    kit.ambient({ distance: 0.02, dirt: 0, ground: false, wall: false });
    const arc: V2[] = Array.from({ length: 13 }, (_, i) => { const a = Math.PI / 2 + (Math.PI * i) / 12; return [Math.cos(a) * 0.009, Math.sin(a) * (FRONT + 0.0004)]; });
    const spine = kit.place(kit.extrude([...arc, ...[...arc].reverse().map(([x, z]): V2 => [x * 0.75 + 0.0022, z * 0.8])], { depth: HIGH - 0.002, bevel: 0, rim: 0 }), { at: [-HALF + 0.001, HIGH - 0.001, 0], rotate: [90, 0, 0] });
    const random = kit.rng("lagen"), block = Array.from({ length: 9 }, (_, i) => own(kit.paint(kit.place(kit.bevelBox(WIDE - 0.007 - random() * 0.002, HIGH - 0.008 - random() * 0.002, 0.0018, { bevel: 0 }), { at: [0.0004, HIGH / 2, -FRONT + 0.0038 + i * 0.00205] }), { tone: 0.75 - 0.5 * random(), dirt: 0.1 + 0.25 * random() })));
    const slip = (seed: string, tone: number, turn: number, at: V3, back: boolean, marks: BufferGeometry[]) => {
      const { page, lay } = paper(kit, { wide: 0.07, high: 0.09, seed, tone, torn: { top: 0.003 }, worn: 0.6, step: 0.007 }), put = (g: BufferGeometry) => own(kit.place(g, { at, rotate: [0, 0, turn] }));
      return [put(page), put(lay(marks, back))] as const;
    };
    // Tief, hoch, tief: So notiert er seine Lieder. Die Folge hier ist kein Teil des Rätsels.
    const hum = ribbons([0, 1, 2, 1, 3, 2, 0].map((step, i): V2[] => { const x = -0.029 + i * 0.0086, y = 0.0735 + step * 0.0028; return [[x, y], [x + 0.0028, y + 0.0004], [x + 0.0056, y]]; }), 0.0006);
    const written = [0.056, 0.05].flatMap((wide, i) => scrawl(kit, `spaet-${i}`, wide, 0.0032).map((g) => kit.place(g, { at: [-0.029, 0.0815 - i * 0.0075, 0], scale: [1, 1, 0.2] })));
    const [front, song] = slip("summen", 0.95, -3, [0.006, 0.074, FRONT - 0.0036], false, [hum]), [last, late] = slip("schreiben", 0.6, 4, [-0.008, 0.072, -FRONT + 0.0032], true, written);
    const strap = kit.tube([[-HALF - 0.0095, 0.028, 0], [-HALF - 0.003, 0.028, FRONT + 0.001], [0, 0.0285, lid(0, 0.028) + 0.0008], [HALF, 0.029, FRONT + 0.0012], [HALF + 0.004, 0.029, 0], [HALF, 0.029, -FRONT - 0.0012], [0, 0.0285, -lid(0, 0.028) - 0.0008], [-HALF - 0.003, 0.028, -FRONT - 0.001]] as V3[], 0.0016, { closed: true, bend: 0.004, radial: 8, profile: [[-0.0009, -0.0028], [0.0009, -0.0028], [0.0009, 0.0028], [-0.0009, 0.0028]], normal: [0, 1, 0] });
    const crest = kit.mesh(own(kit.paint(kit.deform(ribbons(plume(), 0.00055), (p) => { p.z += lid(p.x, p.y) + 0.0004; }), { tone: -0.2, dirt: 0.35, wear: 0.3 })), "gold", { castShadow: false });
    return kit.group(
      finer(kit, "einband", 2.6, kit.mesh(own(kit.merge(leather(kit, cover(kit, 1), 0.75), leather(kit, cover(kit, -1), 0.6), leather(kit, spine, 0.5))), "leder"), kit.mesh(own(kit.merge(...block, front, last)), "papier")),
      kit.mesh(own(kit.paint(strap, { tone: 0.25 })), "samt"), kit.pivot("schrift", [0, 0, 0], kit.mesh(kit.merge(song, late), "tafel", { castShadow: false }), crest),
    );
  },
});
