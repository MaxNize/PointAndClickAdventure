// Angaben zur gelieferten Regina, für Tests, die ihre GLB aus `quelle/` messen. Im Spiel hat ihr neues Haar mehr Ketten, als die
// Lieferung Gelenke mitbringt (assets-src/kit/figur/hairFall.ts). Hier gelten deshalb die Werte der Lieferung und ihre eine Kapsel am Rücken.
import type { FigureSpec } from "../../src/world/characterRig.ts";

export const deliveredSpec = (spec: FigureSpec): FigureSpec => (spec.id !== "regina-aurum-zimmerpartnerin" ? spec : {
  ...spec,
  chains: spec.chains.map((c) => (c.name === "hair" ? { name: "hair", stiff: [68, 40], damping: 5, air: 1.1, weight: 0.35, margin: 0 } : c)),
  capsules: [...spec.capsules.filter((c) => c.only !== "hair"), { from: "spine", to: "neck", radius: 0.14, only: "hair" }],
});
