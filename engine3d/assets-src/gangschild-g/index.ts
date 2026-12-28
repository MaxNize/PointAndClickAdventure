// Schild über Gang G: Auf der Oberkante, den Bügeln und in jeder Fuge liegt Staub, seit Jahren. Rechts hängen Flusen herunter.
import type { BufferGeometry } from "three";
import { SIGN, signOf } from "../gangschild-a/sign.ts";
import { strand } from "../kit/cloth.ts";
import { sheet } from "../kit/ink.ts";
import type { V2 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

/** Staubdecke auf der Oberkante: ungleich hoch, an den Rändern weich, vorn hängt sie ein wenig über */
function drift(kit: Kit): BufferGeometry {
  const g = kit.deform(sheet(SIGN.w - 0.004, SIGN.thick + 0.006, 0.001, 36, 4), (p) => {
    const across = Math.max(0, 1 - (p.y / (SIGN.thick / 2 + 0.003)) ** 2), high = 0.004 + 0.014 * kit.noise(p.x * 13, 1, 5) ** 1.5 + 0.004 * kit.noise(p.x * 60, p.y * 60, 5), up = p.z > 0.0005 ? high * across : 0;
    const over = p.y < -SIGN.thick / 2 ? 0.004 + 0.026 * kit.noise(p.x * 21, 3, 5) ** 2 : 0;
    p.set(p.x, SIGN.h / 2 + up - over, -p.y);
  });
  g.userData.painted = true;
  return kit.paint(g, { tone: 0.5 });
}
/** Flusen und ein Faden, an dem die Spinne längst nicht mehr sitzt */
function fluff(kit: Kit): BufferGeometry[] {
  const random = kit.rng("flusen");
  return [-0.21, -0.05, 0.06, 0.17, 0.2, 0.285].map((x, i) => {
    const long = 0.018 + random() * 0.03 + (i > 3 ? 0.02 : 0), z = SIGN.front + 0.003, y = i % 2 ? SIGN.h / 2 + 0.002 : -SIGN.h / 2 + 0.002, g = strand([[x, y, z], [x + 0.003, y - long * 0.5, z + 0.002], [x - 0.004 + random() * 0.01, y - long, z]], { width: 0.0045, segments: 6, sides: 5 });
    g.userData.painted = true;
    return kit.paint(g, { tone: -0.1 });
  });
}

/** Staub, der sich vorn auf den Kanten der Bretter gesammelt hat: unten gerade, oben ausgefranst, stellenweise abgefallen */
const settled = (kit: Kit): BufferGeometry[] => [[0, 0.016], [SIGN.h / 3, 0.008], [(SIGN.h * 2) / 3, 0.007]].flatMap(([y, most], k) => [[-0.3, 0.21], [-0.06, 0.13], [0.12, 0.18]].map(([from, span], i) => {
  const x = from! + 0.05 * kit.noise(i * 3, k * 5, 8) - 0.02, long = span! * (0.6 + 0.35 * kit.noise(i, k, 3)), steps = 18, foot = -SIGN.h / 2 + y! + 0.003;
  const top = Array.from({ length: steps + 1 }, (_, j): V2 => { const t = 1 - j / steps; return [x + t * long, foot + 0.0012 + most! * Math.sin(Math.PI * t) ** 0.4 * (0.15 + 0.85 * kit.noise((x + t * long) * 55, k * 3, 8) ** 1.6)]; });
  const g = kit.paint(kit.place(kit.extrude([[x, foot], [x + long, foot], ...top], { depth: 0.0008, bevel: 0, rim: 0 }), { at: [0, 0, SIGN.front + 0.0016] }), { tone: -0.15, dirt: 0.2 });
  g.userData.painted = true;
  return g;
}));

export default signOf("g", {
  // Staub hält sich an der Unterkante jedes Bretts und legt sich als Schleier über den Rand
  paint(kit, g) {
    kit.paint(g, { dirt: 0.75, tone: 1, where: ([x, y]) => { const edge = Math.max(0, (Math.hypot(x / 0.31, y / 0.18) - 0.75) * 1.6), seam = Math.max(0, 1 - ((y + SIGN.h / 2) % (SIGN.h / 3)) / 0.02) * 0.6; return Math.min(1, (edge + seam) * (0.35 + 0.9 * kit.noise(x * 22, y * 22, 6))); } });
  },
  things: (kit) => ({ putz: [drift(kit), ...fluff(kit), ...settled(kit)] }),
});
