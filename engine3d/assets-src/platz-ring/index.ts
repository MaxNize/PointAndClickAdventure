// Der Ring aus der Nähe: zwei Flügel fassen die Mulde, im Rücken der Klasse steht die Mauer mit dem Tor. Durch die offenen Bögen sieht man
// den Himmel (platz-himmel). Die Mauer im Rücken ist unten geschlossen, damit hinter Gesichtern etwas Dunkles liegt.
import { STOREYS } from "../aussicht-korridor/arenaPlan.ts";
import { defineAsset } from "../kit/index.ts";
import type { Kit } from "../kit/types.ts";
import { BACK, type Bay, clamp, EXIT, GATE, inBay, LEFT, RIGHT, TORCH } from "../platz-huelle/plan.ts";
import { bay } from "./bay.ts";
import { lightUp, solidOf } from "./daylight.ts";
import { days } from "./versions.ts";
import { opening } from "./opening.ts";
import { type Frame, Masonry } from "./masonry.ts";

const DEEP = [2.2, 1.8, 1.4] as const;
function build(kit: Kit, m: Masonry, all: readonly Bay[], name: string): void {
  const roll = kit.rng(name);
  all.forEach((b, i) => STOREYS.forEach((st, k) => {
    const left = clamp(b.stand - k), tall = st.high - st.low, rag = Array.from({ length: 6 }, () => roll()), f: Frame = (u, v, w) => inBay(b, u, v, w);
    if (left < 0.05) return;
    const side = (j: number) => clamp((all[j]?.stand ?? b.stand) - k), top = (u: number) => {
      if (left > 0.97) return st.high + 1;
      const t = (u / b.side + 1) / 2, near = left * 0.6 + 0.4 * (side(i - 1) + (side(i + 1) - side(i - 1)) * t);
      return st.low + clamp(near * tall - 1.9 * rag[Math.min(5, Math.max(0, Math.floor(t * 6)))]!, 0.4, tall);
    };
    const o = opening(b, k), foot = k ? st.low : b.wing ? -4.6 : 0;
    bay(m, f, { ...o, low: st.low, high: st.high, foot, side: b.side, deep: DEEP[k]!, top }, roll);
  }));
}
/** Freistehender Bogen neben der Brüstung: der Weg zurück zur Akademie */
function exit(m: Masonry, roll: () => number): void {
  const f: Frame = (u, v, w) => [EXIT.x + u, v, EXIT.z + w];
  bay(m, f, { low: 0, high: EXIT.tall + 0.4, foot: 0, half: EXIT.half, spring: 1.9, point: 1.3, side: EXIT.side, deep: 2.6, top: () => 99, blind: true }, roll);
  // Links bricht seine Mauer in Stufen ab. Ohne diesen Rest blitzt bei der Ankunft der Himmel als weißer Schlitz neben dem Bogen.
  const wall: Frame = (u, v, w) => f(-EXIT.side - 0.42 - u, v, w);
  for (let row = 0; row < 8; row++) for (let u = 0, end = 1.9 - 0.16 * row - 0.3 * roll(); u < end; ) { const wide = Math.min(0.55 + 0.4 * roll(), end - u); m.block(wall, [u, u + wide - 0.008], [row * 0.52, row * 0.52 + 0.512], { from: -2.2, to: -0.12 - 0.03 * roll(), tone: 0.7 * (roll() - 0.7), dirt: 0.25 * roll() }); u += Math.max(0.06, wide); }
}
/** Gang im Tor. Am Ende steht eine zweite Mauer mit einer kleinen Pforte: So bleibt es hinter den Gesichtern dunkel, und ganz hinten sieht man den Tag. */
function passage(m: Masonry, roll: () => number): void {
  const f: Frame = (u, v, w) => inBay(GATE, u, v, w);
  // Die Steine der Wände stoßen ohne Fuge aneinander: Dahinter steht nichts mehr, durch jeden Spalt schiene der Himmel als heller Strich.
  for (let w = -2.2; w > -7.5; w -= 1.3) for (let v = 0; v < 5.6; v += 0.8) for (const s of [-1, 1]) m.quad([f(s * 2.35, v, w), f(s * 2.35, v, w - 1.3), f(s * 2.35, v + 0.8, w - 1.3), f(s * 2.35, v + 0.8, w)], [s, 0, 0], { tone: 0.6 * (roll() - 0.6) });
  const end: Frame = (u, v, w) => f(u, v, w - 7.45);
  bay(m, end, { low: 0, high: 6.6, foot: 0, half: 0.85, spring: 1.75, point: 1.3, side: 2.5, deep: 0.5, top: () => 99, blind: false }, roll);
  // Zwickel neben dem Schlussstein: Die Lage hält Abstand zu den Keilsteinen, dieser Stein liegt dahinter und schließt ihn.
  m.block(end, [-0.66, 0.66], [2.95, 3.445], { from: -0.44, to: -0.04, tone: -0.1 });
  // Mörtel in der Tiefe der Fugen: Diese Mauer ist nur einen Stein dick, und hinter ihr ist gleich der Himmel.
  for (const [u0, u1, v0, v1] of [[-2.5, -0.9, 0, 2.95], [0.9, 2.5, 0, 2.95], [-2.5, 2.5, 2.95, 6.3]] as const) m.quad([end(u0, v0, -0.46), end(u1, v0, -0.46), end(u1, v1, -0.46), end(u0, v1, -0.46)], [0, 0, -1], { tone: -1, dirt: 0.8 });
  for (let w = -2.2; w > -7.5; w -= 1.3) for (const s of [-1, 1]) m.quad([f(s * 2.4, 5.6, w), f(s * 2.4, 5.6, w - 1.3), f(0, 6.3, w - 1.3), f(0, 6.3, w)], [0, -1, 0], { tone: -0.5 });
  const arm: Frame = (u, v, w) => [TORCH[0] + u, TORCH[1] - 0.12 + v, TORCH[2] + w];
  m.block(arm, [-0.09, 0.5], [-0.3, 0], { from: -0.09, to: 0.09, tone: -0.5 });
}

export default defineAsset({
  id: "platz-ring",
  budget: { triangles: 240000, size: [58, 24, 41], tolerance: 6 },
  build(kit) {
    kit.ambient(false);
    const flanks = new Masonry(), rear = new Masonry(), roll = kit.rng("tor");
    build(kit, flanks, LEFT, "links"); build(kit, flanks, RIGHT, "rechts");
    build(kit, rear, BACK, "ringmauer"); passage(rear, roll);
    const near = new Masonry(), all = [flanks.done(), rear.done()], solid = solidOf(...all), veil = { castShadow: false };
    exit(near, roll);
    const lit = all.map((g) => lightUp(g, solid, kit.noise, { albedo: [0.27, 0.275, 0.345] }));
    return kit.group(
      days(kit, "ring-tag", (hour) => lit.map((g) => kit.mesh(g[hour], "bild", veil))), kit.part("ring-nacht", ...lit.map((g) => kit.mesh(g.nacht, "bild", veil))),
      // Der Bogen neben der Brüstung steht nah bei der Kamera und nimmt das Licht des Raums an.
      kit.mesh(near.done(), "putz", veil),
    );
  },
});
