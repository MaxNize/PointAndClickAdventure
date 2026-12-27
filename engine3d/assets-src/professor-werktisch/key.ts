// Der krumm geklebte Schlüssel auf dem Werktisch: fünf Stücke, keines gerade auf dem nächsten, frischer Leim an vier Nähten. Er liegt für
// jede falsche Antwort gleich da, deshalb steckt sein Bart in einem Klumpen Leim und zeigt weder Form noch Kerbe
// (docs/licht-professorenzimmer.md, Regel 4). Liegt entlang X, Mitte im Ursprung, unten bei y = 0.
import type { BufferGeometry } from "three";
import { bead, crack, EVEN, runs, shaft } from "../abgebrochener-schluessel/schaft.ts";
import type { V3 } from "../kit/solid.ts";
import type { Goods } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";

const R = 0.0098, BORE = 0.0055, LONG = [0.05, 0.046, 0.042, 0.047, 0.036];
/** So verdreht sitzt jedes Stück auf dem darunter, in Grad zur Seite und nach oben */
const BENT: readonly (readonly [number, number])[] = [[0, 0], [27, 4], [-41, -7], [36, 6], [-39, -4]];
const edges = LONG.slice(1).map((_, i) => crack(i * 1.9 + 0.4, 0.003));

/** Dreipass als Griff, wie am heilen Schlüssel */
function bow(kit: Kit, y: number): BufferGeometry[] {
  const loops = [90, 210, 330].map((deg) => { const a = (deg * Math.PI) / 180; return kit.tube(kit.circle(0.0185, 28).map(([u, v]): V3 => [u + Math.cos(a) * 0.0232, y + 0.036 + Math.sin(a) * 0.0232 + v, 0]), 0.0055, { closed: true, radial: 10 }); });
  return [...loops, kit.lathe([[0, y - 0.002], [R, y - 0.002], [0.0112, y + 0.004], [0.0066, y + 0.011], [0.0058, y + 0.018], [0, y + 0.018]], { segments: 28, bevel: 0.0006 })];
}
/** Der Bart unter dem Klumpen: nur seine Oberkante schaut heraus */
function lump(kit: Kit): BufferGeometry {
  const { noise } = kit, ball = kit.lathe(Array.from({ length: 13 }, (_, i) => { const a = -Math.PI / 2 + (Math.PI * i) / 12; return [Math.max(0, Math.cos(a)) * 0.017, Math.sin(a) * 0.02] as const; }), { segments: 22, bevel: 0 });
  return kit.deform(ball, (p) => { const k = 0.8 + 0.5 * noise(p.x * 90 + 3, p.y * 90, p.z * 90); p.x = p.x * k * 1.15 + 0.011; p.y = p.y * k + 0.019; p.z *= k * 0.72; });
}
export function crookedKey(kit: Kit): Goods {
  const metal: BufferGeometry[] = [], glue: BufferGeometry[] = []; let at: V3 = [0, 0, 0], side = 0, lift = 0;
  LONG.forEach((long, i) => {
    side += BENT[i]![0]; lift += BENT[i]![1];
    const last = i === LONG.length - 1, put = (g: BufferGeometry) => kit.place(g, { rotate: [lift, 0, side], at });
    metal.push(put(shaft(kit, { from: 0, to: long, radius: R, bore: BORE, low: edges[i - 1] ?? EVEN, high: edges[i] ?? EVEN, rings: i === 2 ? [[long / 2, 0.0142]] : last ? [[long - 0.012, 0.0152]] : [] })));
    if (last) metal.push(...bow(kit, long).map(put));
    else glue.push(put(bead(kit, long, R + 0.0004, edges[i]!, 0.0036, i * 2.3)), ...runs(kit, long, R + 0.0004, edges[i]!, [{ angle: 1.3 + i * 0.5, long: 0.014 + 0.004 * (i % 2), thick: 0.0025 }, { angle: 2.2 - i * 0.3, long: -0.011, thick: 0.0022 }]).map(put));
    if (i === 0) glue.push(put(lump(kit)));
    const a = (side * Math.PI) / 180, b = (lift * Math.PI) / 180;
    at = [at[0] - Math.sin(a) * long, at[1] + Math.cos(a) * Math.cos(b) * long, at[2] + Math.cos(a) * Math.sin(b) * long];
  });
  // Aus dem Stand auf den Tisch gelegt: Y wird X, die Schauseite zeigt nach oben
  const lay = (g: BufferGeometry) => kit.place(kit.place(g, { rotate: [0, 0, -90] }), { rotate: [-90, 0, 0], at: [-0.148, R + 0.0045, 0] });
  // Blanker als das gefundene Stück: Auf dem Tisch ist wenig Licht, altes Messing bliebe schwarz. Kleine Dellen brechen das Spiegelbild der dunklen Decke
  const beaten = kit.deform(lay(kit.merge(metal)), (p) => { p.y += 0.0011 * (kit.noise(p.x * 150, p.y * 150, p.z * 150) - 0.5); p.z += 0.0011 * (kit.noise(p.x * 150, p.y * 150, p.z * 150 + 40) - 0.5); });
  const bright = kit.paint(kit.paint(beaten, { wear: 1, tone: 1 }), { dirt: 0.55, wear: 0.2, where: ([x, y, z]) => Math.max(0, kit.noise(x * 70, y * 70, z * 70) - 0.6) * 2.5 }); bright.userData.painted = true;
  return { messing: [bright], papier: glue.map((g) => kit.paint(lay(g), { tone: 0.75, wear: 0.6 })) };
}
