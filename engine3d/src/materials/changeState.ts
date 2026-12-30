// Zustand einer Verwandlung: ein Lauf (Stoff, Ausgangspunkte, Stand) und je Netz der Weg in die Achsen des Raums.
// `src/world/changes.ts` schreibt ihn, das Material (change.ts) liest ihn beim Zeichnen. Am Netz steht nur eine Nummer
// (`userData.change`): `clone` kopiert `userData` als JSON, eine Kopie (features/director/fade.ts) zeigt so auf denselben Lauf.
import { Color, Matrix4, Vector3, Vector4, type Object3D } from "three";
import type { ChangeLook } from "../world/effects.ts";

/** So viele Stellen, an denen es zugleich beginnen kann */
export const ORIGINS = 4;
/** Ab diesem Stand steht die Kante am Ziel. Danach erlischt sie nur noch. */
const ARRIVED = 0.9;
/** Bis zu diesem Stand leuchtet die Kante auf */
const LIT = 0.04;

export type ChangeRun = {
  /** Stand, 0 alt bis 1 verwandelt */ at: number;
  readonly color: Color; readonly dark: Color; readonly edge: Color;
  /** x Rauheit, y Metall, z Korn in Kacheln je Meter, w seine Stärke */ readonly body: Vector4;
  /** x Breite der Kante, y Ausfransen (beides m), z Anteil des alten Reliefs, w Leuchtstärke */ readonly rim: Vector4;
  readonly origins: readonly Vector3[];
  /** Statt der Punkte eine Richtung: xyz mal Ort plus w ist der Weg. Null, solange die Punkte gelten. */ readonly axis: Vector4;
  /** Weg der ersten und der letzten Stelle (m) */ start: number; end: number;
  /** Hört unterwegs auf und bleibt dort ausgefranst stehen */ limited: boolean;
};
export type ChangeState = { readonly run: ChangeRun; /** Vom Netz in Ruhe in die Achsen des Raums, in Metern */ readonly toRoom: Matrix4 };

export function createRun(look: ChangeLook, from: { origins: readonly Vector3[] } | { axis: Vector4 }): ChangeRun {
  const points = "origins" in from ? from.origins : [];
  return {
    at: 0, color: new Color(look.color), dark: new Color(look.dark), edge: new Color(look.edge.color),
    body: new Vector4(look.rough, look.metal, look.grain.scale, look.grain.strength), rim: new Vector4(look.edge.width, look.ragged, look.keep, look.edge.strength),
    // Freie Plätze wiederholen den ersten Punkt, so rechnet der Shader immer gleich viele
    origins: Array.from({ length: ORIGINS }, (_, i) => points[i] ?? points[0] ?? new Vector3()), axis: "axis" in from ? from.axis : new Vector4(0, 0, 0, 0), start: 0, end: 1, limited: false,
  };
}

const step = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Was der Shader je Netz braucht. `line`: So weit ist es gelaufen (m). `any` und `all`: 0 oder 1, dann ist der Rand ganz weg. `heat`: Leuchten der Kante. */
export function frontOf({ at, start, end, rim, limited }: ChangeRun): { line: number; any: number; all: number; heat: number } {
  const before = rim.x + rim.y;
  return { line: start - before + (end - start + before) * Math.min(1, at / ARRIVED), any: at > 0 ? 1 : 0, all: at >= 1 && !limited ? 1 : 0, heat: at > 0 && at < 1 ? step(0, LIT, at) * step(1, ARRIVED, at) : 0 };
}

const NOTHING: ChangeState = { run: createRun({ color: "#808080", dark: "#404040", rough: 1, metal: 0, grain: { scale: 1, strength: 0 }, keep: 1, edge: { color: "#000000", strength: 0, width: 0.01 }, ragged: 0 }, { origins: [] }), toRoom: new Matrix4() };
const states = new Map<number, ChangeState>();
let next = 1;
/** Für Netze ohne Eintrag: unverwandelt */
export const readChange = (object: Object3D | null): ChangeState => states.get(object?.userData.change as number) ?? NOTHING;
/** Merkt ein Netz vor. Ergebnis: Rückweg. */
export function markChange(mesh: Object3D, state: ChangeState): () => void {
  const key = next++;
  states.set(key, state);
  mesh.userData.change = key;
  return () => { states.delete(key); delete mesh.userData.change; };
}

/** Endung am Namen der Fassung, die sich verwandelt (library.ts): `stein-wandel` */
export const CHANGING = "-wandel";
/** Diese Materialien verwandeln sich nicht: Leuchtendes, Glas und Unbeleuchtetes nie, Figuren erst mit eigener Fassung. */
export const staysAsIs = (material: string): boolean => /^(figur|glas|leuchten|schnitt|wasser|himmel|bild)/.test(material);
