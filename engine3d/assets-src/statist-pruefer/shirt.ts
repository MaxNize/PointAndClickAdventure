// Hemd: glatte Hemdbrust mit Knopfleiste, Stehkragen und zwei umgelegte Kragenecken. Dazu die Schärpe: Gürtel in ruhigen Falten und
// der Besatz, der von dort an beiden Kanten hinauf und als Kragen um den Nacken läuft. An seiner Innenkante sitzt die leuchtende Paspel.
import { Matrix4, type Vector3 } from "three";
import { Net } from "../kit/figur/mesh.ts";
import { noise3 } from "../kit/figur/random.ts";
import { keyed, mix, smooth, v3, type RGB, type Surface } from "../kit/figur/shape.ts";
import { BELT, edgeAt, groove, mirrored, onTrunk, outward, oval } from "./cut.ts";
import { button, corners, placed, plate } from "./small.ts";

const NECK_Z = -0.0095;
export function buildShirt(paint: { shirt: RGB; button: RGB }): { shirt: Net; buttons: Net } {
  const shirt = new Net("hemd", paint.shirt), buttons = new Net("hemdknopf", paint.button);
  // Hemdbrust, seitlich unter dem Talar
  const chest: Surface = (u, v) => {
    const y = mix(1.486, 1.162, v), x = (u * 2 - 1) * mix(0.043, 0.056, smooth(0, 0.2, v)), p = onTrunk(v3(x, y, mix(0.036, 0.08, smooth(0, 0.2, v))), -0.0075), off = Math.abs(p.x);
    const placket = 0.0014 * smooth(0.0088, 0.0078, off) + groove(off - 0.0066) * 0.35, pull = 0.0011 * Math.sin(v * 21 + off * 60) * smooth(0.012, 0.03, off);
    return p.addScaledVector(outward(p), placket + pull);
  };
  shirt.grid(40, 46, chest);
  // Sattel: Das Hemd geht unter dem Talar über die Schultern weiter. Ohne ihn sähe man neben dem Kragen durch das Armloch in den Raum.
  shirt.grid(40, 7, (u, v) => { const turn = u * Math.PI * 2, s = Math.sin(turn), c = Math.cos(turn); return onTrunk(v3(mix(0.037, 0.097, v) * s, mix(1.482, 1.41, v), mix(NECK_Z + 0.037 * c, c > 0 ? 0.074 * c : 0.072 * c, v)), -0.0088); }, { closed: true });
  for (const v of [0.2, 0.39, 0.58, 0.77]) { const p = chest(0.5, v), n = outward(p); button(buttons, p, n, 0.0046, 0.0024); }
  // Stehkragen um den Hals, vorn geschlossen
  const ring = (turn: number, y: number, r: number) => v3(Math.sin(turn) * r * 0.98, y, NECK_Z + Math.cos(turn) * r);
  shirt.cloth(44, 6, (u, v) => { const turn = u * Math.PI * 2; return ring(turn, mix(1.4935, 1.458, v) - 0.004 * Math.max(0, Math.cos(turn)) ** 3 * (1 - v), mix(0.0375, 0.0415, v)); }, { thick: 0.0015, closed: true, open: "o" });
  // Boden im Stehkragen bis an den Hals, sonst sähe man von oben hinein
  shirt.grid(24, 1, (u, v) => ring(u * Math.PI * 2, 1.468, mix(0.0165, 0.0392, v)), { closed: true });
  // Umgelegte Ecken: oben am Bruch eng, unten abstehend, die Spitzen laufen nach außen
  const fall: Surface = (u, v) => {
    const long = mix(0.0345, 0.02, smooth(0, 0.75, u)), turn = mix(0.045 + 0.36 * v ** 1.1, 2.35, u), r = mix(0.0392, 0.0512, v ** 0.8) + 0.0035 * Math.sin(Math.PI * Math.min(1, v * 1.3)) * (1 - u), top = 1.4945 - 0.0045 * Math.max(0, Math.cos(turn)) ** 3;
    return ring(turn, top + 0.0012 * Math.sin(Math.PI * smooth(0, 0.25, v)) - long * v, r).addScaledVector(v3(0, 0, 1), 0.004 * v * (1 - u) ** 2);
  };
  for (const at of [fall, mirrored(fall)]) shirt.cloth(22, 9, at, { thick: 0.0015, open: "us" });
  return { shirt, buttons };
}

/** Dienstplakette auf der Brust: gerahmtes Schild mit zwei erhabenen Feldern */
export function buildBadge(paint: { rim: RGB; field: RGB }): Net {
  const net = new Net("plakette", paint.rim), flat = new Net("schild", paint.rim), at = onTrunk(v3(0.0745, 1.3685, 0.06), 0.0016), z = outward(at), x = v3(0, 1, 0).cross(z).normalize(), y = z.clone().cross(x);
  plate(flat, { outline: corners(0.0125, 0.0185, 0.0018, 3), low: 0, high: 0.0015, bevel: 0.0005 });
  for (const up of [0.0041, -0.0041]) { const field = new Net("feld", paint.field); plate(field, { outline: corners(0.0088, 0.0062, 0.001, 2), low: 0.0012, high: 0.0023, bevel: 0.0004 }); placed(flat, field, new Matrix4().makeTranslation(0, up, 0)); }
  placed(net, flat, new Matrix4().makeBasis(x, y, z).setPosition(at));
  return net;
}

/** Weg des Besatzes rechts: 0 Nackenmitte, `TURN` neben dem Hals, 1 am Gürtel */
const TURN = 0.2;
function border(v: number): Vector3 {
  if (v >= TURN) return edgeAt((v - TURN) / (1 - TURN));
  const a = (v / TURN) * (Math.PI / 2);
  return onTrunk(v3(0.0465 * Math.sin(a), 1.4895, -0.012 - 0.036 * Math.cos(a)));
}
type Cross = readonly (readonly [number, number, number])[];
/** Querschnitt [Anteil, seitlich, nach außen]: vorn ein flacher Streifen, im Nacken ein umgelegter Kragen */
const FLAT: Cross = [[0, -0.0012, 0.0012], [0.16, 0.0004, 0.0036], [0.5, 0.0095, 0.0044], [0.86, 0.0178, 0.0038], [1, 0.0196, 0.0022]], STANDING: Cross = [[0, -0.019, 0.0015], [0.22, -0.0265, 0.0042], [0.42, -0.0235, 0.0085], [0.7, -0.008, 0.0118], [1, 0.0075, 0.0122]];
const cross = (list: Cross, k: 1 | 2) => keyed(list.map((c) => [c[0], c[k]] as const)), flat = [cross(FLAT, 1), cross(FLAT, 2)] as const, standing = [cross(STANDING, 1), cross(STANDING, 2)] as const;
function bandAt(u: number, v: number, lift = 0): Vector3 {
  const e = 0.012, p = border(v), way = border(Math.min(1, v + e)).sub(border(Math.max(0, v - e))).normalize(), n = outward(p), side = n.clone().cross(way).normalize(), stand = smooth(0.36, 0.17, v);
  return p.addScaledVector(side, mix(flat[0](u), standing[0](u), stand)).addScaledVector(n, mix(flat[1](u), standing[1](u), stand) + lift + 0.0005 * noise3(v * 14, u * 2, 3));
}
export function buildSash(paint: { sash: RGB; glow: RGB }): { sash: Net; piping: Net } {
  const sash = new Net("schaerpe", paint.sash), piping = new Net("paspel", paint.glow), right: Surface = (u, v) => bandAt(u, v, groove((0.5 - Math.abs(u - 0.5)) * 0.0196 - 0.0032) * 0.4);
  for (const at of [right, mirrored(right)]) sash.cloth(12, 84, at, { thick: 0.0018, open: "s" });
  for (const sign of [1, -1]) piping.tube(96, 6, (t) => { const p = bandAt(mix(0.02, 0.2, smooth(0.36, 0.17, t)), t, 0.0004); return p.setX(p.x * sign); }, () => 0.00115, { length: 0.45 });
  // Gürtel: gelegtes Tuch, drei Falten, die zur linken Seite hin zusammenlaufen
  const belt: Surface = (u, v) => {
    const turn = u * Math.PI * 2, s = Math.sin(turn), c = Math.cos(turn), gather = 0.5 + 0.5 * Math.cos(turn + 1.25), k = v * 3 + 0.3 * Math.sin(turn * 2 + 0.6) + 0.18 * noise3(s * 2.4, 2, c * 2.4), swell = Math.sin(Math.PI * v);
    const out = oval(turn, 0.1045, c > 0 ? 0.0875 : 0.0905) + 0.0032 * Math.abs(Math.sin(k * Math.PI)) ** 0.7 + 0.0026 * swell - 0.0012;
    return v3(s * out, mix(BELT.top + 0.002, BELT.low - 0.002, v) + mix(0.0015, -0.0022, v) * gather + 0.0012 * Math.sin(turn * 2 + 0.8), c * out);
  };
  sash.cloth(110, 18, belt, { thick: 0.002, closed: true, open: "ou" });
  // Schlaufe links vorn, unter der das Ende des Gürtels liegt
  const at = 5.05, loop: Surface = (u, v) => { const p = belt((at + (u - 0.5) * 0.16) / (Math.PI * 2), mix(-0.04, 1.04, v)), n = v3(p.x, 0, p.z).normalize(); return p.setY(mix(BELT.top + 0.0045, BELT.low - 0.0045, v)).addScaledVector(n, 0.0028 * Math.sin(Math.PI * Math.min(1, Math.max(0, v))) ** 0.35 + 0.0005); };
  sash.cloth(8, 12, loop, { thick: 0.0018, open: "ous" });
  return { sash, piping };
}
