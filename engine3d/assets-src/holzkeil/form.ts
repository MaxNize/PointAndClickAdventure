// Der Keil in seiner Form, gemeinsam für den Holzkeil und den mit Tarnlack: abgesägtes Stück einer Zierleiste. Die Rückseite trägt noch ihre zwei
// Kehlen, durch die Mitte geht ein altes Dübelloch. Er liegt, Spitze nach −X, Ursprung unten in der Mitte.
import type { BufferGeometry } from "three";
import type { V2 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

export const LONG = 0.105, HIGH = 0.036, DEEP = 0.042, TIP = 0.004;
/** Höhe der schrägen Seite an der Stelle x */
export const slope = (x: number): number => TIP + ((HIGH - TIP) * (x + LONG / 2)) / LONG;
export function wedge(kit: Kit): BufferGeometry {
  const line: V2[] = [[-LONG / 2, 0], [LONG / 2, 0], [LONG / 2, HIGH], [-LONG / 2, TIP]], body = kit.extrude(line, { depth: DEEP, bevel: 0.0012, segments: 2, rim: 0, center: true });
  const rod = (r: number, at: readonly [number, number, number], rotate: readonly [number, number, number], long: number) => kit.place(kit.lathe([[0, 0], [r, 0], [r, long], [0, long]], { segments: 26, bevel: 0 }), { at, rotate });
  return kit.csg.cut(body, [rod(0.0055, [0.026, 0.012, DEEP / 2 - 0.021], [90, 0, 0], 0.03), rod(0.0035, [LONG / 2 + 0.0012, -0.01, 0.007], [0, 0, 0], 0.06), rod(0.0035, [LONG / 2 + 0.0012, -0.01, -0.006], [0, 0, 0], 0.06)]);
}
