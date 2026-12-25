// Lächelnde Augen: Bleibt ein Auge länger zu und nennt die Figur den Clip als Lächeln (Winken, Jubeln), wird aus der leuchtenden
// Augenscheibe ein schmaler Bogen. In allen anderen Clips heißt zu einfach zu: beim Löschen der Lampe, im Schlaf, beim Weinen.
// Es ist dieselbe Fläche, kein zweites Zeichen: Sie zieht sich zusammen wie ein Auge, das die Wange nach oben schiebt, und geht
// ebenso wieder auf. Dafür trägt die Figur je Auge ein Gelenk mehr, `smile_l` und `smile_r`, am selben Ort wie `eye_l` und `eye_r`.
// Jeder Punkt der Scheibe hängt an beiden. Im Lächeln faltet das Auge die Scheibe flach, das neue Gelenk hebt sie an: Wie hoch
// ein Punkt kommt, sagt sein Gewicht, und daraus entsteht der Bogen. Jedes andere Schließen macht `smile_*` genau wie das Auge mit.
// Im Spiel führt src/world/blink.ts beide zusammen. Anleitung: docs/figuren-neuer-stil.md, „Lächelnde Augen“.
import { AnimationClip, Bone, Matrix4, Quaternion, Vector3, VectorKeyframeTrack, type KeyframeTrack } from "three";
import { fail, type Source, type SourcePart } from "../import/read.ts";
import { clamp, smooth } from "./shape.ts";

/** Maße des Bogens in Metern: halbe Breite, Höhe, halbe Dicke, Scheitel unter der Augenmitte, so weit rückt er zum Gesicht */
const ARC = { half: 0.0098, high: 0.0062, thick: 0.00125, below: 0.002, inward: 0.0035 } as const;
/** Das Gelenk hebt sich etwas über den Scheitel, so bleiben alle Gewichte unter 1. */
const ABOVE = 0.0035;
/** Spalten von Winkel zu Winkel. Der Umriss der Scheibe hat doppelt so viele Ecken. */
const COLUMNS = 26;
/** Ab so vielen Sekunden ist ein geschlossenes Auge kein Lidschlag mehr */
export const LONG = 0.4;
/** Zusammenziehen und Aufgehen in Sekunden, davor liegt ein kleiner Vorlauf. Danach kneift sie kurz ein wenig fester. */
const IN = 0.2, OUT = 0.18, LEAD = 0.05, PRESS = 0.06, PRESS_FOR = 0.24;
const SIDES = ["l", "r"] as const;

type Disc = { cx: number; cy: number; a: number; b: number; /** Ebene z = d + p x + q y */ d: number; p: number; q: number };
/** Mitte, Halbachsen und Ebene der Scheibe, im Raum des Auges */
function discOf(points: readonly Vector3[]): Disc {
  const span = (k: "x" | "y") => { const v = points.map((p) => p[k]), lo = Math.min(...v), hi = Math.max(...v); return [(lo + hi) / 2, (hi - lo) / 2] as const; };
  const [cx, a] = span("x"), [cy, b] = span("y"), n = points.length, mean = (f: (p: Vector3) => number) => points.reduce((s, p) => s + f(p), 0) / n;
  const mx = mean((p) => p.x), my = mean((p) => p.y), mz = mean((p) => p.z), cov = (f: (p: Vector3) => number, g: (p: Vector3) => number) => mean((p) => f(p) * g(p));
  const dx = (p: Vector3) => p.x - mx, dy = (p: Vector3) => p.y - my, dz = (p: Vector3) => p.z - mz;
  const xx = cov(dx, dx), yy = cov(dy, dy), xy = cov(dx, dy), xz = cov(dx, dz), yz = cov(dy, dz), det = xx * yy - xy * xy;
  const p = (xz * yy - yz * xy) / det, q = (yz * xx - xz * xy) / det;
  return { cx, cy, a, b, p, q, d: mz - p * mx - q * my };
}

/** Stelle auf dem Bogen: `u` von -1 bis 1 entlang, `v` -1 unten bis 1 oben. An den Enden läuft er rund aus. */
function onArc({ cx, cy }: Disc, u: number, v: number): { x: number; y: number } {
  const slope = (-2 * ARC.high * u) / ARC.half, long = Math.hypot(1, slope), r = v * ARC.thick * Math.sqrt(Math.max(0, 1 - u ** 4));
  return { x: cx + ARC.half * u - (slope / long) * r, y: cy - ARC.below - ARC.high * u * u + r / long };
}

type Smile = { /** Drehung des neuen Gelenks: seine x-Achse liegt im Gesicht */ turn: Quaternion; /** Wohin es sich im Lächeln verschiebt, im Raum des Auges */ to: Vector3; /** Streckung entlang des Gesichts */ wide: number };
/** Ein Punkt der Scheibe und sein Gewicht am neuen Gelenk */
type Spot = { at: Vector3; share: number };
/** Sucht die Stelle in der offenen Scheibe, die im Lächeln am Ziel landet. `v`: Höhe in der Scheibe, -1 unterer und 1 oberer Rand */
function opened({ cx, cy, a, b, p, q }: Disc, target: { x: number; y: number }, v: number, { top, wide }: { top: number; wide: number }): { share: number; x: number; y: number } {
  const share = target.y / top, lean = (share * wide * p * q) / (1 + p * p);
  let x = cx, y = cy;
  // Die Scheibe ist nach oben geneigt, deshalb schiebt das Gelenk obere und untere Punkte verschieden weit zur Seite
  for (let i = 0; i < 12; i++) { x = cx + clamp((target.x - cx - lean * (y - cy)) / (1 - share + share * wide), -a, a); y = cy + v * b * Math.sqrt(Math.max(0, 1 - ((x - cx) / a) ** 2)); }
  return { share, x, y };
}

/** Scheibe, deren Punkte zugleich den Bogen beschreiben. Der Umriss der offenen Scheibe bleibt der alte. */
function shapeOf(disc: Disc): { spots: Spot[]; index: number[]; smile: Smile } {
  const { cx, cy, a, d, p, q } = disc, top = cy - ARC.below + ABOVE, tip = onArc(disc, 1, 0), end = tip.y / top;
  // An der Spitze des Bogens liegt der äußerste Punkt der Scheibe
  const wide = (ARC.half / a - 1 + end) / end, joint = { top, wide }, spots: Spot[] = [], index: number[] = [];
  const put = (u: number, v: number) => { const { share, x, y } = opened(disc, onArc(disc, u, v), v, joint); spots.push({ at: new Vector3(x, y, d + p * x + q * y), share }); };
  /** Stelle im Bogen, deren Mitte in der offenen Scheibe bei `want` liegt */
  const along = (want: number) => { let lo = -1, hi = 1; for (let i = 0; i < 40; i++) { const u = (lo + hi) / 2; if (opened(disc, onArc(disc, u, 0), 0, joint).x < want) lo = u; else hi = u; } return (lo + hi) / 2; };
  put(-1, 0);
  for (let i = 1; i < COLUMNS; i++) { const u = along(cx - a * Math.cos((i / COLUMNS) * Math.PI)); put(u, -1); put(u, 1); }
  put(1, 0);
  const last = spots.length - 1;
  index.push(0, 1, 2, last - 2, last, last - 1);
  for (let i = 1; i < last - 2; i += 2) index.push(i, i + 2, i + 3, i, i + 3, i + 1);
  // Die Strecke, auf die das Gelenk alles zusammenzieht, liegt in der Ebene der Scheibe und etwas zum Gesicht hin
  return { spots, index, smile: { turn: new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.atan(-p)), wide, to: new Vector3(cx, top, d + p * cx + q * top - ARC.inward) } };
}

type Joint = { bone: Bone; inverse: Matrix4; smile: Smile; rest: Vector3; shift: Vector3 };
/** Merkt sich am Gelenk, wie es lächelt. Nur beim Bauen, in der GLB steht davon nichts. */
const plans = new WeakMap<Bone, Joint>();
const boneOf = (source: Pick<Source, "bones">, name: string) => { const at = source.bones.findIndex((b) => b.name === name); return at < 0 ? fail("figure.skin-mismatch", `Gelenk „${name}“ fehlt`) : at; };

/** Augenscheibe einer Seite und ihr neues Gelenk */
function smiling(source: Source, part: SourcePart, side: "l" | "r"): { spots: Spot[]; index: number[]; joint: Joint; eye: number } {
  const eye = boneOf(source, `eye_${side}`), node = source.bones[eye]!, into = source.inverses[eye]!, points: Vector3[] = [];
  for (let i = 0; i < part.position.length / 3; i++) if (part.joint[i * 4] === eye && part.weight[i * 4]! > 0.99) points.push(new Vector3().fromArray(part.position, i * 3).applyMatrix4(into));
  if (points.length < 3) fail("figure.smile-light", `Teil „${part.name}“ hat keine Punkte am Gelenk eye_${side}`);
  const { spots, index, smile } = shapeOf(discOf(points)), bone = new Bone(), back = into.clone().invert();
  bone.name = `smile_${side}`; bone.position.copy(node.position); bone.quaternion.copy(node.quaternion).multiply(smile.turn);
  // Die Mitte der Scheibe soll in der Mitte der Strecke landen, das Gelenk selbst sitzt am Auge
  const middle = smile.to.clone().setY(0).applyQuaternion(smile.turn.clone().invert()), disc = discOf(points), flat = new Vector3(disc.cx, 0, disc.d + disc.p * disc.cx + disc.q * disc.cy).applyQuaternion(smile.turn.clone().invert());
  const shift = new Vector3(middle.x - smile.wide * flat.x, 0, middle.z).applyQuaternion(smile.turn).setY(smile.to.y).applyQuaternion(node.quaternion);
  for (const s of spots) s.at.applyMatrix4(back);
  return { spots, index, eye, joint: { bone, smile, rest: node.position.clone(), shift, inverse: new Matrix4().makeRotationFromQuaternion(smile.turn).invert().multiply(into) } };
}

/** Punkte beider Augen als Teil der Figur, mit Farbe und Blickrichtung des alten */
function lightOf(part: SourcePart, eyes: readonly { spots: Spot[]; index: number[]; eye: number; own: number }[]): SourcePart {
  const spots = eyes.flatMap((e) => e.spots.map((s) => ({ ...s, eye: e.eye, own: e.own }))), index: number[] = [], normal: number[] = [];
  let base = 0;
  for (const e of eyes) {
    const [a, b, c] = e.index.slice(3 * 4, 3 * 5).map((i) => e.spots[i]!.at) as [Vector3, Vector3, Vector3], n = b.clone().sub(a).cross(c.clone().sub(a)).normalize(), front = n.z > 0;
    if (!front) n.negate();
    for (let t = 0; t < e.index.length; t += 3) { const [i, j, k] = e.index.slice(t, t + 3) as [number, number, number]; index.push(base + i, base + (front ? j : k), base + (front ? k : j)); }
    e.spots.forEach(() => normal.push(...n.toArray())); base += e.spots.length;
  }
  return {
    name: part.name, index: Uint32Array.from(index), normal: Float32Array.from(normal), position: Float32Array.from(spots.flatMap((s) => s.at.toArray())), uv: Float32Array.from(spots.flatMap((s) => [s.at.x, s.at.y])),
    color: Float32Array.from(spots.flatMap(() => [...part.color.subarray(0, 3)])), joint: Uint16Array.from(spots.flatMap((s) => [s.eye, s.own, 0, 0])), weight: Float32Array.from(spots.flatMap((s) => [1 - s.share, s.share, 0, 0])),
  };
}

/** Quelle mit lächelnden Augen: zwei Gelenke mehr und die Scheibe neu geformt. `light`: Teil mit den leuchtenden Scheiben. Danach `smileClips`. */
export function withSmile<N extends string>(source: Source<N>, light = "augenlicht" as N): Source<N> {
  const part = source.parts.get(light) ?? fail("figure.part-unknown", `Teil „${light}“ mit den leuchtenden Augen fehlt`), eyes = SIDES.map((side) => smiling(source, part, side));
  for (const { joint, eye } of eyes) { source.bones[eye]!.parent!.add(joint.bone); plans.set(joint.bone, joint); }
  const bones = [...source.bones, ...eyes.map((e) => e.joint.bone)], inverses = [...source.inverses, ...eyes.map((e) => e.joint.inverse)];
  const made = lightOf(part, eyes.map((e, i) => ({ ...e, own: source.bones.length + i }))) as SourcePart<N>;
  return { ...source, bones, inverses, parts: new Map([...source.parts, [light, made]]) };
}

type Lids = { times: ArrayLike<number>; open: number[] };
/** Zeiten, in denen das Auge lange zu ist: vom ersten Senken bis zum letzten Heben */
export function longShut({ times, open }: Lids): [from: number, to: number][] {
  const out: [number, number][] = [];
  for (let i = 0; i < open.length; i++) {
    if (open[i]! > 0.01) continue;
    let end = i; while (end + 1 < open.length && open[end + 1]! <= 0.01) end++;
    if (times[end]! - times[i]! >= LONG) {
      let from = i, to = end; while (from > 0 && open[from]! < 0.999) from--; while (to < open.length - 1 && open[to]! < 0.999) to++;
      out.push([times[from]!, times[to]!]);
    }
    i = end;
  }
  return out;
}
/** Wie weit das Auge lächelt: 0 offen, 1 Bogen, beim Zusammenkneifen kurz etwas darüber */
export function smileAt(t: number, shut: readonly (readonly [number, number])[]): number {
  return shut.reduce((most, [from, to]) => { const start = from - LEAD, press = clamp((t - start - 0.6 * IN) / PRESS_FOR, 0, 1); return Math.max(most, smooth(start, start + IN, t) * (1 - smooth(to - LEAD, to - LEAD + OUT, t)) * (1 + PRESS * Math.sin(press * Math.PI) ** 2)); }, 0);
}

/**
 * Spuren der neuen Gelenke für jeden Clip, aus den Lidspuren gerechnet. `names`: Clips, in denen die Figur lächelt, solange ihre Augen
 * lange zu sind. In allen anderen macht das neue Gelenk nur das Lid mit. Ein Name, der nichts bewirkt, bricht den Bau ab.
 */
export function smileClips(clips: readonly AnimationClip[], { bones }: Pick<Source, "bones">, names: readonly string[]): AnimationClip[] {
  const lost = names.filter((name) => !clips.some((c) => c.name === name));
  if (lost.length) fail("figure.override-unused", `Lächelnde Augen: Die Figur hat keinen Clip „${lost.join("“, „")}“`);
  return clips.map((clip) => {
    const smiles = names.includes(clip.name);
    let arcs = 0;
    const own = SIDES.flatMap((side): KeyframeTrack[] => {
      const { bone, rest, shift, smile } = plans.get(bones[boneOf({ bones }, `smile_${side}`)]!)!, track = clip.tracks.find((t) => t.name === `eye_${side}.scale`);
      const lids: Lids = track ? { times: track.times, open: Array.from(track.times, (_, i) => track.values[i * 3 + 1]!) } : { times: [0, clip.duration], open: [1, 1] };
      const shut = smiles ? longShut(lids) : [], inside = (t: number) => shut.some(([from, to]) => t >= from - LEAD && t <= to - LEAD + OUT), ramp = (from: number, long: number) => Array.from({ length: 17 }, (_, i) => from + (i / 16) * long);
      const keys = [...Array.from(lids.times, (t, i) => ({ t, open: lids.open[i]! })).filter(({ t }) => !inside(t)), ...shut.flatMap(([from, to]) => [...ramp(from - LEAD, IN + PRESS_FOR), ...ramp(to - LEAD, OUT)].map((t) => ({ t: clamp(t, 0, clip.duration), open: 1 })))].sort((x, y) => x.t - y.t).filter(({ t }, i, all) => i === 0 || t - all[i - 1]!.t > 1e-5);
      arcs += shut.length;
      const m = keys.map(({ t }) => smileAt(t, shut)), times = keys.map(({ t }) => t);
      return [
        // z folgt im Lächeln, damit das Spiel es vom Lidschlag unterscheiden kann
        new VectorKeyframeTrack(`${bone.name}.scale`, times, keys.flatMap(({ open }, i) => [1 + m[i]! * (smile.wide - 1), open - m[i]!, 1 - m[i]!])),
        new VectorKeyframeTrack(`${bone.name}.position`, times, m.flatMap((v) => rest.clone().addScaledVector(shift, v).toArray())),
      ];
    });
    if (smiles && !arcs) fail("figure.override-unused", `Lächelnde Augen: Im Clip „${clip.name}“ sind die Augen nie ${LONG} s lang zu`);
    const next = new AnimationClip(clip.name, clip.duration, [...clip.tracks, ...own]); next.userData = clip.userData;
    return next;
  });
}
