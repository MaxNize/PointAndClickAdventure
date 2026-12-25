// Feine gegen normale Fassung einer Figur (docs/vertrag/figur.md, „Normale und feine Fassung“). Im Spiel steht immer genau eine der
// beiden, mit denselben Angaben. Deshalb sind Skelett, Bewegungen, Materialien und Maße gleich, nur die Dreiecke nicht.
import type { Material, Mesh, Object3D } from "three";
import { trianglesOf, type Figure } from "./figure.ts";

/** So weit dürfen beide Fassungen auseinanderliegen. Meter, Bogenmaß, Anteil, Sekunden. */
const MOST = { place: 0.0001, anchor: 0.005, turn: 0.002, scale: 0.001, seconds: 0.002, stride: 0.0001, size: 0.02 } as const;
/** Haltungen je Clip, in denen die Außenmaße gleich sein müssen, als Anteil seiner Länge */
const MOMENTS = [0, 0.5, 1];

const nameOf = (o: Object3D) => (o.userData.name as string | undefined) ?? o.name;
function kindOf(o: Object3D, name = nameOf(o)): string {
  if ((o as { isBone?: boolean }).isBone) return "Gelenk";
  if ((o as Partial<Mesh>).isMesh) return "Netz";
  return name.startsWith("anchor:") ? "Anker" : "Knoten";
}
const mm = (m: number) => `${(m * 1000).toFixed(1)} mm`, cm = (m: number) => `${(m * 100).toFixed(1)} cm`;

/** Der Knoten mit der Kennung des Assets. Sein Name ist je Fassung ein anderer. */
function topOf({ root }: Figure): Object3D {
  const [first, ...more] = root.children;
  return first && !more.length && kindOf(first) === "Knoten" ? first : root;
}
/** Alle Knoten darunter mit ihrem Namen */
function nodesOf(top: Object3D): Map<string, Object3D> {
  const found = new Map<string, Object3D>();
  for (const child of top.children) child.traverse((o) => found.set(nameOf(o), o));
  return found;
}

/** Was nur eine Seite kennt, von der feinen Fassung aus gesagt */
const onlyOne = (normal: ReadonlyMap<string, string>, fine: ReadonlyMap<string, string>): string[] => [
  ...[...normal].filter(([name]) => !fine.has(name)).map(([, label]) => `${label} fehlt`),
  ...[...fine].filter(([name]) => !normal.has(name)).map(([, label]) => `${label} gibt es nur hier`),
];
const labels = (nodes: ReadonlyMap<string, Object3D>) => new Map([...nodes].map(([name, o]) => [name, `${kindOf(o)} ${name}`]));

function restOff(name: string, a: Object3D, b: Object3D): string[] {
  const label = `${kindOf(a)} ${name}`, moved = a.position.distanceTo(b.position), turned = a.quaternion.clone().normalize().angleTo(b.quaternion.clone().normalize()), scaled = a.scale.distanceTo(b.scale);
  return [
    ...(moved > (kindOf(a) === "Anker" ? MOST.anchor : MOST.place) ? [`${label} liegt in Ruhe ${mm(moved)} daneben`] : []),
    ...(turned > MOST.turn ? [`${label} ist in Ruhe ${((turned * 180) / Math.PI).toFixed(1)}° verdreht`] : []),
    ...(scaled > MOST.scale ? [`${label} ist in Ruhe anders skaliert`] : []),
  ];
}

const materialOf = (o: Object3D) => ((o as Mesh).material as Material | undefined)?.name ?? "";
function nodeOff(name: string, a: Object3D, b: Object3D, top: readonly [Object3D, Object3D]): string[] {
  const [above, below] = [a.parent === top[0] ? "" : nameOf(a.parent!), b.parent === top[1] ? "" : nameOf(b.parent!)];
  if (above !== below) return [`${kindOf(a)} ${name} hängt an „${below}“ statt an „${above}“`];
  if (kindOf(a) !== kindOf(b)) return [`${name} ist ein ${kindOf(b)} statt ein ${kindOf(a)}`];
  if (kindOf(a) === "Netz") return materialOf(a) === materialOf(b) ? [] : [`Netz ${name} hat das Material ${materialOf(b)} statt ${materialOf(a)}`];
  return restOff(name, a, b);
}

function clipOff({ name, duration, userData }: Figure["clips"][number], fine: Figure): string[] {
  const other = fine.clips.find((c) => c.name === name);
  if (!other) return [];
  const [stride, own] = [userData.stride, other.userData.stride].map((v) => v as number | undefined), same = stride === own || Math.abs((stride ?? Infinity) - (own ?? Infinity)) <= MOST.stride;
  return [
    ...(Math.abs(duration - other.duration) > MOST.seconds ? [`Clip „${name}“ dauert ${other.duration.toFixed(3)} s statt ${duration.toFixed(3)}`] : []),
    ...(same ? [] : [`Clip „${name}“ hat die Schrittlänge ${own ?? "keine"} statt ${stride ?? "keine"}`]),
  ];
}

/** Kleinster und größter Wert je Achse */
function boxOf(points: Float64Array): number[] {
  const box = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (let i = 0; i < points.length; i++) { const k = i % 3, v = points[i]!; if (v < box[k]!) box[k] = v; if (v > box[k + 3]!) box[k + 3] = v; }
  return box;
}
function sizeOff(normal: Figure, fine: Figure, where: string, clip?: string, t?: number): string[] {
  const other = boxOf(fine.points(clip, t)), off = boxOf(normal.points(clip, t)).map((v, i) => Math.abs(v - other[i]!)), worst = Math.max(...off);
  return worst > MOST.size ? [`Außenmaß ${"xyz"[off.indexOf(worst) % 3]} weicht ${where} um ${cm(worst)} ab, erlaubt sind ${cm(MOST.size)}`] : [];
}
const sizesOff = (normal: Figure, fine: Figure) => [
  ...sizeOff(normal, fine, "in Ruhe"),
  // Eine Meldung je Clip genügt
  ...normal.clips.flatMap(({ name, duration }) => MOMENTS.map((m) => duration * m).flatMap((t) => sizeOff(normal, fine, `in „${name}“ bei ${t.toFixed(2)} s`, name, t)).slice(0, 1)),
];

/** Alles, worin die feine Fassung von der normalen abweicht. Leer heißt: Sie passen zusammen. */
export function pairErrors(normal: Figure, fine: Figure): string[] {
  const tops = [topOf(normal), topOf(fine)] as const, own = nodesOf(tops[0]), other = nodesOf(tops[1]), clips = (f: Figure) => new Map(f.clips.map(({ name }) => [name, `Clip „${name}“`])), [count, more] = [trianglesOf(normal), trianglesOf(fine)];
  const shape = [
    ...onlyOne(labels(own), labels(other)),
    ...[...own].flatMap(([name, o]) => { const twin = other.get(name); return twin ? nodeOff(name, o, twin, tops) : []; }),
    ...onlyOne(clips(normal), clips(fine)),
    ...normal.clips.flatMap((clip) => clipOff(clip, fine)),
    ...(more <= count ? [`${more.toLocaleString("de-DE")} Dreiecke, die normale hat ${count.toLocaleString("de-DE")}. Sind die Dateien vertauscht?`] : []),
  ];
  // Fehlt ein Gelenk oder ein Clip, sagen die Maße nichts Neues
  return (shape.length ? shape : sizesOff(normal, fine)).map((text) => `figure.fine-mismatch: feine Fassung: ${text}`);
}
