// Reginas Umhang über bewegten Armen: seine Fläche, seine sechs Bahnen und was darunter steckt. Die Rechnung steht in kit/figur/wrap.ts.
import type { Wrap } from "../kit/figur/wrap.ts";
import { capeSurface } from "./cape.ts";

/** Die Bahnen liegen vorn, über dem Arm und hinten, auf jeder Seite drei. Über 1,294 m, am Kragen, ruht das Tuch. */
export const CAPE: Wrap = {
  chain: "umhang", surface: capeSurface, lanes: [52, 100, 152, 208, 260, 308], z: -0.004,
  falls: [1.294, 1.16], front: { keep: 0.1, from: 34, to: 66 }, sleeve: "hemd", trunk: ["hemd", "mieder"],
};
