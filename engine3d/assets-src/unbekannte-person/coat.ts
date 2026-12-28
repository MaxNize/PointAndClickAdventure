// Mantel: Vorder- und Rückenteil in einem Zug von der Schulternaht bis zum Saum, vorn übereinandergelegt mit verdeckter Leiste, unten offen.
// Saum mit Dicke und Steppnaht, innen Futter.
import type { Vector3 } from "three";
import type { Net } from "../kit/figur/mesh.ts";
import { noise3 } from "../kit/figur/random.ts";
import { clamp, keyed, mix, smooth, v3, type Surface } from "../kit/figur/shape.ts";
import { armhole, folds, girth, groove, HEM, mirrored, NAPE, onTrunk, outward, PHASE, PIT, RAD, THROAT, TIP, type Side } from "./cut.ts";
import type { Sewing } from "./sewing.ts";

/** Bis zu diesem Anteil der Zeilen reicht das Armloch, darunter laufen Vorder- und Rückenteil bis zum Saum */
const ARM = 0.24;
/** Höhe einer Zeile unter dem Armloch. Am Saum stehen die Zeilen dichter. */
const highAt = (w: number): number => mix(PIT.y, HEM, w + 0.055 * Math.sin(Math.PI * w) * w);
/** Dichter an den Rändern, damit Nähte und Kanten rund sind */
const eased = (u: number, share = 0.3): number => u - (share * Math.sin(2 * Math.PI * u)) / (2 * Math.PI);
/**
 * So weit greift die vordere Kante über die Mitte, in Metern. Oben liegt die Kante genau in der Mitte, die Nachbarbahn darunter. In den
 * Haltungen des Spiels öffnen die Ketten den Schoß, erst dann hängt er richtig: Deshalb ist die Bindehaltung unten weiter geschlossen.
 */
const reach = { over: keyed([[HEM, 0.02], [0.6, 0.02], [0.75, 0.018], [0.9, 0.011], [1, 0.004], [1.1, 0], [1.3, 0]]), under: keyed([[HEM, 0.018], [0.6, 0.02], [0.75, 0.026], [0.9, 0.029], [1, 0.03], [1.1, 0.029], [1.3, 0.028]]) } as const;

/** Legt einen Punkt auf den Rumpf und gibt ihm Falten. `seam` Abstand zur nächsten Naht, `lift` Meter nach außen */
function dressed(guide: Vector3, side: Side, seam: number, lift: number): Vector3 {
  const p = onTrunk(guide), n = outward(p), turn = Math.atan2(p.x, p.z) / RAD, hem = p.y - HEM;
  // Von der Schulter zieht der Stoff in zwei flachen Zügen zur Brust, sonst bleibt der Oberkörper ruhig
  const pull = 0.0019 * smooth(1.315, 1.27, p.y) * smooth(1.13, 1.23, p.y) * smooth(12, 34, turn) * smooth(86, 60, turn) * Math.cos(((p.x - 0.052) + (1.24 - p.y) * 0.24) * 150);
  return p.addScaledVector(n, folds(turn, p.y, side) + pull + groove(seam) + lift + groove(hem - 0.03) * 0.7 + 0.0008 * smooth(0.0315, 0.0285, hem) + 0.0009 * noise3(p.x * 22 + PHASE[side], p.y * 9, p.z * 22));
}
/** Am Hals rollt die Kante nach innen und schließt unter der Kapuze an ihn an, statt als dünner Rand zu stehen. */
const rolled = (p: Vector3, k: number): Vector3 => (k ? p.addScaledVector(v3(p.x, 0, p.z + 0.008).normalize(), -0.009 * k).setY(p.y - 0.0075 * k * k) : p);
/** Die Schulternaht liegt glatt übereinander: Eine Rille stünde dort so steil, dass sie als schwarzer Schlitz läse. */
const LAPPED = 0.01;
/** Am Armloch taucht der Rumpf unter die Kappnaht des Ärmels */
const sunk = (d: number): number => -0.0019 * smooth(0.011, 0.004, d);

/**
 * Unter dem Armloch sind die Spalten nach dem Winkel verteilt, darüber nach dem Zuschnitt. Damit sie ohne Knick ineinander laufen, zieht
 * der obere Teil weich auf die untere Verteilung `at`. `side` ist der Punkt am Armloch, `k` 0 in der Mitte, 1 dort.
 */
function joined(guide: Vector3, at: (y: number) => Vector3, side: Vector3, k: number, w: number): Vector3 {
  const off = v3(side.x - girth(Math.PI / 2, side.y), 0, side.z);
  return guide.lerp(at(guide.y).addScaledVector(off, k * k), smooth(0.3, 1, w));
}

/** Vorderteil: `u` 0 vordere Kante, 1 Seitennaht, oben die Schulternaht. `over` liegt außen, `under` darunter. */
const frontAt = (side: Side): Surface => (a, v) => {
  const u = eased(a), lay = side === "over" ? 0.0028 : -0.0008, from = (y: number) => -reach[side](y) / girth(0, y), hung = (y: number) => { const turn = mix(from(y), Math.PI / 2, u), r = girth(turn, y); return v3(Math.sin(turn) * r, y, Math.cos(turn) * r); };
  // Steppnaht der verdeckten Leiste, von der Halsgrube bis zum Saum
  const stitch = (edge: number) => (side === "over" ? groove(edge - 0.027) * 0.55 : 0);
  if (v < ARM) {
    const w = v / ARM, neck = 0.42, past = reach[side](1.3) * smooth(0.25, neck, w), left = w < neck ? NAPE.clone().lerp(THROAT, w / neck).add(v3(0.007 * Math.sin((Math.PI * w) / neck), 0, 0.011 * Math.sin((Math.PI * w) / neck))) : v3(0, mix(THROAT.y, PIT.y, (w - neck) / (1 - neck)), 0.072);
    left.x -= past;
    const right = armhole(0.25 - 0.5 * w), guide = left.lerp(right, u);
    guide.z += 0.03 * Math.sin(Math.PI * u) * smooth(0, 0.35, w);
    joined(guide, hung, right, u, w);
    const x = onTrunk(guide).x;
    return rolled(dressed(guide, side, w * 0.12 + LAPPED, lay * smooth(0.055, 0.024, x) * smooth(0, 0.15, w) + stitch(x + past) * smooth(neck, 0.6, w) + sunk((1 - u) * 0.085)), smooth(0.097, 0, u) * smooth(neck, 0.8 * neck, w));
  }
  const y = highAt((v - ARM) / (1 - ARM)), start = from(y), turn = mix(start, Math.PI / 2, u), r = girth(turn, y), edge = (turn - start) * r;
  // Die Kante rollt weich nach innen, statt als Brett zu stehen
  const roll = -0.0085 * Math.exp(-((edge / 0.013) ** 2)) * smooth(1.0, 0.66, y) + 0.0028 * Math.exp(-(((edge - 0.03) / 0.016) ** 2)) * smooth(1.0, 0.6, y);
  return dressed(hung(y), side, (Math.PI / 2 - turn) * r, lay * smooth(0.055, 0.024, Math.sin(turn) * r) + roll + stitch(edge) + sunk((1 - u) * 0.085) * smooth(PIT.y - 0.02, PIT.y, y));
};
/** Rückenteil: `u` 0 rechte Seitennaht, 1 linke */
const backAt: Surface = (a, v) => {
  const u = eased(a), x = 1 - 2 * u, sign = Math.sign(x) || 1, off = Math.abs(x), half: Side = x > 0 ? "over" : "under", mirror = (p: Vector3) => p.setX(p.x * sign), turn = Math.PI - (Math.PI / 2) * off, hung = (y: number) => { const r = girth(turn, y); return v3(Math.sin(turn) * r, y, Math.cos(turn) * r); };
  if (v < ARM) {
    const w = v / ARM, side = armhole(0.25 + 0.5 * w), k = NAPE.x / TIP.x, top = off > k ? NAPE.clone().lerp(TIP, (off - k) / (1 - k)) : v3(off * TIP.x, NAPE.y, NAPE.z - 0.032 * Math.sqrt(Math.max(0, 1 - (off / k) ** 2)));
    const guide = v3(side.x * off, side.y, side.z); guide.z -= 0.075 * (1 - off * off) * smooth(0, 0.4, w);
    return mirror(rolled(dressed(joined(top.lerp(guide, smooth(0, 0.5, w)), hung, side, off, w), half, w * 0.12 + LAPPED, sunk((1 - off) * 0.09)), smooth(0.028, 0, v) * smooth(1.15 * k, k, off)));
  }
  const y = highAt((v - ARM) / (1 - ARM));
  return mirror(dressed(hung(y), half, (turn - Math.PI / 2) * girth(turn, y), sunk((1 - off) * 0.09) * smooth(PIT.y - 0.02, PIT.y, y)));
};
/** Felder längs und quer, Dicke des Stoffs */
const ROWS = 104, FRONT = 46, BACK = 84, THICK = 0.0024;

/** Ränder, an denen der Stoff nach innen umgeschlagen ist: Dort läuft die Fläche um die Kante herum und innen ein Stück zurück. */
type Turned = { left?: boolean; right?: boolean };
/** Anteile der Bahn, an denen innen Punkte liegen, von der Kante aus */
const INSIDE = [0.012, 0.05, 0.11], BELOW = [0.006, 0.026, 0.045];
type Stop = { at: number; /** 0 außen, 0,5 genau auf der Kante, 1 innen */ in: number };
const stops = (count: number, first: boolean, last: boolean, inside: readonly number[]): Stop[] => [...(first ? [...inside].reverse().map((at) => ({ at, in: 1 })).concat({ at: 0, in: 0.5 }) : []), ...Array.from({ length: count + 1 }, (_, i) => ({ at: i / count, in: 0 })), ...(last ? [{ at: 1, in: 0.5 }, ...inside.map((at) => ({ at: 1 - at, in: 1 }))] : [])];
/** Richtung der Fläche nach außen */
function facing(at: Surface, u: number, v: number): Vector3 {
  const e = 0.004, a = at(Math.min(1, u + e), v).sub(at(Math.max(0, u - e), v)), b = at(u, Math.min(1, v + e)).sub(at(u, Math.max(0, v - e)));
  return b.cross(a).normalize();
}
function panel(net: Net, cols: number, at: Surface, { left = false, right = false }: Turned): void {
  const us = stops(cols, left, right, INSIDE), vs = stops(ROWS, false, true, BELOW);
  net.grid(us.length - 1, vs.length - 1, (a, b) => {
    const u = us[Math.round(a * (us.length - 1))]!, v = vs[Math.round(b * (vs.length - 1))]!, deep = Math.max(u.in, v.in), p = at(u.at, v.at);
    if (!deep) return p;
    // Auf der Kante selbst steht der Stoff um die halbe Dicke vor
    if (u.in === 0.5) p.add(at(0, v.at).sub(at(0.01, v.at)).normalize().multiplyScalar((u.at ? -1 : 1) * THICK * 0.4));
    if (v.in === 0.5) p.y -= THICK * 0.4;
    return p.addScaledVector(facing(at, u.at, v.at), -THICK * deep);
  });
}
/** Hinter der Seitennaht faltet sich der Schoß im Sitzen unter dem Schenkel zusammen. Dort hängt das Futter freier, sonst käme seine untere Lage durch die obere. */
const spare = (p: Vector3): number => { const turn = Math.abs(Math.atan2(p.x, p.z)) / RAD; return 0.012 * smooth(84, 98, turn) * smooth(146, 128, turn) * smooth(0.6, 0.68, p.y) * smooth(0.94, 0.86, p.y); };
/**
 * Futter unterhalb der Hüfte, weiter oben sieht niemand hinein. Dicht am Stoff liegt es nur an umgeschlagenen Kanten, sonst träte es in den
 * Tälern der Falten nach außen. An der Seitennaht greifen die Bahnen `first` bis `last` übereinander, sonst schiene beim Schritt Licht
 * hindurch. Jenseits der Naht gilt die Richtung der Fläche an der Naht.
 */
function lined(net: Net, cols: number, at: Surface, [first, last]: readonly [number, number], { left = false, right = false }: Turned): void {
  net.grid(cols, 26, (a, w) => { const u = mix(first, last, a), v = mix(0.44, 0.985, w), near = Math.max(0, Math.min(left ? u : 1, right ? 1 - u : 1, (1 - w) * 2)), p = at(u, v); return p.addScaledVector(facing(at, clamp(u, 0.005, 0.995), v), -THICK - 0.0012 - 0.0045 * smooth(0, 0.1, near) - spare(p)); }, { flip: true });
}

/** Boden zwischen Kragen und Hals, sonst sähe man von oben neben dem Hals durch die Figur hindurch */
function closed(net: Net): void {
  net.grid(28, 2, (u, v) => { const a = u * Math.PI * 2, front = 0.5 + 0.5 * Math.cos(a), r = mix(0.041, 0.016, v); return v3(-Math.sin(a) * r, mix(1.337, 1.313, front ** 1.5) - 0.012 * v, -0.004 + 0.003 * front + Math.cos(a) * r); }, { closed: true });
}

export function buildCoat({ cloth, lining, start }: Sewing): void {
  const right = frontAt("over"), left = mirrored(frontAt("under"));
  start("right"); panel(cloth, FRONT, right, { left: true }); lined(lining, 22, right, [0, 1.06], { left: true });
  start("left"); panel(cloth, FRONT, left, { right: true }); lined(lining, 22, left, [-0.06, 1], { right: true });
  start("back"); panel(cloth, BACK, backAt, {}); lined(lining, 40, backAt, [-0.04, 1.04], {}); closed(lining);
}
