// Inschrift über dem Tor: ein liegender Sturzstein mit Rahmen, zwei Zeilen tief gemeißelt, in den Kerben sitzt Reif. In der Nacht liest man
// sie kaum, bei offenem Tor fängt der Reif das Licht vom Boden. Ursprung: Achse des Tors auf Bodenhöhe an der Mauer.
import type { BufferGeometry } from "three";
import { cast } from "../kit/fittings.ts";
import { visible } from "../kit/hidden.ts";
import { defineAsset, type Kit, type V2, type V3 } from "../kit/index.ts";
import { slab } from "../lehrsaal-huelle/slab.ts";

/** Wortlaut wie in `hotspot-inschrift`, auf zwei Zeilen */
export const LINES = ["Wer hinausgeht,", "nimmt nur sich selbst mit."] as const;
const W = 4.1, H = 0.68, Y = 4.95, FACE = 0.09, RIM = 0.075, LETTER = 0.15, LEADING = 1.62, DEEP = 0.022;
const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };
const text = (kit: Kit, weight: number, depth: number, bevel: number) => kit.text7(LINES.join("\n"), { height: LETTER, depth, weight, bevel, leading: LEADING, spacing: 0.27 });
const FOOT = Y + (LETTER * LEADING - LETTER) / 2;

/** Der Stein. Die Kerben sind so tief, dass sie auch ohne Reif einen Schatten haben. */
function stone(kit: Kit): BufferGeometry {
  const block = kit.place(kit.bevelBox(W - 0.06, H - 0.06, 0.12, { bevel: 0.01, segments: 1, rim: 0 }), { at: [0, Y, FACE - 0.06] });
  const g = kit.csg.cut(block, [kit.place(text(kit, 0.16, 0.06, 0), { at: [0, FOOT, FACE - DEEP] })]);
  const near = (z: number) => (z < FACE - 0.003 ? 1 : 0), fine = kit.uv(kit.refine(visible(g, (_, n) => n[2] > -0.5), 0.26), "wall");
  kit.paint(fine, { tone: -0.85, dirt: 0.2 });
  kit.paint(fine, { tone: -0.8, dirt: 0.75, where: ([x, y]) => Math.max(0, kit.noise(x * 1.7, y * 3.2, 5) - 0.42) * 2.2 });
  return own(kit.paint(fine, { tone: -1, dirt: 1, where: ([, , z]) => near(z) }));
}

/** Rahmen aus vier behauenen Leisten auf Stoß, die waagerechten laufen durch */
function frame(kit: Kit): BufferGeometry[] {
  const roll = kit.rng("rahmen"), bar = (w: number, h: number, at: V3) => own(kit.paint(kit.uv(kit.refine(kit.place(slab(kit, w, h, 0.16, { bevel: 0.018, rows: 1 }), { at }), 0.2), "wall", { offset: [at[0], at[1]] }), { tone: -1 + 0.2 * roll(), wear: 0.06, dirt: 0.35 }));
  const third = W / 3, z = FACE + 0.035 - 0.08;
  return [-1, 1].flatMap((s) => [...[-1, 0, 1].map((i) => bar(third - 0.006, RIM, [i * third, Y + (s * (H - RIM)) / 2, z + 0.004 * roll()])), bar(RIM, H - 2 * RIM - 0.006, [(s * (W - RIM)) / 2, Y, z - 0.004])]);
}

/** Reif am Grund der Kerben: ungleich hoch, stellenweise ausgefallen */
function frost(kit: Kit): BufferGeometry {
  const top = visible(text(kit, 0.125, 0.004, 0.001), (_, n) => n[2] > 0.5), g = kit.refine(kit.place(top, { at: [0, FOOT, FACE - DEEP + 0.002] }), 0.11);
  return own(kit.paint(kit.deform(g, (p) => { p.z += 0.0125 - 0.05 * Math.max(0, kit.noise(p.x * 6, p.y * 9, 2) - 0.55); }), { tone: 1 }));
}

/**
 * Schimmer auf dem Reif. Er wächst mit dem Licht im Tor (`glow` an `tor-offen`), bei geschlossenem Tor ist er aus. Er liegt überall über dem
 * Reif: Dellen wie dort ließen ganze Striche darin verschwinden.
 */
const shimmer = (kit: Kit): BufferGeometry => kit.place(visible(text(kit, 0.12, 0.004, 0.001), (_, n) => n[2] > 0.5), { at: [0, FOOT, FACE - DEEP + 0.0165] });

/** Zunehmende und abnehmende Sichel an den Enden, aus demselben Zinn wie die Monde am Rad */
function crescent(kit: Kit, side: 1 | -1): BufferGeometry {
  const r = 0.115, n = 18, limb = Array.from({ length: n + 1 }, (_, i): V2 => { const a = (-90 + (180 * i) / n) * (Math.PI / 180); return [r * Math.cos(a), r * Math.sin(a)]; });
  const shape = [...limb, ...[...limb].reverse().slice(1, -1).map(([x, y]): V2 => [x * 0.45, y])].map(([x, y]): V2 => [-side * x, y]);
  return kit.place(kit.extrude(side < 0 ? shape : shape.reverse(), { depth: 0.016, bevel: 0.005, segments: 2, rim: 0 }), { at: [side * 1.83 + side * 0.04, Y, FACE - 0.002] });
}

/** Eiserne Klammern halten den Stein in der Mauer. */
function clamps(kit: Kit): BufferGeometry {
  const at = [-1.42, 1.42].flatMap((x) => [-1, 1].map((s): [number, number, number] => [x, Y + s * (H / 2 + 0.012), s]));
  return cast(kit.merge(...at.flatMap(([x, y, s]) => [
    kit.place(kit.bevelBox(0.055, 0.2, 0.014, { bevel: 0.004, segments: 1, rim: 0 }), { at: [x, y, FACE + 0.045] }),
    kit.place(kit.bevelBox(0.055, 0.014, 0.13, { bevel: 0.004, segments: 1, rim: 0 }), { at: [x, y + s * 0.095, FACE - 0.015] }),
    kit.rivets([[x, y - s * 0.055, FACE + 0.051]], { radius: 0.014, segments: 8 }),
  ])), { wear: 0.5, dirt: 0.5 });
}

export default defineAsset({
  id: "tore-inschrift",
  budget: { triangles: 24000, size: [W, 0.9, 0.17], tolerance: 0.05 },
  build(kit) {
    kit.ambient({ distance: 0.1, ground: false, wall: false, growth: 0.1 });
    return kit.group(
      kit.mesh(own(kit.merge(stone(kit), ...frame(kit))), "putz"), kit.mesh(clamps(kit), "gusseisen"),
      kit.mesh(own(kit.merge(crescent(kit, -1), crescent(kit, 1))), "eisen-matt", { castShadow: false }),
      kit.part("inschrift-reif", kit.mesh(frost(kit), "eisen-matt", { castShadow: false }), kit.pivot("tore-inschrift-reif", [0, 0, 0], kit.mesh(shimmer(kit), "leuchten-eisen", { castShadow: false }))),
      kit.hotspot("hotspot-inschrift", kit.place(kit.bevelBox(3.6, 0.42, 0.12, { bevel: 0 }), { at: [0, Y, 0.06] })),
    );
  },
});
