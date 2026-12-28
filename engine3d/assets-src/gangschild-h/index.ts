// Schild über Gang H: Oben rechts hat das Brett einen Sprung, darüber klebt ein Pflaster, sorgfältig um die Ecke gezogen.
import type { BufferGeometry } from "three";
import { SIGN, signOf } from "../gangschild-a/sign.ts";
import { sheet } from "../kit/ink.ts";
import type { V2 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

const LONG = 0.17, WIDE = 0.05, TURN = -42, AT = [0.253, 0.122] as const;
/** Streifen mit runden Enden, in der Mitte liegt das Polster darunter. Am Rand der Tafel knickt er nach hinten. */
function strip(kit: Kit, w: number, h: number, lift: number, puff: number): BufferGeometry {
  const a = (TURN * Math.PI) / 180;
  const g = kit.deform(sheet(w, h, 0.0012, 18, 6), (p) => {
    const end = Math.max(0, Math.abs(p.x) - (w / 2 - h / 2)), pad = Math.max(0, 1 - (p.x / 0.03) ** 4) * Math.max(0, 1 - (p.y / (h * 0.42)) ** 4);
    p.y *= Math.sqrt(Math.max(0.02, 1 - (end / (h / 2)) ** 2));
    const x = AT[0] + p.x * Math.cos(a) - p.y * Math.sin(a), y = AT[1] + p.x * Math.sin(a) + p.y * Math.cos(a), past = Math.max(0, x - SIGN.w / 2 - 0.001), above = Math.max(0, y - SIGN.h / 2 - 0.001);
    const fold = kit.noise(p.x * 90, p.y * 30, 2) * 0.0008;
    p.set(x - past, y - above, SIGN.front + lift + p.z + pad * puff + fold - (past + above));
    if (past > 0) p.x += 0.0016; else if (above > 0) p.y += 0.0016;
  });
  g.userData.painted = true;
  return kit.paint(kit.paint(g, { tone: 0.25 }), { dirt: 0.5, tone: -0.35, where: ([x, y]) => Math.max(0, 1 - Math.min(Math.abs(x - SIGN.w / 2), Math.abs(y - SIGN.h / 2)) / 0.012) * 0.6 });
}
/** Kleine Löcher zu beiden Seiten des Polsters */
const holes = (kit: Kit): BufferGeometry[] => [-1, 1].flatMap((s) => [-0.012, 0, 0.012].flatMap((y) => [0.043, 0.054].map((x) => {
  const a = (TURN * Math.PI) / 180, p: V2 = [AT[0] + s * x * Math.cos(a) - y * Math.sin(a), AT[1] + s * x * Math.sin(a) + y * Math.cos(a)];
  return { p, g: kit.place(kit.lathe([[0, 0], [0.0021, 0], [0.0021, 0.0008], [0, 0.0008]], { segments: 7, bevel: 0 }), { at: [p[0], p[1], SIGN.front + 0.0086], rotate: [90, 0, 0] }) };
}))).filter(({ p }) => p[0] < SIGN.w / 2 - 0.004 && p[1] < SIGN.h / 2 - 0.004).map(({ g }) => g);

export default signOf("h", {
  paint(kit, g) {
    // Der Sprung läuft unter dem Pflaster hervor
    kit.paint(g, { tone: -1, dirt: 1, where: ([x, y]) => (x > 0.15 ? Math.max(0, 1 - Math.abs(y - 0.075 - (x - 0.2) * 0.8 - 0.012 * Math.sin(x * 90)) / 0.016) : 0) });
  },
  things: (kit) => ({ papier: [strip(kit, LONG, WIDE, 0.0062, 0.0042)], tafel: holes(kit) }),
});
