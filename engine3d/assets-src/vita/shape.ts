// Form der neuen Vita: welche Teile neu entstehen, was aus der Vorlage bleibt und wie fein beides wird (detail.ts).
// Für die nächste Figur: hier steht der Ablauf. Teile, die neu entstehen, in `partsOf` und `ready` eintragen, dazu in `FRESH`.
import { hiddenOf, slim, type Slim } from "./model.ts";
import { NETS, type Net } from "./parts.ts";
import type { Source, SourceName } from "./source.ts";
import type { Detail } from "../kit/figur/limits.ts";
import { counted } from "../kit/figur/density.ts";
import { DENSITY, ROLE, type Density } from "./detail.ts";
import { growHair } from "./hair.ts";
import { shapeHands } from "../kit/figur/hand.ts";
import { longerNeck } from "./regrip.ts";
import { sculpted, SEAMS, SPLIT } from "./sculpt.ts";
import { sewSkirt } from "./skirt.ts";
import { seamsOn } from "../kit/figur/seams.ts";
import { buildLoop } from "./belt.ts";
import { trainTrim } from "./train.ts";
import type { FreshPart, RGB } from "../kit/figur/shape.ts";

/** Netze der Vorlage. Der Strumpf ist ein eigener Stoff, Falten brauchen feinere Grenzen beim Vereinfachen. */
const netsFor = ({ mm }: Density): Net[] => NETS.flatMap((net): Net[] => {
  if (net.name !== "stoff-dunkel") return [net];
  const { strumpf, ...parts } = net.parts;
  return [{ ...net, parts }, { ...net, name: "strumpf", parts: { strumpf: strumpf! } }];
}).map((net) => ({ ...net, ...(net.name === "trank" ? { glow: 0.55 } : {}), /* satt grün statt weiß */ parts: Object.fromEntries(Object.entries(net.parts).map(([n, limit]) => [n, { ...limit, mm: mm[n as SourceName] ?? limit.mm }])) }));

/** Die Liste der nie sichtbaren Dreiecke zählt in der Vorlage, geteilte Dreiecke liegen zu viert. */
const FRESH: ReadonlySet<string> = new Set(["haut", "haar", "rock", "rock-hell"]);
const hide: typeof hiddenOf = (name) => { if (FRESH.has(name)) return () => false; const hidden = hiddenOf(name); return SPLIT.has(name) ? (t) => hidden(t >> 2) : hidden; };
/** Diese Teile entstehen neu und bleiben, wie sie sind. */
const whole = (part: FreshPart<SourceName>): Slim => ({ part, keep: Uint32Array.from({ length: part.position.length / 3 }, (_, i) => i), index: part.index, error: 0 });

export type Shaped = { source: Source; nets: { net: Net; slims: Slim[] }[] };
/** Alle Teile in der Bindehaltung, vor dem Vereinfachen */
export function partsOf(original: Source, density: Density): Map<SourceName, FreshPart<SourceName>> {
  const parts: Map<SourceName, FreshPart<SourceName>> = sculpted(original), old = (name: SourceName) => original.parts.get(name)!, add = (name: string, part: FreshPart) => parts.set(name as SourceName, part as FreshPart<SourceName>);
  const skirt = sewSkirt(old("rock"), old("rock-hell"), density.skirt);
  add("naht", seamsOn(parts.get("korsett")!, { name: "naht", turns: SEAMS, low: 1.024, high: 1.166 })); add("spitze", trainTrim(parts.get("schleppe")!, skirt["rock-hell"], density.train));
  add("haar", growHair(old("haar"), density.hair)); add("haut", shapeHands(original, old("haut"))); add("rock", skirt.rock); add("rock-hell", skirt["rock-hell"]);
  add("schlaufe", buildLoop([...old("leder").color.subarray(0, 3)] as unknown as RGB, original.bones.findIndex((b) => b.name === "hips")));
  for (const [name, part] of parts) parts.set(name, longerNeck(original, part));
  return parts;
}
export async function shapeVita(original: Source, detail: Detail): Promise<Shaped> {
  const density = DENSITY[detail], parts = partsOf(original, density), source = { ...original, parts }, made: Shaped["nets"] = [], ready: Record<string, string[]> = { haar: ["haar"], "stoff-dunkel": ["rock"], "stoff-hell": ["rock-hell", "naht", "spitze"], "leder-hell": ["schlaufe"], /* jeder Punkt trägt Auge und Bogen */ lichter: ["augenlicht"] };
  for (const net of netsFor(density)) {
    const own = ready[net.name] ?? [], rest = Object.fromEntries(Object.entries(net.parts).filter(([n]) => !own.includes(n)));
    made.push({ net, slims: [...(await slim(source, { ...net, parts: rest }, hide)), ...own.map((n) => whole(parts.get(n as SourceName)!))] });
  }
  counted({ figure: "Vita", role: ROLE }, made.flatMap(({ slims }) => slims), detail);
  return { source, nets: made };
}
export const trianglesOf = ({ nets }: Shaped): number => nets.reduce((sum, { slims }) => sum + slims.reduce((s, x) => s + x.index.length / 3, 0), 0);
