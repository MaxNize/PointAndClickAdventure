// Das Auge des Professors hinter dem Schlüsselloch: Augapfel, Iris in seiner Seelenfarbe, Lid. Gemalt, denn dort hinten kommt kein Licht an.
import type { BufferGeometry, Object3D } from "three";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

/** Seelenfarbe des Professors, wie in world3d/figuren/creare-creta-professor-alchemie-techniken.json. Kein Licht färbt sie um. */
export const SOUL = "#ff8f6b";
const R = 0.036;
/** Kugelkappe um +Z: `from` und `to` in Grad vom Pol */
const cap = (kit: Kit, r: number, from: number, to: number, segments = 28): BufferGeometry => {
  const n = 6, on = (deg: number, q: number): V2 => [Math.sin((deg * Math.PI) / 180) * q, Math.cos((deg * Math.PI) / 180) * q], line = (q: number) => Array.from({ length: n + 1 }, (_, i) => on(from + ((to - from) * i) / n, q));
  return kit.place(kit.lathe([...line(r - 0.0008).reverse(), ...line(r)].map(([x, y]): V2 => [Math.max(0, x), y]), { segments, bevel: 0 }), { rotate: [90, 0, 0] });
};
/** Gehört in `part:auge`. `at` ist die Mitte des Augapfels. */
export function eye(kit: Kit, at: V3): Object3D[] {
  const paint = (g: BufferGeometry, hex: string) => kit.paintColor(g, hex, { occlusion: 0 }), ball = paint(cap(kit, R, 0, 88, 32), "#8f8a9c");
  kit.paintColor(ball, "#1c1626", { occlusion: 0, where: ([x, y]) => Math.min(1, Math.max(0, (Math.hypot(x, y * 1.15) - 0.016) / 0.019) ** 1.2 + Math.max(0, (y - 0.004) / 0.02)) });
  const iris = paint(cap(kit, R + 0.0014, 0, 27), SOUL), dist = ([x, y]: V3) => Math.hypot(x, y) / (R * 0.454);
  kit.paintColor(iris, "#5a2016", { occlusion: 0, where: (p) => Math.min(1, Math.max(0, dist(p) - 0.78) * 5 + Math.max(0, 0.5 - dist(p)) * 1.2 + 0.35 * Math.max(0, kit.noise(Math.atan2(p[1], p[0]) * 5, 1, 2) - 0.45)) });
  const pupil = paint(cap(kit, R + 0.002, 0, 11.5), "#08060a"), glint = paint(kit.place(cap(kit, 0.0024, 0, 80, 12), { at: [0.0052, 0.0062, R - 0.0004] }), "#f4f6ff");
  // Lider: im Ruhestand liegt das obere über dem Rand der Iris, zum Blinzeln dreht es sich nach unten
  const lid = (turn: number) => { const g = paint(kit.place(cap(kit, R + 0.0048, 0, 90, 32), { rotate: [turn, 0, 0] }), "#0d0912"); return kit.paintColor(g, "#4a3040", { occlusion: 0, where: ([, y, z]) => (turn < 0 ? Math.max(0, 1 - Math.abs(y * 0.9 - 0.0125) / 0.006) : Math.max(0, 1 - Math.abs(y + 0.019) / 0.007)) * (z > 0 ? 0.7 : 0) }); };
  const mesh = (g: BufferGeometry) => kit.mesh(g, "bild", { castShadow: false });
  return [kit.pivot("auge", at, mesh(ball), kit.pivot("blick", [0, 0, 0], mesh(kit.place(kit.merge(iris, pupil, glint), { rotate: [-5, 13, 0] }))), kit.pivot("lid", [0, 0, 0], mesh(lid(-112))), mesh(lid(122)))];
}
