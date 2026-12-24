// Ein sechsbeiniges Ding für Tests, in den Maßen eines kleinen Wagens.
import type { WalkerLeg, WalkerSpec } from "./walker.ts";

/** Reihenfolge: links vorn, Mitte, hinten, dann rechts. Der Mittelfuß geht mit den beiden der anderen Seite. */
export const LEGS: WalkerLeg[] = [1, -1].flatMap((side) => [1, 0, -1].map((row): WalkerLeg => {
  const tripod = (side > 0) === (row !== 0) ? 0 : 0.5;
  return {
    hip: [0.86 * side, 1.17, 1.02 * row], arm: [0.16, 0], thigh: 0.56, shin: 0.92, ankle: 0.11, give: 0.04,
    x: (row ? 1.2 : 1.34) * side, z: 1.44 * row + (tripod ? -0.07 : 0.07), phase: tripod + 0.025 * (1 + row),
  };
})).map((leg) => ({ ...leg, hip: [leg.hip[0], leg.hip[1] - 1.2, leg.hip[2]] }));

export const WALKER: WalkerSpec = {
  path: [[-20, 0], [0, 0]], speed: 2.2, accelerate: 0.9, brake: 0.8, stride: 1.64, duty: 0.58, lift: 0.24,
  height: 1.2, kneel: { depth: 0.45, sec: 2.4 }, legs: LEGS,
  swings: [{ at: [0, 0.15, 1.78], hz: 0.95, damping: 0.09, arm: [0, -0.27, 0], max: 34, hangs: true }],
};
/** Sanfter Hang mit Buckeln */
export const HILLS = (x: number, z: number): number => 0.09 * Math.sin(x * 0.55) + 0.05 * Math.sin(z * 0.9 + 1) + 0.02 * Math.sin(x * 2.1);
