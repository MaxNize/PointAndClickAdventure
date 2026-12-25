// Regeln für eine Figur (docs/figuren-bauen.md). Gibt Verstöße als Text zurück.
import fs from "node:fs";
import type { Changes } from "../../assets-src/kit/import/delivery.ts";
import type { FigureSpec } from "../../src/world/characterRig.ts";
import { overLimit, type Detail } from "../../assets-src/kit/figur/limits.ts";
import { describeCloth, limitOf, measureCloth, type ClothReport } from "./cloth.ts";
import { loadFigure, measureSteps, trianglesOf, widthAtRest, type Figure } from "./figure.ts";
import { compare, originalSvg } from "./silhouette.ts";
import { measureSkirt } from "./skirt.ts";
import { measureTrain } from "./train.ts";

const SIDES = ["l", "r"], REQUIRED = ["root", "hips", "spine", "chest", "neck", "head", "jaw", ...["shoulder", "upperarm", "forearm", "hand", "thigh", "shin", "foot", "toe"].flatMap((n) => SIDES.map((s) => `${n}_${s}`))];
/** Grenzen in Stück und Metern. `bones`: mit Fingern, Rock, Umhang und Haar. `nets`: je gelieferter Figur. `train`: Schon ein paar Millimeter sind auf der Schleppe als Loch zu sehen. `accept`: Mehr nimmt auch anpassung.json beim Stoff nicht hin, so viel wie die weiteste Grenze in clothRules.json. `gaitAccept`: dasselbe für den rutschenden Fuß, so viel wie die schlechteste Lieferung vor der Korrektur. */
const LIMITS = JSON.parse(fs.readFileSync(new URL("./figureLimits.json", import.meta.url), "utf8")) as Record<"nets" | "slip" | "sink" | "skirt" | "train" | "accept" | "gaitAccept", number> & { bones: Record<string, number> }, ANCHORS = ["griff-l", "griff-r", "blick", "sprechblase"].map((n) => `anchor:${n}`);
/** So weit darf ein aufliegender Fuß rutschen, in Metern. */
export const MAX_SLIP = LIMITS.slip;

/** Was der Import einer gelieferten Figur zusagt. */
function checkDelivered({ root, meshes }: Figure): string[] {
  const names = new Set<string>();
  root.traverse((o) => { names.add((o.userData.name as string | undefined) ?? o.name); });
  const lost = ANCHORS.filter((n) => !names.has(n));
  return [...(lost.length ? [`figure.anchor-missing: es fehlt ${lost.join(", ")}`] : []), ...(meshes.length > LIMITS.nets ? [`figure.meshes: ${meshes.length} Netze, erlaubt sind ${LIMITS.nets}`] : [])];
}

/** Wie tief irgendein Teil im Boden steckt, je Clip in Metern. Bei gelieferten Figuren meist eine Requisite. */
const depthsOf = (figure: Figure): [string, number][] => figure.clips.map(({ name, duration }) => {
  let low = 0;
  for (let i = 0; i < 8; i++) { const p = figure.points(name, (duration * i) / 8); for (let k = 1; k < p.length; k += 3) low = Math.min(low, p[k]); }
  return [name, -low];
});

/** Eintrag in anpassung.json, den diese Fassung nicht braucht. `entry` ist in beiden Fassungen gleich */
type Unused = { entry: string; text: string };
export type Report = { errors: string[]; warnings: string[]; info: string };
type Findings = Report & { unused: Unused[] };
const report = (part: Partial<Findings> = {}): Findings => ({ errors: [], warnings: [], info: "", unused: [], ...part });

type Accepted = NonNullable<Changes["cloth"]>[number];
/** Ein Eintrag gilt für eine Kette, eine Art (Körper, Arm oder Zopf) und genau einen Clip, dort auch für die Wendung. */
const covers = (a: Accepted, r: ClothReport) => a.chain === r.chain && a.what === r.what && (r.clip === a.clip || r.clip === `${a.clip}, Wendung`);
const mm = (m: number) => `${(m * 1000).toFixed(0)} mm`;
function checkAccepted(accepted: readonly Accepted[], deep: readonly ClothReport[]): Findings {
  const name = ({ chain, what, clip }: Accepted) => `anpassung.json, cloth, ${chain} ${what} in „${clip}“`;
  const errors = [
    ...accepted.filter((a) => a.accept > LIMITS.accept).map((a) => `figure.cloth-accept: ${name(a)}: ${mm(a.accept)}, hinnehmen darf man höchstens ${mm(LIMITS.accept)}`),
    // Wo schon die Regel so viel erlaubt wie die Obergrenze, kann ein Eintrag nie helfen
    ...accepted.filter((a) => a.accept <= LIMITS.accept && limitOf(a) >= LIMITS.accept).map((a) => `figure.cloth-accept: ${name(a)}: Erlaubt sind hier schon ${mm(limitOf(a))}, mehr lässt sich nicht hinnehmen. In world3d/figuren einstellen oder den Clip ändern`),
  ];
  return report({ errors, unused: accepted.filter((a) => !deep.some((r) => covers(a, r))).map((a) => ({ entry: name(a), text: `figure.override-unused: ${name(a)}: Dort liegt nichts zu tief, der Eintrag kann weg` })) });
}

/** Stoff und Zöpfe. Was über der Grenze liegt, ist ein Fehler, außer anpassung.json nimmt es für diesen Clip hin. */
async function checkCloth(glb: Uint8Array, spec: FigureSpec, accepted: NonNullable<Changes["cloth"]> = []): Promise<Findings> {
  const found = measureCloth(await loadFigure(glb), spec), deep = found.filter((r) => r.depth > limitOf(r)), known = deep.filter((r) => accepted.some((a) => covers(a, r) && r.depth <= a.accept));
  const { errors, unused } = checkAccepted(accepted, deep), text = (r: (typeof found)[number]) => `figure.cloth: ${describeCloth(r)}`;
  return { unused, errors: [...deep.filter((r) => !known.includes(r)).map(text), ...errors], warnings: known.map(text), info: found.length ? `Stoff höchstens ${(Math.max(...found.map((r) => r.depth)) * 1000).toFixed(0)} mm, ` : "" };
}

/** Wie viele Gelenke eine Figur haben darf. Gelieferte bringen Finger, Rock, Umhang und Haar mit, von unseren hat das nur Vita. */
const bonesOf = (id: string, delivered: boolean) => (delivered ? LIMITS.bones.delivered : LIMITS.bones[id] ?? LIMITS.bones.own);

function checkSkeleton({ bones, clips }: Figure, lengths: [string, number][], most: number): Findings {
  const errors: string[] = [], missing = REQUIRED.filter((n) => !bones.includes(n));
  if (missing.length) errors.push(`Gelenke fehlen: ${missing.join(", ")}`);
  if (bones.length > most) errors.push(`${bones.length} Gelenke, erlaubt sind ${most}`);
  for (const [name, seconds] of lengths) {
    const clip = clips.find((c) => c.name === name);
    if (!clip) errors.push(`Clip „${name}“ fehlt`);
    else if (Math.abs(clip.duration - seconds) > 0.002) errors.push(`Clip „${name}“ dauert ${clip.duration.toFixed(3)} s, Soll ${seconds}`);
  }
  return report({ errors });
}

/** `clips` in den Angaben ist nur für Clips da, die animations.json nicht kennt. Sonst ließe sich ihre Länge dort überstimmen. */
function checkTwice(animations: object, { clips = {} }: FigureSpec): Findings {
  const twice = Object.keys(clips).filter((name) => Object.hasOwn(animations, name));
  return report({ errors: twice.length ? [`figure.clip-twice: ${twice.join(", ")} steht in animations.json und unter clips in world3d/figuren, dort streichen`] : [] });
}

/** Diese Clips braucht jede Figur (docs/vertrag/figur.md). */
const REQUIRED_CLIPS = ["idle", "walk", "talk"];
/** Clips gegen den Steckbrief: animations.json entsteht aus derselben GLB und merkt nicht, wenn dort einer fehlt. */
function checkPromised({ clips }: Figure, promised: Record<string, number>): Findings {
  const has = new Map(clips.map((c) => [c.name, c.duration])), lost = [...new Set([...REQUIRED_CLIPS, ...Object.keys(promised)])].filter((name) => !has.has(name));
  const off = Object.entries(promised).filter(([name, seconds]) => Math.abs((has.get(name) ?? seconds) - seconds) > 0.002).map(([name, seconds]) => `${name} ${has.get(name)!.toFixed(3)} s statt ${seconds}`);
  return report({ errors: lost.length ? [`figure.clip-missing: Der GLB fehlt ${lost.join(", ")}`] : [], warnings: off.length ? [`figure.clip-length: Anders als im Steckbrief dauert ${off.join(", ")}`] : [] });
}

/** glTF verlangt aufsteigende Zeiten. Springt eine Spur zurück, stimmt weder ihre Bewegung an dieser Stelle noch die Länge des Clips. */
function checkTimes({ clips }: Figure): Findings {
  const off = clips.flatMap((clip) => clip.tracks.flatMap(({ name, times }) => {
    const at = times.findIndex((t, i) => i > 0 && t <= times[i - 1]);
    return at < 0 ? [] : [`${clip.name} ${name} (nach ${times[at - 1].toFixed(3)} s kommt ${times[at].toFixed(3)} s)`];
  }));
  return report({ warnings: off.length ? [`figure.clip-times: Zeiten steigen nicht auf in ${off.join(", ")}`] : [] });
}

/** Hingenommenes Rutschen: höchstens so viel, und nur, wo der Gang wirklich rutscht. */
function checkGaitAccept(slip: number, accept: number): Findings {
  const cm = (m: number) => `${(m * 100).toFixed(1)} cm`;
  return report({
    errors: accept > LIMITS.gaitAccept ? [`figure.gait-accept: anpassung.json, gait.accept: ${cm(accept)}, hinnehmen darf man höchstens ${cm(LIMITS.gaitAccept)}`] : [],
    unused: slip <= MAX_SLIP ? [{ entry: "gait.accept", text: `figure.override-unused: anpassung.json, gait.accept: Der Fuß rutscht nur ${cm(slip)}, der Eintrag kann weg` }] : [],
  });
}

function checkDelivery(figure: Figure): Findings {
  const deep = depthsOf(figure).filter(([, depth]) => depth > MAX_SLIP);
  return report({ errors: checkDelivered(figure), warnings: deep.length ? [`figure.prop-sink: Ein Teil steckt im Boden, ${deep.map(([name, depth]) => `${name} ${(depth * 1000).toFixed(0)} mm`).join(", ")}`] : [] });
}

/** Rutschen im Gang. `accept`: Mehr als 1 cm nur, wenn die Korrektur nicht gelang und jemand den Rest in anpassung.json hinnimmt */
function checkSlip(name: string, slip: number, accept?: number): Findings {
  const { errors, unused } = accept === undefined ? report() : checkGaitAccept(slip, accept), text = slip > MAX_SLIP ? [`Clip „${name}“: Fuß rutscht ${(slip * 100).toFixed(1)} cm, erlaubt ist 1`] : [];
  return slip <= (accept ?? 0) ? report({ errors, unused, warnings: text }) : report({ unused, errors: [...errors, ...text] });
}

/** Diese Clips laufen im Stand. */
const STANDING: readonly string[] = ["idle", "talk"];
/** Schrittlänge eines Clips. Auch ein anderer als `walk` darf die Figur durch den Raum tragen, negativ rückwärts. Was im Stand läuft, misst immer am stehenden Boden. */
function strideOf({ name, userData }: Figure["clips"][number]): { stride: number; errors: string[] } {
  const given = userData.stride as unknown;
  if (STANDING.includes(name)) return { stride: 0, errors: given === undefined ? [] : [`Clip „${name}“ nennt extras.stride, läuft aber im Stand`] };
  if (typeof given === "number") return { stride: given, errors: [] };
  if (name === "walk") return { stride: 0, errors: ["walk ohne extras.stride"] };
  return { stride: 0, errors: given === undefined ? [] : [`Clip „${name}“: extras.stride ist keine Zahl`] };
}

/** Füße in einem Clip */
function checkSteps(figure: Figure, clip: Figure["clips"][number], delivered: boolean, accept?: number): Findings {
  const walks = clip.name === "walk", { stride, errors } = strideOf(clip), steps = measureSteps(figure, clip.name, clip.duration, stride, 96, delivered);
  const out = checkSlip(clip.name, steps.slip, walks ? accept : undefined);
  out.errors.push(...errors);
  if (steps.sink > LIMITS.sink) out.errors.push(`Clip „${clip.name}“: Sohle steckt ${(steps.sink * 1000).toFixed(0)} mm im Boden`);
  return walks ? { ...out, info: `Gang rutscht ${(steps.slip * 1000).toFixed(0)} mm, ` } : out;
}

function checkOutline(figure: Figure, { id, silhouette }: FigureSpec, svg: string): Findings {
  if (!silhouette) return report();
  const list = compare(figure, svg);
  return report({
    errors: list.filter((o) => o.score < silhouette[o.view]).map((o) => `Umriss ${o.view} ${o.score.toFixed(3)}, Schwelle ${silhouette[o.view]}. Bild: npm run silhouette -- ${id} --out <datei.png>`),
    info: `Umriss ${list.map((o) => o.score.toFixed(3)).join(" / ")}, `,
  });
}

async function checkSkirt(glb: Uint8Array, spec: FigureSpec): Promise<Findings> {
  if (!spec.chains.some((c) => c.name === "skirt")) return report();
  const errors: string[] = [], own = await loadFigure(glb), list = own.clips.map((c) => measureSkirt(own, spec, c.name, 60, 5));
  for (const r of list) {
    if (r.depth > LIMITS.skirt) errors.push(`Clip „${r.clip}“: Bein steht bei ${r.at.toFixed(2)} s ${(r.depth * 1000).toFixed(0)} mm durch den Rock, erlaubt sind ${LIMITS.skirt * 1000}`);
    if (r.arm > LIMITS.skirt) errors.push(`Clip „${r.clip}“: Arm oder Requisite steckt bei ${r.armAt.toFixed(2)} s ${(r.arm * 1000).toFixed(0)} mm im Rock, erlaubt sind ${LIMITS.skirt * 1000}`);
  }
  return report({ errors, info: `Bein im Rock höchstens ${(Math.max(...list.map((r) => r.depth)) * 1000).toFixed(0)} mm, ` });
}

async function checkTrain(glb: Uint8Array, spec: FigureSpec): Promise<Findings> {
  if (!spec.chains.some((c) => c.name === "train")) return report();
  const errors: string[] = [], own = await loadFigure(glb), list = own.clips.flatMap(({ name }) => (name === "idle" || name === "walk" ? [false, true] : [false]).map((turn) => measureTrain(own, spec, name, { turn, every: 4 })));
  for (const r of list) for (const [what, depth, at] of [["Rock", r.skirt, r.skirtAt], ["Bein", r.leg, r.legAt]] as const) if (depth > LIMITS.train) errors.push(`Clip „${r.clip}“: ${what} steht bei ${at.toFixed(2)} s ${(depth * 1000).toFixed(0)} mm durch die Schleppe, erlaubt sind ${LIMITS.train * 1000}`);
  return report({ errors });
}

const checkWidth = (width: number, most: number) => report({ errors: width > most ? [`${(width * 100).toFixed(1)} cm breit in Ruhe, erlaubt sind ${most * 100}`] : [] });

function checkTriangles(triangles: number, { role }: FigureSpec, detail?: Detail): Findings {
  const over = overLimit(triangles, role, detail);
  return report({ errors: over ? [over] : [] });
}

export type Options = { /** Welche Fassung, ohne Angabe `normal` */ detail?: Detail; /** Übernommen mit `npm run figur` */ delivered?: boolean; /** Clips aus dem Steckbrief einer gelieferten Figur mit ihrer Länge */ promised?: Record<string, number>; /** Was anpassung.json mit Begründung hinnimmt */ changes?: Pick<Changes, "gait" | "cloth">; svg?: string };
/** Misst eine Fassung. Ob ein ungenutzter Eintrag ein Fehler ist, hängt an beiden Fassungen (figureVersions.ts). */
export async function measureFigure(glb: Uint8Array, spec: FigureSpec, animations: Record<string, { duration: number }>, { detail, delivered = false, promised, changes = {}, svg = spec.silhouette ? originalSvg(spec.id) : "" }: Options = {}): Promise<Findings> {
  const figure = await loadFigure(glb), lengths = Object.entries({ ...Object.fromEntries(Object.entries(animations).map(([n, a]) => [n, a.duration])), ...spec.clips });
  const width = widthAtRest(figure), triangles = trianglesOf(figure);
  const parts = [
    checkTriangles(triangles, spec, detail),
    checkSkeleton(figure, lengths, bonesOf(spec.id, delivered)),
    checkTwice(animations, spec),
    checkTimes(figure),
    promised ? checkPromised(figure, promised) : report(),
    delivered ? checkDelivery(figure) : report(),
    ...figure.clips.map((clip) => checkSteps(figure, clip, delivered, delivered ? changes.gait?.accept : undefined)),
    checkWidth(width, spec.maxWidth),
    checkOutline(figure, spec, svg),
    delivered ? await checkCloth(glb, spec, changes.cloth) : report(),
    await checkSkirt(glb, spec),
    await checkTrain(glb, spec),
  ];
  return { unused: parts.flatMap((p) => p.unused), errors: parts.flatMap((p) => p.errors), warnings: parts.flatMap((p) => p.warnings), info: `${parts.map((p) => p.info).join("")}${(width * 100).toFixed(1)} cm breit, ${triangles.toLocaleString("de-DE")} Dreiecke` };
}

/** Prüft eine Figur, die es nur in einer Fassung gibt. */
export async function checkFigure(...of: Parameters<typeof measureFigure>): Promise<Report> {
  const { unused, errors, ...rest } = await measureFigure(...of);
  return { ...rest, errors: [...errors, ...unused.map((u) => u.text)] };
}
