// Spur auf dem Lehrerpult: Auf einem leeren Bogen liegt der Schatten einer Waage, darüber steht nichts. Später steht sie da. Die Platte des
// Pults fällt zur Tafel hin ab, der Bogen liegt vorn auf der Kante und hinten auf einem Buch, deshalb ist er waagerecht.
import type { BufferGeometry } from "three";
import { defineAsset } from "../kit/index.ts";
import type { Kit } from "../kit/types.ts";
import { balance, FRONT } from "./balance.ts";
import { type Field, film, smooth } from "./film.ts";

const SIZE = [0.52, 0.26] as const, REST = -0.0125;
/** Der Schatten steht von der Klasse aus aufrecht: der Fuß vorn, der Balken hinten, etwas schmaler als die Waage, damit er auf den Bogen passt. `v` ist die Höhe an der Waage. */
const FOOT = 0.1, SQUASH = 0.2 / (FRONT.high + 0.03);
const bar = (x: number, v: number, [ax, av]: readonly [number, number], [bx, bv]: readonly [number, number], r: number): number => {
  const ux = bx - ax, uv = (bv - av) * SQUASH, px = x - ax, pv = (v - av) * SQUASH, t = Math.min(1, Math.max(0, (px * ux + pv * uv) / (ux * ux + uv * uv)));
  return r - Math.hypot(px - ux * t, pv - uv * t);
};
const inside: Field = (px, z) => {
  const x = px / 0.86, v = (FOOT - z) / SQUASH, { high, arm, hang, pan, foot } = FRONT, low = high - hang, side = Math.abs(x);
  const dish = Math.min(pan * Math.sqrt(Math.max(0, 1 - ((v - low - 0.02) / 0.028) ** 2)) - Math.abs(side - arm), (low + 0.024 - v) * SQUASH);
  return Math.max(bar(x, v, [0, 0], [0, high + 0.045], 0.0078), bar(x, v, [-foot, 0.004], [foot, 0.004], 0.0082), bar(side, v, [0, high], [arm, high], 0.0112 - 0.026 * side), dish,
    ...[-0.75, 0, 0.75].map((s) => bar(side, v, [arm, high - 0.045], [arm + s * pan, low + 0.02], 0.0029)), bar(side, v, [arm, high], [arm, high - 0.045], 0.0033));
};
function sheet(kit: Kit, shadow: boolean): BufferGeometry {
  const [w, d] = SIZE, corner: Field = (x, z) => Math.max(0, Math.abs(x) / (w / 2) + Math.abs(z) / (d / 2) - 1.45) ** 2;
  const g = film({ size: SIZE, step: 0.0048, high: 0.0006, amount: () => 1, ground: (x, z) => REST + 0.03 * corner(x, z) + 0.0016 * (kit.noise(x * 9, z * 9, 3) - 0.5) - 0.0025 * smooth(0.1, 0.13, z) });
  kit.paint(g, { tone: 0.1, dirt: 0.06 }); kit.paint(g, { dirt: 0.4, where: ([x, , z]) => smooth(0.02, 0, Math.min(w / 2 - Math.abs(x), d / 2 - Math.abs(z))) * kit.noise(x * 30, z * 30, 4) });
  // Vorn scharf, nach hinten weicher, wie jeder Schatten
  if (shadow) kit.paint(g, { tone: -1, dirt: 1, where: ([x, , z]) => { const soft = 0.002 + 0.007 * (FOOT - z); return smooth(-soft, soft, inside(x, z)); } });
  g.userData.painted = true;
  return g;
}

export default defineAsset({
  id: "r01-spur-pult",
  budget: { triangles: 60000, size: [0.62, 0.39, 0.28], tolerance: 0.05 },
  build(kit) {
    kit.ambient({ distance: 0.06, ground: false, detail: 0.05 });
    const book = () => kit.mesh(kit.place(kit.bevelBox(0.34, 0.022, 0.07, { bevel: 0.002, segments: 1, rim: 0 }), { at: [0, REST - 0.0125, -0.085], rotate: [0, 1, 0] }), "leder"), scale = kit.group(...balance(kit));
    scale.position.set(0, REST + 0.0015, -0.005);
    return kit.group(
      kit.part("schatten-am-pult", kit.mesh(sheet(kit, true), "papier"), book()), kit.part("waage-am-pult", kit.mesh(sheet(kit, false), "papier"), book(), scale),
      kit.hotspot("hotspot-spur-pult", kit.place(kit.bevelBox(0.54, 0.06, 0.28, { bevel: 0 }), { at: [0, 0.01, 0] })),
    );
  },
});
