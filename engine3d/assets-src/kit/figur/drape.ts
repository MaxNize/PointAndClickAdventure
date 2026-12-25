// Tuch, das auf einem Arm liegt: sucht die Ruhelage eines Stoffs, den wenige Bahnen bewegen. Jede Bahn darf sich drehen und
// verschieben, jeder Punkt des Tuchs hängt an bis zu drei Bahnen und am Rumpf. Gesucht ist die Lage, in der das Tuch über Arm und
// Rumpf bleibt, seine Länge behält und sonst so hängt wie entworfen. Rechnet nur, kennt weder Figur noch Clip.
import { Matrix4, Quaternion, Vector3 } from "three";

/** Glied unter dem Tuch: Strecke von `a` nach `b`, `r` Halbmesser an gleich verteilten Stellen */
export type Limb = { a: Vector3; b: Vector3; r: ArrayLike<number> };
/** Drehung um den Ansatz der Bahn und Verschiebung, von der Ruhe aus */
export type Lay = { turn: Quaternion; shift: Vector3 }[];
export type Hung = readonly (readonly [lane: number, weight: number])[];
export type Cloth = {
  /** Punkte in Ruhe */ points: readonly Vector3[]; /** Bahnen je Punkt, der Rest bis 1 hängt am Rumpf */ hung: readonly Hung[];
  /** Nachbarn, deren Abstand bleiben soll */ edges: readonly (readonly [number, number])[]; /** Ansatz je Bahn */ anchors: readonly Vector3[];
  /** Abstand zum Rumpf, negativ innen. Schreibt die Richtung nach außen in `out` */ trunk: (p: Vector3, out: Vector3) => number;
};
/** Berührung: Ein Punkt des Tuchs, aus drei Ecken gemischt, soll `gap` Meter weiter nach (x, y, z) */
export type Touch = { corners: readonly [number, number, number]; shares: readonly [number, number, number]; x: number; y: number; z: number; gap: number };
/** Wie stark etwas gilt, im Verhältnis zueinander: Fallen in die Ruheform, Dehnen, Stauchen, Arm und Rumpf darunter, Ruhe je Bahn */
export const PULL = { fall: 0.5, stretch: 2.2, press: 0.9, limb: 14, touch: 30, trunk: 8, turn: 0.012, shift: 0.12 };
/** Luft zwischen Arm und Tuch in Metern, größte Drehung je Runde */
export const AIR = 0.008, MOST = 0.35;

/** Abstand von `p` zur Haut eines Glieds, Richtung in `out` */
export function gapTo({ a, b, r }: Limb, p: Vector3, out: Vector3): number {
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, t = Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy + (p.z - a.z) * dz) / (dx * dx + dy * dy + dz * dz)));
  out.set(p.x - a.x - dx * t, p.y - a.y - dy * t, p.z - a.z - dz * t);
  const far = out.length(), last = r.length - 1, x = Math.min(last - 1e-6, t * last), i = Math.floor(x);
  out.divideScalar(far || 1);
  return far - (r[i]! + (r[i + 1]! - r[i]!) * (x - i));
}

/** Löst `H x = g` für symmetrisches `H`, von dem nur die untere Hälfte gefüllt ist (Cholesky) */
function solved(H: Float64Array, g: Float64Array, n: number): Float64Array {
  for (let i = 0; i < n; i++) for (let j = 0; j <= i; j++) {
    let s = H[i * n + j]!;
    for (let k = 0; k < j; k++) s -= H[i * n + k]! * H[j * n + k]!;
    H[i * n + j] = i === j ? Math.sqrt(Math.max(1e-12, s)) : s / H[j * n + j]!;
  }
  for (let i = 0; i < n; i++) { let s = g[i]!; for (let k = 0; k < i; k++) s -= H[i * n + k]! * g[k]!; g[i] = s / H[i * n + i]!; }
  for (let i = n - 1; i >= 0; i--) { let s = g[i]!; for (let k = i + 1; k < n; k++) s -= H[k * n + i]! * g[k]!; g[i] = s / H[i * n + i]!; }
  return g;
}

/** Gleichungen einer Runde: sammelt, was jede Bedingung von den sechs Freiheiten jeder Bahn will. Hier vergeht fast die ganze Zeit,
 *  deshalb nur Zahlenfelder. */
function createSystem(lanes: number) {
  const n = lanes * 6, H = new Float64Array(n * n), g = new Float64Array(n), row = new Float64Array(n), used = new Int32Array(lanes);
  let count = 0;
  const mark = (lane: number): void => { for (let k = 0; k < count; k++) if (used[k] === lane) return; used[count++] = lane; };
  return {
    clear(): void { H.fill(0); g.fill(0); },
    /** Punkt an Bahn `lane`, der sich mit Gewicht `w` in Richtung (x, y, z) bewegt. (a, b, c): sein Hebel, schon mit `w` malgenommen */
    lever(lane: number, w: number, a: number, b: number, c: number, x: number, y: number, z: number): void {
      const i = lane * 6;
      mark(lane);
      row[i]! += b * z - c * y; row[i + 1]! += c * x - a * z; row[i + 2]! += a * y - b * x;
      row[i + 3]! += w * x; row[i + 4]! += w * y; row[i + 5]! += w * z;
    },
    /** Schließt die Zeile ab: `miss` in Metern soll null werden, `pull` sagt, wie stark */
    close(miss: number, pull: number): void {
      const w = pull * pull;
      for (let k = 0; k < count; k++) for (let a = used[k]!, i = a * 6; i < a * 6 + 6; i++) {
        const x = row[i]! * w;
        if (x === 0) continue;
        g[i]! += x * miss;
        for (let m = 0; m < count; m++) { const b = used[m]!; if (b <= a) for (let j = b * 6, h = i * n + j; j < b * 6 + 6; j++, h++) H[h]! += x * row[j]!; }
      }
      for (let k = 0; k < count; k++) row.fill(0, used[k]! * 6, used[k]! * 6 + 6);
      count = 0;
    },
    /** Hält eine einzelne Freiheit fest */
    keep(i: number, miss: number, pull: number): void { H[i * n + i]! += pull * pull; g[i]! += pull * pull * miss; },
    solve: (): Float64Array => solved(H, g, n),
  };
}

/** Punkte des Tuchs als Zahlenfelder: Lage, und je Bahn der Hebel um ihren Ansatz */
function createBody({ points, hung, anchors }: Cloth) {
  const count = points.length, most = 3, at = Float64Array.from(points.flatMap((p) => p.toArray())), home = at.slice(), lane = new Int32Array(count * most), share = new Float64Array(count * most), reach = new Float64Array(count * most * 3), arm = new Float64Array(count * most * 3), held = new Float64Array(count).fill(1), m = new Matrix4();
  hung.forEach((list, i) => list.forEach(([l, w], k) => { const c = i * most + k; lane[c] = l; share[c] = w; held[i]! -= w; points[i]!.clone().sub(anchors[l]!).multiplyScalar(w).toArray(reach, c * 3); }));
  const free = hung.flatMap((_, i) => (held[i]! < 0.999 ? [i] : []));
  return { at, home, free, lane, share, arm, most,
    place(lay: Lay): void {
      const turns = lay.map(({ turn }) => m.makeRotationFromQuaternion(turn).elements.slice()), to = lay.map(({ shift }, l) => shift.clone().add(anchors[l]!));
      for (const i of free) {
        let x = home[i * 3]! * held[i]!, y = home[i * 3 + 1]! * held[i]!, z = home[i * 3 + 2]! * held[i]!;
        for (let c = i * most; c < i * most + most; c++) {
          const w = share[c]!, e = turns[lane[c]!]!, t = to[lane[c]!]!, a = reach[c * 3]!, b = reach[c * 3 + 1]!, d = reach[c * 3 + 2]!, u = e[0]! * a + e[4]! * b + e[8]! * d, v = e[1]! * a + e[5]! * b + e[9]! * d, q = e[2]! * a + e[6]! * b + e[10]! * d;
          arm[c * 3] = u; arm[c * 3 + 1] = v; arm[c * 3 + 2] = q; x += u + t.x * w; y += v + t.y * w; z += q + t.z * w;
        }
        at[i * 3] = x; at[i * 3 + 1] = y; at[i * 3 + 2] = z;
      }
    } };
}

export const atRest = (lanes: number): Lay => Array.from({ length: lanes }, () => ({ turn: new Quaternion(), shift: new Vector3() }));

export type Drape = { /** Sucht von `lay` aus die Ruhelage über den Gliedern. `touch` nennt zu den Punkten des Tuchs, wo der Ärmel anstößt. */ settle(lay: Lay, limbs: readonly Limb[], rounds: number, touch?: (at: Float64Array) => readonly Touch[]): Lay; /** Punkte des Tuchs in dieser Lage, gültig bis zum nächsten Aufruf */ shape(lay: Lay): Float64Array };
export function createDrape(cloth: Cloth): Drape {
  const { points, edges, anchors, trunk } = cloth, system = createSystem(anchors.length), { at, home, free, lane, share, arm, most, place } = createBody(cloth), long = edges.map(([a, b]) => points[a]!.distanceTo(points[b]!)), p = new Vector3(), d = new Vector3(), much = Math.sqrt(points.length);
  const pull = (i: number, x: number, y: number, z: number) => { for (let c = i * most; c < i * most + most; c++) if (share[c]! > 0) system.lever(lane[c]!, share[c]!, arm[c * 3]!, arm[c * 3 + 1]!, arm[c * 3 + 2]!, x, y, z); };
  const keepOff = (i: number, gap: number, strength: number) => { if (gap < 0) { pull(i, d.x, d.y, d.z); system.close(gap, strength); } };
  const weigh = (i: number, limbs: readonly Limb[]) => {
    // Jeder zweite Punkt genügt, um das Tuch fallen zu lassen
    if (i % 2 === 0) for (let k = 0; k < 3; k++) { pull(i, k === 0 ? 1 : 0, k === 1 ? 1 : 0, k === 2 ? 1 : 0); system.close(at[i * 3 + k]! - home[i * 3 + k]!, PULL.fall); }
    p.fromArray(at, i * 3);
    for (const limb of limbs) keepOff(i, gapTo(limb, p, d) - AIR, PULL.limb);
    keepOff(i, trunk(p, d), PULL.trunk);
  };
  const tie = ([a, b]: readonly [number, number], k: number) => {
    const x = at[a * 3]! - at[b * 3]!, y = at[a * 3 + 1]! - at[b * 3 + 1]!, z = at[a * 3 + 2]! - at[b * 3 + 2]!, now = Math.sqrt(x * x + y * y + z * z) || 1, miss = now - long[k]!;
    pull(a, x / now, y / now, z / now); pull(b, -x / now, -y / now, -z / now); system.close(miss, miss > 0 ? PULL.stretch : PULL.press);
  };
  const calm = ({ turn, shift }: Lay[number], l: number) => {
    const s = turn.w < 0 ? -2 : 2;
    [turn.x * s, turn.y * s, turn.z * s, shift.x, shift.y, shift.z].forEach((v, k) => { system.keep(l * 6 + k, v, much * (k < 3 ? PULL.turn : PULL.shift)); });
  };
  const step = (lay: Lay): Lay => {
    const x = system.solve(), f = -Math.min(1, MOST / x.reduce((m, v) => Math.max(m, Math.abs(v)), 1e-9));
    return lay.map(({ turn, shift }, l) => {
      const [a, b, c, e, g, h] = x.subarray(l * 6, l * 6 + 6) as unknown as [number, number, number, number, number, number], axis = new Vector3(a, b, c).multiplyScalar(f), angle = axis.length();
      return { turn: new Quaternion().setFromAxisAngle(axis.divideScalar(angle || 1), angle).multiply(turn).normalize(), shift: new Vector3(e, g, h).multiplyScalar(f).add(shift) };
    });
  };
  const press = ({ corners, shares, x, y, z, gap }: Touch) => { corners.forEach((i, k) => { const w = shares[k]!; pull(i, x * w, y * w, z * w); }); system.close(-gap, PULL.touch); };
  return { shape: (lay) => { place(lay); return at; }, settle(lay, limbs, rounds, touch) {
    let now = lay;
    for (let k = 0; k < rounds; k++) {
      system.clear(); place(now);
      for (const i of free) weigh(i, limbs);
      edges.forEach(tie); now.forEach(calm); touch?.(at).forEach(press);
      now = step(now);
    }
    return now;
  } };
}
