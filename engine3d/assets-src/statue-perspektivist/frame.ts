// Der leere Rahmen: vier Leisten mit Profil, auf Gehrung. Er steht schräg zur Kamera, damit man ihn als Rahmen liest.
import type { Mesh } from "three";
import type { Kit, V2, V3 } from "../kit/index.ts";

/** Mitte der unteren Leiste, dort greift die Hand. */
export const GRIP: V3 = [0.4, 2.135, 0.14];
/** Drehung um die Hochachse in Grad: Der Rahmen blickt halb zur Kamera, halb zu ihm. */
export const TURN = -48;
const W = 0.5, H = 0.41, BAR = 0.05;

export function frame(kit: Kit): Mesh[] {
  // Profil der Leiste: außen Wulst, dann Kehle, innen Perlstab. x von außen nach innen, y nach vorn
  const profile: V2[] = [[0, 0], [0, 0.016], [0.006, 0.026], [0.015, 0.027], [0.022, 0.019], [0.034, 0.013], [0.039, 0.017], [0.046, 0.017], [BAR, 0.011], [BAR, 0]];
  const bar = (length: number) => {
    const g = kit.extrude(profile, { depth: length, bevel: 0, center: true });
    // Gehrung: innen kürzer
    return kit.deform(kit.place(g, { rotate: [0, 90, 0] }), ([x, y, z]) => { const inner = -z; return [Math.sign(x) * (Math.abs(x) - inner), y, z]; });
  };
  const at = (length: number, turn: number, to: V3) => kit.place(kit.place(bar(length), { rotate: [90, 0, 0] }), { rotate: [0, 0, turn], at: to });
  const bars = [at(W, 0, [0, -H / 2, 0]), at(W, 180, [0, H / 2, 0]), at(H, 90, [W / 2, 0, 0]), at(H, -90, [-W / 2, 0, 0])];
  const corners: V3[] = [-1, 1].flatMap((x) => [-1, 1].map((y): V3 => [x * (W / 2 - 0.025), y * (H / 2 - 0.025), 0.02]));
  const studs = corners.map((c) => kit.place(kit.lathe([[0, 0], [0.017, 0], [0.013, 0.012], [0.007, 0.017], [0, 0.018]], { segments: 10, bevel: 0.002 }), { rotate: [90, 0, 0], at: c }));
  return [...bars, ...studs].map((g) => kit.mesh(kit.paintWear(kit.place(g, { rotate: [0, TURN, 0], at: [GRIP[0], GRIP[1] + H / 2 - 0.02, GRIP[2]] }), { amount: 0.7, dirt: 0.35 }), "kupfer"));
}
