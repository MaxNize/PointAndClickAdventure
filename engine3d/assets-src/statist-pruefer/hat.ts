// Hoher runder Hut aus Filz: Wand mit leichter Taille, Wulst an der Oberkante, eingelassener Deckel, umlaufendes Band mit
// übergeschlagenem Ende. Vorn das Zeichen, Ring und vierstrahliger Stern. Er sitzt etwas nach hinten geneigt, wie in der Lieferung.
import type { Vector3 } from "three";
import { Net } from "../kit/figur/mesh.ts";
import { noise3 } from "../kit/figur/random.ts";
import { keyed, mix, smooth, v3, type RGB, type Surface } from "../kit/figur/shape.ts";
import { groove } from "./cut.ts";

const TILT = 0.0945, FOOT = v3(0, 1.7032, -0.0086), WIDE = 0.1192, DEEP = 0.1155, UP = v3(0, Math.cos(TILT), -Math.sin(TILT)), AHEAD = v3(0, Math.sin(TILT), Math.cos(TILT));
const TALL = 0.0722;
/** Punkt am Hut: Winkel von vorn, Höhe über der Unterkante, `out` Meter vor der Wand */
export function hatAt(turn: number, high: number, out = 0): Vector3 {
  const s = Math.sin(turn), c = Math.cos(turn), r = 1 / Math.hypot(s / WIDE, c / DEEP) + out + 0.0007 * noise3(s * 2, high * 22, c * 2);
  return FOOT.clone().addScaledVector(UP, high).addScaledVector(AHEAD, c * r).add(v3(s * r, 0, 0));
}
/** Schnitt von der Innenseite unten über Wand und Kante bis zur Mitte des Deckels: [Strecke, Höhe, vor der Wand] */
const CUT = [[0, 0.014, -0.006], [0.05, 0.002, -0.0052], [0.09, -0.0012, -0.002], [0.13, 0.0006, 0.0012], [0.17, 0.0045, 0.0013], [0.3, 0.02, 0.0006], [0.44, 0.042, -0.0012], [0.58, 0.061, 0.0003], [0.635, 0.0665, 0.0016], [0.665, 0.0702, 0.0014], [0.69, TALL, -0.0008], [0.715, 0.0723, -0.0034], [0.74, 0.0708, -0.0058], [0.76, 0.0702, -0.0084], [0.8, 0.0712, -0.022], [0.9, 0.0732, -0.068], [1, 0.0738, -0.1152]] as const;
const rise = keyed(CUT.map((c) => [c[0], c[1]] as const)), step = keyed(CUT.map((c) => [c[0], c[2]] as const));

export function buildHat(paint: { felt: RGB; band: RGB; sign: RGB }): { felt: Net; band: Net; sign: Net } {
  const felt = new Net("hut", paint.felt), band = new Net("hutband", paint.band), sign = new Net("zeichen", paint.sign);
  // Von außen gesehen läuft v nach unten: Deckelmitte zuerst, zuletzt die Innenseite
  felt.grid(72, 62, (u, v) => { const t = 1 - v; return hatAt(u * Math.PI * 2, rise(t), step(t)); }, { closed: true, wear: (_, v) => 0.4 * smooth(0.05, 0, Math.abs(v - 0.33)) });
  // Wulst an der Kante des Deckels
  felt.tube(96, 7, (t) => hatAt(-t * Math.PI * 2, 0.0692, 0.0017), () => 0.0016, { length: 0.74 });
  const ribbon: Surface = (u, v) => hatAt(u * Math.PI * 2, mix(0.0195, 0.0025, v), 0.0026 + 0.0009 * Math.sin(Math.PI * v) + groove((0.5 - Math.abs(v - 0.5)) * 0.017 - 0.0022) * 0.45);
  band.cloth(84, 8, ribbon, { thick: 0.0016, closed: true, open: "ou" });
  // Ende des Bandes, links schräg abgeschnitten
  band.cloth(12, 6, (u, v) => hatAt(-1.62 + u * mix(0.25, 0.17, v), mix(0.0202, 0.0018, v), 0.0052 - 0.0014 * smooth(0.25, 0, u) + 0.0006 * Math.sin(Math.PI * v)), { thick: 0.0014, open: "ous" });
  emblem(sign);
  return { felt, band, sign };
}
/** Zeichen auf der Stirnseite: schmaler Ring, darin ein Stern mit Grat */
function emblem(net: Net): void {
  const MID = 0.0445, on = (x: number, y: number, out: number) => hatAt(x / DEEP, MID + y, out), R = 0.0172;
  net.tube(56, 6, (t) => { const a = -t * Math.PI * 2; return on(Math.sin(a) * R, Math.cos(a) * R, 0.0016); }, () => 0.00105, { length: 0.12, up: v3(0, 0, 1) });
  const tip = (k: number): readonly [number, number] => { const a = (k * Math.PI) / 4, long = k % 2 ? 0.0036 : k % 4 ? 0.0104 : 0.0139; return [Math.sin(a) * long, Math.cos(a) * long]; };
  const centre = on(0, 0, 0.0042);
  for (let k = 0; k < 8; k++) {
    const [ax, ay] = tip(k), [bx, by] = tip(k + 1), a = on(ax, ay, 0.0012), b = on(bx, by, 0.0012), n = b.clone().sub(centre).cross(a.clone().sub(centre)).normalize(), base = net.count;
    for (const [p, uv] of [[centre, [0, 0]], [b, [bx, by]], [a, [ax, ay]]] as const) net.point(p, n, uv);
    net.index.push(base, base + 1, base + 2);
  }
}
