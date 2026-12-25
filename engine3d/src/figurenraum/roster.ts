// Welche Figuren es gibt, wie sie und ihre Bewegungen auf Deutsch heißen und wer daneben steht. Ohne Browser.
import { fineOf } from "../../assets-src/kit/figur/limits.ts";
import type { FigureSpec } from "../world/characterRig.ts";
import type { Delivery } from "./lieferung.ts";

/** Eine Figur des Bestands oder einer Lieferung. Beide gehen von hier an denselben Weg. */
export type Entry = {
  /** Eindeutig auf der Seite, steht in der Adresse */ key: string;
  name: string;
  /** Adresse der gebauten GLB */ glb: string;
  /** Adresse der feinen Fassung, wenn es eine gibt */ fine?: string;
  spec: FigureSpec;
  /** Lauftempo in m/s */ speed: number;
  delivered?: boolean;
};

type Character = { name: string; /** Einheiten je Sekunde */ speed: number };
/** Tempo einer Lieferung ohne Angabe, wie ein ruhiger Gang */
const SPEED = 1.1, METERS_PER_UNIT = 0.005;
const PREFIX = "neu-";

const CLIPS: Record<string, string> = { idle: "Stehen", talk: "Sprechen", walk: "Gehen", reach: "Greifen", turn: "Umdrehen", "ohren-zu": "Ohren zuhalten", "fegen-ruhig": "Fegen, ruhig", kolben: "Kolben schwenken" };
/** Anzeigename einer Bewegung. Eigene Namen aus der Lieferung bleiben erkennbar. */
export const clipName = (clip: string) => CLIPS[clip] ?? (clip.charAt(0).toUpperCase() + clip.slice(1)).replaceAll("-", " ");

/** `built`: gebaute GLB. Was keine hat, lässt sich nicht zeigen. */
export function stockEntries(specs: ReadonlyMap<string, FigureSpec>, characters: ReadonlyMap<string, Character>, built: readonly string[]): Entry[] {
  return [...specs].filter(([id]) => built.includes(id)).map(([id, spec]) => {
    const own = characters.get(id);
    return { key: id, name: own?.name ?? clipName(id), glb: `/${id}.glb`, ...(built.includes(fineOf(id)) && { fine: `/${fineOf(id)}.glb` }), spec, speed: own ? own.speed * METERS_PER_UNIT : SPEED };
  }).sort((a, b) => a.name.localeCompare(b.name, "de"));
}

/** Nimmt geprüfte Lieferungen auf. Dieselbe Figur ein zweites Mal geliefert ersetzt die erste. */
export function withDeliveries(entries: readonly Entry[], deliveries: readonly Delivery[]): Entry[] {
  const fresh = deliveries.flatMap(({ id, name, figure }): Entry[] => {
    if (!figure) return [];
    const known = entries.find((e) => e.key === id);
    return [{ key: PREFIX + id, name: `${name} (deine Datei)`, glb: figure.glb, ...(figure.fine && { fine: figure.fine }), spec: figure.spec, speed: known?.speed ?? SPEED, delivered: true }];
  });
  return [...fresh, ...entries.filter((e) => !fresh.some((f) => f.key === e.key))];
}

/** Schlüssel der feinen Fassung in der Vorstellung. Das Zeichen kommt in keiner Adresse vor, wählen lässt sie sich so nicht. */
export const fineKey = (key: string) => `${key}#fein`;
/** Was für eine Figur zu laden ist: die normale Fassung und, wenn es sie gibt, die feine */
export const versionsOf = (entry: Entry): Entry[] => [entry, ...(entry.fine ? [{ ...entry, key: fineKey(entry.key), glb: entry.fine }] : [])];

/** War das eine Lieferung? Nach dem Neuladen ist sie weg, das soll die Seite sagen können. */
export const wasDelivered = (key: string) => key.startsWith(PREFIX);

export function chooseFigure(entries: readonly Entry[], wanted: string): Entry {
  const found = entries.find((e) => e.key === wanted) ?? entries.find((e) => PREFIX + e.key === wanted) ?? entries.find((e) => e.key === "vita") ?? entries[0];
  if (!found) throw new Error("figurenraum.no-figures: Es ist keine Figur gebaut. Bitte einmal „npm run assets“ ausführen.");
  return found;
}

type Shown<B> = { versions(key: string): { normal: B } | undefined; hero: { body: B } };
/**
 * Körper der gewählten Figur für das Bedienfeld. `hero` ist beim Zeichnen nach einem Wechsel noch die vorige: React zeichnet, bevor
 * `show.set` läuft. Sie gilt nur, wenn die gewählte nicht geladen ist.
 */
export const bodyFor = <B>(show: Shown<B>, key: string): B => show.versions(key)?.normal ?? show.hero.body;

/** Wer daneben steht: nie die Figur selbst, dann springt die nächste ein. Leer heißt niemand. */
export function chooseOther(entries: readonly Entry[], wanted: string, shown: string): Entry | undefined {
  if (!wanted) return undefined;
  const others = entries.filter((e) => e.key !== shown);
  return others.find((e) => e.key === wanted) ?? others.find((e) => e.key === "lio") ?? others[0];
}

export const chooseClip = (clips: readonly string[], wanted: string): string => (clips.includes(wanted) ? wanted : clips.includes("idle") ? "idle" : clips[0]!);
