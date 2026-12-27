// Formeln der Lichtbahnen (shafts.ts): wie dicht der Dunst ist, wie er vor bunten Scheiben anders rechnet und wo eine Bahn weich endet.
import { exp, float, hash, max, min, mix, smoothstep, vec4 } from "three/tsl";
import type { Node, UniformNode, Vector2, Vector3, Vector4 } from "three/webgpu";
import type { GlassTint } from "./glassLight.ts";

type F = Node<"float">;
type V3 = Node<"vec3">;

/** So dicht wird Dunst höchstens. */
const MOST = 0.6;
/**
 * `plain`: Trübung je Meter Weg. Der Dunst rechnet mit dem Mittel über den ganzen Strahl, unter etwa 0,1 sieht man im Zimmer nichts.
 * `blades`: Durch buntes Glas fallen viele schmale Strahlen, jeder Blick kreuzt mehrere. Ihr Mittel allein ist ein Schleier. Wo viel
 * Licht liegt, zählt es deshalb mehr, wo Nähte liegen, weniger: Dichte mal `GAIN` je Meter beleuchtetem Weg. Die Farbe bleibt.
 * `overDark`: So viel vom Dunst bleibt vor dunklen Flächen (chain.ts), sonst zerfiele der Fächer dort. `edges`: Der Weichzeichner
 * unterscheidet Helligkeiten, stärker aufgetragen läuft dichter Dunst nicht über die Kanten davor.
 */
export const HAZE = { plain: { density: 0.26, overDark: 0, edges: 1 }, blades: { density: 3, overDark: 0.35, edges: 3 } } as const;
const GAIN = 0.8;
/** `haze`: beleuchteter Weg je Farbe in Metern, `bright` seine Helligkeit, `blades`: 1 hinter buntem Glas, sonst 0 */
export const dense = <T extends F | V3>(haze: T, bright: F, density: F, blades: F): T => (haze as F).mul(mix(float(1), bright.mul(GAIN), blades)).mul(density) as unknown as T;
/** Anteil des Dunstes am Bild. Hinter Glas nähert er sich `MOST` weich. Abgeschnitten hätten alle Farben denselben Wert, und jeder dichte Strahl wäre grau. */
export const settled = <T extends F | V3>(thick: T, blades: F): T => mix(exp((thick as F).negate()).oneMinus().clamp(0, MOST), exp((thick as F).div(-MOST)).oneMinus().mul(MOST), blades) as unknown as T;

/**
 * Der Blick bleibt drinnen, wo `at` + t · `step` nicht unter 0 liegt: Dort schneidet er den Rand, und ob er dabei hineinläuft. Läuft er
 * fast am Rand entlang, behält `step` sein Vorzeichen. Sonst läge der Schnitt hinter dem Auge, und der ganze Strahl fiele weg.
 */
export function crossing(at: F, step: F): { t: F; inward: Node<"bool"> } {
  const out = step.lessThan(0) as Node<"bool">;
  return { t: at.negate().div(out.select(min(step, -1e-6), max(step, 1e-6))) as F, inward: out.not() as Node<"bool"> };
}

/**
 * Wo der Blick `from` + t · `way` die Seiten, die Oberkante und die Ebene der Scheibe schneidet. Darunter kann eine offene Tür liegen,
 * deshalb bleibt die Unterkante frei. `cut` bekommt t und ob der Blick dort in den Fächer hineinläuft.
 */
export function throughGlass({ into }: GlassTint, from: V3, way: V3, cut: (t: F, inward: Node<"bool">) => void): void {
  const a = into.mul(vec4(from, 1)).toVar(), d = into.mul(vec4(way, 0)).toVar();
  const side = (at: F, step: F) => { const { t, inward } = crossing(at, step); cut(t.toVar() as F, inward); };
  side(a.x, d.x); side(a.w.sub(a.x), d.w.sub(d.x)); side(a.w.sub(a.y), d.w.sub(d.y)); side(a.w.sub(1), d.w);
}

/**
 * Seitenrand einer Scheibe, wenn der Blick an ihm entlangläuft (eine Sonne, die am Fenster vorbeizieht): Dann liegen alle Punkte des
 * Strahls auf derselben Seite, und der Rand stünde als senkrechte Kante im Bild. `along`: Sinus zwischen Blick und Rand, von dort bis dort
 * wird er weich, bis zur Mitte der Scheibe. `gap`: Nur, wo die Lücken schmal sind, breite sind schon weich.
 */
const SIDE = { along: [0.3, 0.12], gap: [0.5, 0.2] } as const;
/** Wie sehr der Blick am Seitenrand entlangläuft, 0 bis 1. `across`: Weg quer zum Rand je Meter Blick, `gap`: Lücke zwischen den Scheiben */
export const alongSide = (across: F, gap: F): F => smoothstep(...SIDE.along, across.abs()).mul(smoothstep(...SIDE.gap, gap)) as F;
/** Wie viel Licht im Abstand `edge` vom Rand der Scheibe steht, die Mitte liegt bei 0,5. Mit `along` 0 ein fester Rand, so breit wie `gap` */
export const paneLight = (edge: F, gap: F, along: F): F => mix(smoothstep(gap.mul(0.3), gap, edge), smoothstep(0, 0.5, edge), along) as F;
type Sheet = { /** Mitte des Fensters, dahinter Breite */ window: UniformNode<"vec4", Vector4>; /** Zahl der Scheiben, Lücke, halbe Dicke */ bars: UniformNode<"vec3", Vector3>; /** Versatz je Meter in den Raum hinein */ slope: UniformNode<"vec2", Vector2> };
/** Helligkeit im Blatt: weich nach oben und unten, Lücken an den Sprossen, jede Scheibe etwas anders, zum Boden hin schwächer. */
export function sheetLight(p: V3, along: F, { window, bars, slope }: Sheet): F {
  const inside = p.z.sub(window.z), off = p.y.sub(window.y).sub(inside.mul(slope.y)).div(bars.z), soft = off.mul(off).oneMinus().max(0);
  const pane = p.x.sub(window.x).sub(inside.mul(slope.x)).div(window.w).add(0.5).mul(bars.x).toVar(), at = pane.fract(), edge = min(at, at.oneMinus());
  const open = paneLight(edge as F, bars.y, along).mul(pane.greaterThan(0).and(pane.lessThan(bars.x)).select(1, 0));
  const uneven = mix(hash(pane.floor().add(3)).mul(0.3).add(0.7), 0.85, along), grain = pane.mul(11.3).sin().mul(pane.mul(27.1).add(1).sin()).mul(0.12).add(1);
  return soft.mul(soft).mul(open).mul(uneven).mul(grain).mul(inside.div(4.5).clamp(0, 1).mul(-0.45).add(1)) as F;
}
