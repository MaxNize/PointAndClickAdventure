// Zustand einer Auflösung: ein Lauf (Stoff, Ausgangspunkte, Stand) und je Netz der Weg in die Ruhelage. Vorbild ist die Verwandlung
// (changeState.ts), auch hier steht am Netz nur eine Nummer (`userData.dissolve`). Eine Zahl, `level`, sagt, welchen Anteil ihres
// Wegs die Front hinter sich hat: Material und Krümel lesen sie, nichts wird simuliert. Deshalb steht jeder Stand sofort da, auch nach
// dem Laden. Was danach kommt, hat eine eigene Uhr (`settled`): So setzt sich der Staub, ohne dass die Front warten muss.
import { Color, Matrix4, Vector3, Vector4, type Object3D } from "three";
import { ORIGINS } from "./changeState.ts";

export type DissolveLook = {
  /** Farbe des müden Stoffs und des Staubs */ color: string; /** Bruch und hohle Innenseite */ dark: string;
  /** Platten je Meter, und so weit vor der Front reißt es (m) */ cracks: { scale: number; ahead: number };
  /** Rauer Rand (m) und Anteil der Platten, die als Ganzes gehen: 0 rieselt der Rand, 1 lösen sich Schollen */ edge: { width: number; ragged: number; plates: number };
};
/** `tip`: Ende des Arms in Ruhe. `up`: Richtung zur Schulter, w um so viel beginnt der Weg von oben später (m). */
export type Limb = { tip: Vector3; up: Vector4 };
export type DissolveRun = {
  /** Anteil des Frontwegs: 0 heil, 1 weg. Darf unterwegs stehen bleiben. */ level: number;
  /** Sekunden, seit die Front am Ziel ist */ settled: number;
  /** Nur bei „Bewegung verringern“: Statt einer Front blendet das Ganze aus. 1 da, 0 weg. */ fade: number;
  readonly look: DissolveLook; readonly color: Color; readonly dark: Color;
  readonly origins: readonly Vector3[];
  /** Statt der Punkte eine Richtung: xyz mal Ort plus w ist der Weg. Null, solange die Punkte gelten. */ readonly axis: Vector4;
  /** Nur mit Richtung und nur für Netze mit `arm`: Arme gehen von ihrem Ende her, sonst schwebte es bei einem gehobenen Arm noch allein in der Luft. Gilt gespiegelt für beide Seiten. */ readonly limb: Limb;
  /** Weg der ersten und der letzten Stelle (m) */ start: number; end: number;
};
export type DissolveState = { readonly run: DissolveRun; /** Vom Netz in die Achsen der Ruhelage, in Metern. Bei Figuren ist das die Bindehaltung. */ readonly toRest: Matrix4; /** Das Netz ist ein Arm (world/dissolveParts.ts teilt Figuren so auf) */ readonly arm: boolean; /** So weit ist die Front seit dem Bild davor gelaufen (m), 0, sobald sie steht */ stride: number };

export function createDissolve(look: DissolveLook, from: { origins: readonly Vector3[] } | { axis: Vector4 }): DissolveRun {
  const points = "origins" in from ? from.origins : [];
  return { level: 0, settled: 0, fade: 1, look, color: new Color(look.color), dark: new Color(look.dark), origins: Array.from({ length: ORIGINS }, (_, i) => points[i] ?? points[0] ?? new Vector3()), axis: "axis" in from ? from.axis : new Vector4(0, 0, 0, 0), limb: { tip: new Vector3(), up: new Vector4(0, 0, 0, 0) }, start: 0, end: 1 };
}

/** Strecke, über die die Front läuft: Sie beginnt so weit vor dem Ziel, dass dort noch nicht einmal ein Riss zu sehen ist, und endet hinter dem Rand. */
const path = ({ start, end, look: { cracks, edge } }: DissolveRun) => { const from = start - cracks.ahead - edge.ragged, to = end + edge.ragged; return { from, long: to - from }; };
/** Was der Shader braucht. `line`: So weit ist die Front gelaufen (m). `any` und `all`: 0 oder 1, dann ist nichts oder alles weg. */
export function frontAt(run: DissolveRun): { line: number; any: number; all: number } {
  const { from, long } = path(run);
  return { line: from + long * Math.min(1, run.level), any: run.level > 0 ? 1 : 0, all: run.level >= 1 ? 1 : 0 };
}
/** Umkehrung: der Stand, bei dem die Front diesen Weg erreicht. Für Krümel und Stücke. */
export function levelAt(run: DissolveRun, way: number): number { const { from, long } = path(run); return (way - from) / long; }
/** Weg eines Orts in Ruhe, dieselbe Rechnung wie im Shader. An der Schulter gilt für den Arm der Weg von oben, sobald er kürzer ist: So gehen Arm und Rumpf dort zugleich. */
export function wayOf({ axis, origins, limb: { tip, up } }: DissolveRun, at: Vector3, arm = false): number {
  if (!axis.x && !axis.y && !axis.z) return Math.min(...origins.map((o) => o.distanceTo(at)));
  const line = axis.x * at.x + axis.y * at.y + axis.z * at.z + axis.w + up.w;
  return arm ? Math.min(line, (Math.abs(at.x) - tip.x) * up.x + (at.y - tip.y) * up.y + (at.z - tip.z) * up.z) : line;
}

/** Marke im Band um die laufende Front, in w der Bewegung: Dort steht im nächsten Bild vielleicht nichts mehr (render/uncovered.ts). Sonst steht dort die Deckkraft 1. Flocken und Schnee mischen mit Deckkraft 0 und lassen w stehen, jedes Teilchen Staub in der Luft zählt 1 dazu: So weit unter 0 übersteht die Marke viele davon. */
export const FRONT_MARK = -64;

const NOTHING: DissolveState = { run: createDissolve({ color: "#808080", dark: "#404040", cracks: { scale: 1, ahead: 0 }, edge: { width: 0.01, ragged: 0, plates: 0 } }, { origins: [] }), toRest: new Matrix4(), arm: false, stride: 0 };
const states = new Map<number, DissolveState>();
let next = 1;
/** Für Netze ohne Eintrag: heil */
export const readDissolve = (object: Object3D | null): DissolveState => states.get(object?.userData.dissolve as number) ?? NOTHING;
/** Schreibt den Stand ans Netz, daran erkennt der Schatten, ob sich etwas bewegt (render/casters.ts). Nach jeder Änderung am Lauf. */
export function showGone(mesh: Object3D): void {
  const state = readDissolve(mesh), { run } = state, before = (mesh.userData.gone as number | undefined) ?? 0;
  mesh.userData.gone = run.level + 1 - run.fade;
  state.stride = run.level > 0 ? Math.max(0, (mesh.userData.gone - before) * path(run).long) : 0;
}
/** Merkt ein Netz vor. Ergebnis: Rückweg. */
export function markDissolve(mesh: Object3D, run: DissolveRun, toRest: Matrix4, arm = false): () => void {
  const key = next++;
  states.set(key, { run, toRest, arm, stride: 0 });
  mesh.userData.dissolve = key;
  mesh.userData.gone = run.level + 1 - run.fade; // kein Schritt: Vorher war hier nichts
  return () => { states.delete(key); delete mesh.userData.dissolve; delete mesh.userData.gone; };
}
