// Regeln für eine Figur (docs/figuren-bauen.md). Gibt Verstöße als Text zurück.
import type { FigureSpec } from "../../src/world/characterRig.ts";
import { loadFigure, measureSteps } from "./figure.ts";
import { compare, originalSvg } from "./silhouette.ts";
import { measureSkirt } from "./skirt.ts";
import { measureTrain } from "./train.ts";

const SIDES = ["l", "r"], REQUIRED = ["root", "hips", "spine", "chest", "neck", "head", "jaw", ...["shoulder", "upperarm", "forearm", "hand", "thigh", "shin", "foot", "toe"].flatMap((n) => SIDES.map((s) => `${n}_${s}`))];
/** Gelenke je Figur. Mehr hat nur Vita: Finger, Rock, Schleppe und Haar. */
const MAX_BONES: Record<string, number> = { vita: 90 }, BONES = 60, MAX_SLIP = 0.01, MAX_SINK = 0.004, MAX_THROUGH = 0.01, /** Schleppe: Schon ein paar Millimeter sind darauf als Loch zu sehen. */ MAX_TRAIN = 0.004;
/** Clips, die es im 2D-Original nicht gibt. */
const EXTRA: Record<string, Record<string, number>> = {
  lio: { reach: 0.7, turn: 0.4 },
  hubert: { "fegen-ruhig": 2.4 },
  vita: { reach: 0.7, kolben: 6 },
  kolben: { wippen: 2, "ohren-zu": 3, spielen: 2.4, notieren: 4 },
};

export async function checkFigure(glb: Uint8Array, spec: FigureSpec, animations: Record<string, { duration: number }>, svg = spec.silhouette ? originalSvg(spec.id) : ""): Promise<{ errors: string[]; info: string }> {
  const errors: string[] = [], figure = await loadFigure(glb), missing = REQUIRED.filter((n) => !figure.bones.includes(n));
  if (missing.length) errors.push(`Gelenke fehlen: ${missing.join(", ")}`);
  const most = MAX_BONES[spec.id] ?? BONES;
  if (figure.bones.length > most) errors.push(`${figure.bones.length} Gelenke, erlaubt sind ${most}`);
  for (const [name, seconds] of Object.entries({ ...Object.fromEntries(Object.entries(animations).map(([n, a]) => [n, a.duration])), ...EXTRA[spec.id] })) {
    const clip = figure.clips.find((c) => c.name === name);
    if (!clip) errors.push(`Clip „${name}“ fehlt`);
    else if (Math.abs(clip.duration - seconds) > 0.002) errors.push(`Clip „${name}“ dauert ${clip.duration.toFixed(3)} s, Soll ${seconds}`);
  }
  let info = "";
  const walk = figure.clips.find((c) => c.name === "walk"), stride = walk?.userData.stride as unknown;
  if (walk && typeof stride !== "number") errors.push("walk ohne extras.stride");
  for (const clip of figure.clips) {
    const steps = measureSteps(figure, clip.name, clip.duration, clip === walk && typeof stride === "number" ? stride : 0, 96);
    if (steps.slip > MAX_SLIP) errors.push(`Clip „${clip.name}“: Fuß rutscht ${(steps.slip * 100).toFixed(1)} cm, erlaubt ist 1`);
    if (steps.sink > MAX_SINK) errors.push(`Clip „${clip.name}“: Sohle steckt ${(steps.sink * 1000).toFixed(0)} mm im Boden`);
    if (clip === walk) info = `Gang rutscht ${(steps.slip * 1000).toFixed(0)} mm, `;
  }
  // Breite auch im Stand, wenn er atmet und das Gewicht verlagert
  const idle = figure.clips.find((c) => c.name === "idle"), widths = [figure.points(), ...(idle ? [0, 0.25, 0.5, 0.75].map((t) => figure.points("idle", t * idle.duration)) : [])].map((p) => { let low = Infinity, high = -Infinity; for (let i = 0; i < p.length; i += 3) { low = Math.min(low, p[i]); high = Math.max(high, p[i]); } return high - low; }), width = Math.max(...widths);
  if (width > spec.maxWidth) errors.push(`${(width * 100).toFixed(1)} cm breit in Ruhe, erlaubt sind ${spec.maxWidth * 100}`);
  if (spec.silhouette) {
    const list = compare(figure, svg);
    for (const o of list) if (o.score < spec.silhouette[o.view]) errors.push(`Umriss ${o.view} ${o.score.toFixed(3)}, Schwelle ${spec.silhouette[o.view]}. Bild: npm run silhouette -- ${spec.id} --out <datei.png>`);
    info += `Umriss ${list.map((o) => o.score.toFixed(3)).join(" / ")}, `;
  }
  if (spec.chains.some((c) => c.name === "skirt")) {
    const own = await loadFigure(glb), list = figure.clips.map((c) => measureSkirt(own, spec, c.name, 60, 5));
    for (const r of list) {
      if (r.depth > MAX_THROUGH) errors.push(`Clip „${r.clip}“: Bein steht bei ${r.at.toFixed(2)} s ${(r.depth * 1000).toFixed(0)} mm durch den Rock, erlaubt sind ${MAX_THROUGH * 1000}`);
      if (r.arm > MAX_THROUGH) errors.push(`Clip „${r.clip}“: Arm oder Requisite steckt bei ${r.armAt.toFixed(2)} s ${(r.arm * 1000).toFixed(0)} mm im Rock, erlaubt sind ${MAX_THROUGH * 1000}`);
    }
    info += `Bein im Rock höchstens ${(Math.max(...list.map((r) => r.depth)) * 1000).toFixed(0)} mm, `;
  }
  if (spec.chains.some((c) => c.name === "train")) {
    const own = await loadFigure(glb), list = figure.clips.flatMap(({ name }) => (name === "idle" || name === "walk" ? [false, true] : [false]).map((turn) => measureTrain(own, spec, name, { turn, every: 4 })));
    for (const r of list) for (const [what, depth, at] of [["Rock", r.skirt, r.skirtAt], ["Bein", r.leg, r.legAt]] as const) if (depth > MAX_TRAIN) errors.push(`Clip „${r.clip}“: ${what} steht bei ${at.toFixed(2)} s ${(depth * 1000).toFixed(0)} mm durch die Schleppe, erlaubt sind ${MAX_TRAIN * 1000}`);
  }
  return { errors, info: `${info}${(width * 100).toFixed(1)} cm breit` };
}
