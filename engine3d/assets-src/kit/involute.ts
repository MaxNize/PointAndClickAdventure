// Rechnen mit Verzahnungen, ohne three: Zahnumriss, Achsabstand, Zahnversatz. gears.ts macht daraus Körper, die Tests
// prüfen den Eingriff. Winkel in Grad an den Schnittstellen, innen Bogenmaß. Ein Zahn steht in Ruhe auf +X.
import type { V2, V3 } from "./solid.ts";

export type ToothSpec = {
  teeth: number;
  /** Teilkreisdurchmesser = Modul × Zähnezahl. Räder greifen nur bei gleichem Modul und gleichem Eingriffswinkel. */
  module: number;
  /** Eingriffswinkel, Vorgabe 20. 25 ergibt breitere Zahnfüße, gut unter 15 Zähnen. */
  pressure?: number;
  /** Profilverschiebung in Modul. Vorgabe: so wenig, dass kein Unterschnitt entsteht (0 ab 17 Zähnen bei 20 Grad). */
  shift?: number;
  /** Kopfhöhe in Modul, Vorgabe 1. 0,8 bis 0,9 ergibt gedrungene Zähne wie an alten Maschinen, bei beiden Rädern gleich. */
  height?: number;
  /** Flankenspiel je Paar in Modul, jedes Rad gibt die Hälfte. Vorgabe 0,04. */
  backlash?: number;
  /** Teile je Flanke, Vorgabe 4 bis 2, je mehr Zähne, desto gerader die Flanke. Ferne oder verdeckte Räder: 1. */
  flank?: number;
};

const RAD = Math.PI / 180, CLEARANCE = 0.25, ROOT = 1 + CLEARANCE, FILLET = 0.2;
const inv = (a: number) => Math.tan(a) - a;
const polar = (r: number, a: number): V2 => [Math.cos(a) * r, Math.sin(a) * r];
/** Winkel in (−period/2, period/2]. */
export const wrap = (deg: number, period: number) => { const w = deg - period * Math.round(deg / period); return w === -period / 2 ? period / 2 : w; };

export type Tooth = {
  /** Teilkreis, Grundkreis, Kopfkreis, Fußkreis */
  pitch: number; base: number; tip: number; root: number;
  shift: number; alpha: number;
  /** halber Zahnwinkel (rad) beim Radius r */
  half(r: number): number;
};

export function tooth({ teeth, module: m, pressure = 20, shift, height = 1, backlash = 0.04 }: ToothSpec): Tooth {
  if (!Number.isInteger(teeth) || teeth < 6 || !(m > 0)) throw new Error(`gear.spec: ${teeth} Zähne mit Modul ${m} gehen nicht, mindestens 6 ganze Zähne`);
  const alpha = pressure * RAD, least = height - (teeth * Math.sin(alpha) ** 2) / 2, x = shift ?? Math.max(0, least);
  if (x < least - 1e-3) throw new Error(`gear.undercut: ${teeth} Zähne brauchen bei ${pressure} Grad mindestens shift ${least.toFixed(3)}, nicht ${x}`);
  const pitch = (m * teeth) / 2, base = pitch * Math.cos(alpha), tip = pitch + m * (height + x), root = pitch - m * (height + CLEARANCE - x);
  const middle = Math.PI / (2 * teeth) + (2 * x * Math.tan(alpha)) / teeth - (backlash * m) / (4 * pitch) + inv(alpha);
  const half = (r: number) => middle - inv(Math.acos(Math.min(1, base / Math.max(r, base))));
  if (half(tip) * tip < 0.1 * m) throw new Error(`gear.pointed: ${teeth} Zähne mit shift ${x} werden spitz. Weniger Verschiebung oder größerer Eingriffswinkel`);
  return { pitch, base, tip, root, shift: x, alpha, half };
}

/** Umriss gegen den Uhrzeigersinn: je Zahn Fußrundung, Evolvente, Kopf und zurück. */
export function gearOutline(spec: ToothSpec): V2[] {
  const t = tooth(spec), { teeth, module: m, flank = teeth < 20 ? 4 : teeth < 40 ? 3 : 2 } = spec, start = Math.max(t.base, t.root + FILLET * m), out: V2[] = [], side: [r: number, a: number][] = [];
  // Unter dem Grundkreis läuft die Flanke radial weiter, die Rundung liegt ganz im Kopfspiel des Gegenrads.
  const foot = t.half(start), corner = (FILLET * m) / t.root;
  side.push([t.root, foot + corner], [t.root + FILLET * m * 0.3, foot + corner * 0.3]);
  if (start > t.root + FILLET * m * 1.05) side.push([t.root + FILLET * m, foot]);
  const from = Math.sqrt(start ** 2 - t.base ** 2), to = Math.sqrt(t.tip ** 2 - t.base ** 2);
  for (let i = 0; i <= flank; i++) { const r = Math.hypot(t.base, from + ((to - from) * i) / flank); side.push([r, t.half(r)]); }
  const gap = Math.PI / teeth - foot - corner;
  for (let k = 0; k < teeth; k++) {
    const c = (k / teeth) * 2 * Math.PI;
    for (const [r, a] of side) out.push(polar(r, c - a));
    for (const [r, a] of [...side].reverse()) out.push(polar(r, c + a));
    if (gap * t.root > 0.35 * m) out.push(polar(t.root, c + Math.PI / teeth)); // breite Lücke: Fußkreis bleibt rund
  }
  return out;
}

export type GearPair = {
  /** Achsabstand in Metern und Lage von b, wenn a im Ursprung steht. */
  distance: number; at: V2;
  /** Um so viel Grad ist b in Ruhe gedreht, damit seine Lücke auf dem Zahn von a sitzt. */
  turn: number;
  /** Drehung von b je Drehung von a, direkt für `geared.ratio`. */
  ratio: number;
  /** Überdeckung: So viele Zahnpaare greifen im Mittel. Unter 1 gäbe es Lücken im Eingriff. */
  contact: number;
};

/** Stellt Rad b an Rad a. `angle`: Richtung von a nach b, `turn`: eigene Drehung von a in Ruhe. */
export function gearPair(a: ToothSpec, b: ToothSpec, { angle = 0, turn = 0 } = {}): GearPair {
  const p = a.pressure ?? 20;
  if (a.module !== b.module || p !== (b.pressure ?? 20) || (a.height ?? 1) !== (b.height ?? 1)) throw new Error("gear.mismatch: Modul, Eingriffswinkel und Kopfhöhe müssen gleich sein");
  const ta = tooth(a), tb = tooth(b), sum = a.teeth + b.teeth, want = inv(ta.alpha) + (2 * (ta.shift + tb.shift) * Math.tan(ta.alpha)) / sum;
  let w = ta.alpha;
  for (let i = 0; i < 30; i++) w -= (inv(w) - want) / Math.tan(w) ** 2;
  const distance = (ta.base + tb.base) / Math.cos(w), line = distance * Math.sin(w), reach = (t: Tooth) => Math.sqrt(t.tip ** 2 - t.base ** 2);
  for (const [t, n] of [[ta, b.teeth], [tb, a.teeth]] as const) if (reach(t) > line * 1.0001) throw new Error(`gear.interference: Der Zahnkopf gräbt sich in den Fuß des Rads mit ${n} Zähnen. Mehr Zähne, größerer Eingriffswinkel oder shift nur am kleinen Rad`);
  const contact = (reach(ta) + reach(tb) - line) / (Math.PI * a.module * Math.cos(ta.alpha)), at = polar(distance, angle * RAD);
  if (contact < 1) throw new Error(`gear.contact: Überdeckung ${contact.toFixed(2)}, die Zähne verlieren sich`);
  return { distance, at, turn: wrap(angle + 180 - (turn - angle) * (a.teeth / b.teeth) - 180 / b.teeth, 360 / b.teeth), ratio: -a.teeth / b.teeth, contact };
}

// Kegelräder: Alles läuft auf Strahlen durch den Schnittpunkt der Achsen, deshalb genügt ein Umriss auf der Kugel.
export type BevelSpec = {
  teeth: number;
  /** Zähne des Gegenrads. Daraus folgt der Kegelwinkel, die Achsen stehen senkrecht aufeinander. */
  mate: number;
  /** Modul am großen Ende. */
  module: number;
  pressure?: number; backlash?: number; flank?: number;
};
export type BevelTooth = {
  /** Kegelwinkel (rad) von Teilung, Kopf und Fuß, Länge des Teilkegels */
  pitch: number; tip: number; root: number; cone: number;
  half(theta: number): number;
};

export function bevelTooth({ teeth, mate, module: m, pressure = 20, backlash = 0.04 }: BevelSpec): BevelTooth {
  const pitch = Math.atan2(teeth, mate), cone = (m * teeth) / (2 * Math.sin(pitch)), base = Math.asin(Math.sin(pitch) * Math.cos(pressure * RAD));
  /** Kugelevolvente: Azimut, den ein abrollender Großkreis bis zum Polwinkel θ überstreicht. */
  const roll = (theta: number) => (theta <= base ? 0 : Math.acos(Math.min(1, Math.cos(theta) / Math.cos(base))) / Math.sin(base) - Math.acos(Math.min(1, Math.tan(base) / Math.tan(theta))));
  const tip = pitch + Math.atan(m / cone), root = pitch - Math.atan((ROOT * m) / cone), middle = Math.PI / (2 * teeth) - (backlash * m) / (4 * cone * Math.sin(pitch)) + roll(pitch);
  if (teeth / Math.cos(pitch) < (2 / Math.sin(pressure * RAD) ** 2) * 0.98) throw new Error(`gear.undercut: ${teeth} Zähne sind für dieses Kegelrad zu wenig`);
  return { pitch, tip, root, cone, half: (theta) => middle - roll(theta) };
}

/** Umriss als [Polwinkel, Azimut] in rad, Achse Z. Punkt im Abstand r von der Spitze: `bevelPoint(p, r)`. */
export function bevelOutline(spec: BevelSpec): V2[] {
  const t = bevelTooth(spec), { teeth, flank = 3 } = spec, start = t.root + (t.pitch - t.root) * 0.2, out: V2[] = [], side: V2[] = [[t.root, t.half(t.root) + 0.12 / teeth]];
  for (let i = 0; i <= flank; i++) { const a = start + ((t.tip - start) * i) / flank; side.push([a, t.half(a)]); }
  for (let k = 0; k < teeth; k++) {
    const c = (k / teeth) * 2 * Math.PI;
    for (const [a, h] of side) out.push([a, c - h]);
    for (const [a, h] of [...side].reverse()) out.push([a, c + h]);
  }
  return out;
}
export const bevelPoint = ([theta, phi]: V2, r: number): V3 => [Math.sin(theta) * Math.cos(phi) * r, Math.sin(theta) * Math.sin(phi) * r, Math.cos(theta) * r];
