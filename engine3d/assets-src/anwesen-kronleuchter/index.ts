// Kronleuchter über der Tafel: zwei Reife aus Eisen, sechzig Kerzen in silbernen Tüllen, keine tropft. Die Mitte bleibt vom unteren Reif bis
// über den oberen frei, dort sitzen die Lampen des Raums. Ursprung: 3,4 m über dem Boden, die Rosette endet 1,6 m darüber an der Decke.
import type { BufferGeometry } from "three";
import { candle, candles } from "../anwesen-gedeck/candle.ts";
import { silver } from "../anwesen-gedeck/place.ts";
import { cast } from "../kit/fittings.ts";
import { defineAsset, type Kit } from "../kit/index.ts";
import type { V2, V3 } from "../kit/solid.ts";

/** `y` ist die Mitte des Reifs, `offset` dreht die Kerzen so, dass die vier Stangen bei 45° zwischen zweien sitzen */
export const TIERS = [{ r: 0.7, y: 0.1, count: 36, offset: 0 }, { r: 0.42, y: 0.5, count: 24, offset: 7.5 }] as const;
export const HUB = 1.12, CEILING = 1.6, CANDLE = 0.112;
const RODS = [45, 135, 225, 315], RAD = Math.PI / 180;
const out = (deg: number, r: number, y: number): V3 => [Math.sin(deg * RAD) * r, y, Math.cos(deg * RAD) * r];
export const candleSpots = (): V3[] => TIERS.flatMap(({ r, y, count, offset }) => Array.from({ length: count }, (_, i) => out(offset + (i * 360) / count, r, y + 0.046)));

/** Ein Reif: flaches Band mit zwei Wülsten, dazu ein Silberfaden auf der Außenseite */
function hoop(kit: Kit, { r, y, count }: (typeof TIERS)[number]): { iron: BufferGeometry; line: BufferGeometry } {
  const at = (p: V2[]): V2[] => p.map(([dr, dy]) => [r + dr, y + dy]), turn = (p: V2[], segments: number) => kit.lathe(at(p), { segments, bevel: 0, crease: 40 });
  return {
    iron: turn([[-0.013, -0.027], [0.013, -0.027], [0.0165, -0.022], [0.011, -0.016], [0.011, 0.016], [0.0165, 0.022], [0.013, 0.027], [-0.013, 0.027], [-0.0165, 0.022], [-0.011, 0.016], [-0.011, -0.016], [-0.0165, -0.022]], count * 2),
    line: turn([[0.0105, -0.0045], [0.0135, -0.0025], [0.0135, 0.0025], [0.0105, 0.0045]], count * 2),
  };
}
const socket = (kit: Kit): BufferGeometry => kit.lathe([[0, -0.021], [0.0065, -0.018], [0.009, -0.0135], [0.021, -0.0095], [0.0235, -0.0055], [0.0125, -0.0075], [0.0125, 0.0085], [0.0098, 0.0085], [0.0098, 0], [0, 0]], { segments: 10, bevel: 0, crease: 48 });
/** Stangen: von der Nabe zum oberen Reif, von dort weiter zum unteren, an jedem Reif eine Kugel */
function rods(kit: Kit): BufferGeometry[] {
  const [low, high] = TIERS, rod = (a: V3, b: V3) => kit.tube([a, b], 0.0058, { bend: 0, radial: 7 }), knob = kit.lathe([[0, -0.017], [0.0115, -0.0115], [0.0165, 0], [0.0115, 0.0115], [0, 0.017]], { segments: 10, bevel: 0, crease: 70 });
  return RODS.flatMap((d) => [rod(out(d, 0.034, HUB), out(d, high.r, high.y + 0.034)), rod(out(d, high.r, high.y - 0.03), out(d, low.r, low.y + 0.034)), ...[[high.r, high.y + 0.038], [low.r, low.y + 0.038]].map(([r, y]) => kit.place(knob, { at: out(d, r!, y!) }))]);
}

export default defineAsset({
  id: "anwesen-kronleuchter",
  budget: { triangles: 28000, size: [1.45, 1.53, 1.45], tolerance: 0.02 },
  build(kit) {
    kit.ambient({ growth: 0, distance: 0.08, ground: false, wall: false });
    const hoops = TIERS.map((t) => hoop(kit, t)), spots = candleSpots(), sockets = kit.merge(spots.map((at) => kit.place(socket(kit), { at })));
    const stem = kit.lathe([[0, HUB - 0.085], [0.012, HUB - 0.076], [0.018, HUB - 0.06], [0.01, HUB - 0.044], [0.03, HUB - 0.026], [0.044, HUB - 0.008], [0.044, HUB + 0.008], [0.028, HUB + 0.026], [0.012, HUB + 0.046], [0.011, HUB + 0.2], [0.018, HUB + 0.212], [0.018, HUB + 0.228], [0.011, HUB + 0.24], [0.011, CEILING - 0.05], [0.03, CEILING - 0.042], [0.07, CEILING - 0.02], [0.078, CEILING - 0.006], [0.078, CEILING], [0, CEILING]], { segments: 24, bevel: 0, crease: 44 });
    const [first] = TIERS, click = kit.lathe([[0, 0.06], [first.r + 0.03, 0.06], [first.r + 0.03, 0.3], [0.46, 0.72], [0, 0.72]], { segments: 12, bevel: 0 });
    return kit.group(
      kit.mesh(cast(kit.merge([stem, ...hoops.map((h) => h.iron), ...rods(kit)]), { wear: 0.3, dirt: 0.15 }), "gusseisen"),
      kit.mesh(silver(kit, kit.merge([sockets, ...hoops.map((h) => h.line)]), 0.12, 0.1), "stahl-blank"),
      ...candles(kit, candle(kit, { r: 0.0094, h: CANDLE, around: 8 }), CANDLE, spots, 1.7), kit.hotspot("hotspot-kronleuchter", click),
    );
  },
});
