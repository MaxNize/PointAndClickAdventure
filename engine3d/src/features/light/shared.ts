// Lampen, die aus derselben Öffnung scheinen: abends die Sonne, nachts der Mond, beide durch das Opaion der Rotunde. Die
// zweite nennt mit `with` die erste und nimmt deren Ort, Ziel und Schatten, also auch deren Platz. levels.ts addiert Farbe und
// Stärke. In der Lichtdatei hat sie eine eigene Schicht. Steht nicht in values.ts, denn das zählt zum Schlüssel jedes Raums.
//
// Mit `seat` löst eine Lampe an einem anderen Ort die genannte ab, auf der Bühne der Verfolger das Saallicht: Solange sie an
// ist, gehört ihr der Platz samt Schattenkarte, die andere ist aus (levels.ts). Es wechseln nur Werte, nie die Lampenliste.
import type { Light, Look } from "../../world/schema.ts";
import { roomLight, type LightSpec, type RoomLight } from "./values.ts";

export type Extras = {
  /** Lampe, aus deren Öffnung diese scheint */ with?: string;
  /** Weiterer Stand derselben Sonne: mit `with` und eigenem Ort (stands.ts) */ stand?: true;
  /** Lampe, deren Platz diese übernimmt, solange sie an ist */ seat?: string;
  /** Nur mit `with` oder `seat`: Stärke der Lichtbahn gegen die der anderen Lampe */ shaft?: number;
  /** Halbe Kantenlänge (m) des Schattenkastens einer Sonne. Was außerhalb liegt, gilt als beschienen. */ box?: number;
  /**
   * Beginn der Schattenkarte eines Kegels (m ab Lampe). Steht die Lampe weit weg, gehört er dicht vor das erste Teil, das
   * Schatten wirft: Die Tiefe wird sonst so grob, dass Schatten sich ablösen und gemustert sind.
   */ near?: number;
  /** Knoten mit dem Farbbild der Scheibe, durch die das Hauptlicht scheint (glass.ts) */ glass?: string;
  /** Übergabe (`gives` in szenen.json), an der die Lampe hängt (carried.ts) */ carried?: string | Carried;
};
/** Versatz in Metern vom Gegenstand aus, `ahead` in Blickrichtung dessen, der ihn hält */
export type Carried = { give: string; ahead?: number; up?: number };
const extras = (spec: LightSpec) => spec as LightSpec & Extras;
/** Name der Lampe, deren Öffnung sich diese teilt (`with`) */
export const partnerOf = (spec: LightSpec): string | undefined => extras(spec).with;
/** Partnerin mit eigenem Ort, ein weiterer Stand der Sonne */
export const isStand = (spec: LightSpec): boolean => extras(spec).stand === true;
/** Name der Lampe, die diese ablöst (`seat`) */
export const seatOf = (spec: object): string | undefined => (spec as Extras).seat;
/** Name der Lampe, auf deren Platz diese sitzt. Sie braucht keinen eigenen. */
export const hostOf = (spec: LightSpec): string | undefined => partnerOf(spec) ?? seatOf(spec);
export const shaftOf = (spec: LightSpec): number => extras(spec).shaft ?? 1;
export const glassNodeOf = (spec: LightSpec): string | undefined => extras(spec).glass;
export const boxOf = (spec: LightSpec): number => extras(spec).box ?? 6.2;
/** Übergabe, mit der diese Lampe wandert */
export const carriedOf = (spec: LightSpec): Carried | undefined => { const { carried } = extras(spec); return typeof carried === "string" ? { give: carried } : carried; };
/** Wer eine Lampe trägt, hat den Kopf nur 0,3 bis 0,4 m daneben. Mit 0,5 fehlte sein Schatten. */
const CARRIED_NEAR = 0.2;
export const nearOf = (spec: LightSpec): number => extras(spec).near ?? (carriedOf(spec) === undefined ? 0.5 : CARRIED_NEAR);

const placed = (light: Light, { position, target }: Light): Light & Pick<Extras, "stand"> => (light.position ? { ...light, stand: true } : { ...light, position, target });
/** Setzt für jede Lampe mit `with` ohne eigenen Ort den der anderen ein, damit der Rechenschritt sie wie jede andere behandelt. */
export function joinLamps(room: string, lights: Readonly<Record<string, Light>> = {}): Record<string, Light> {
  return Object.fromEntries(Object.entries(lights).map(([name, light]) => {
    if (light.seat !== undefined) {
      const other = lights[light.seat];
      if (!other?.shadow || other.type !== "spot" || other.figures || other.seat !== undefined || Object.values(lights).filter((l) => l.seat === light.seat).length > 1) throw new Error(`light.seat-unknown: Lampe „${name}“ in „${room}“ braucht mit „seat“ einen „spot“ mit „shadow“, den nur sie ablöst, nicht „${light.seat}“`);
    }
    if (light.with === undefined) return [name, light];
    const host = lights[light.with];
    if (!host?.shadow || !host.position || host.type !== light.type || host.figures || light.layer === undefined || light.shadow) throw new Error(`light.with-unknown: Lampe „${name}“ in „${room}“ braucht „layer“ und mit „with“ eine Lampe derselben Art mit „shadow“ und „position“, nicht „${light.with}“`);
    return [name, placed(light, host)];
  }));
}

/** Lichtwerte eines Raums aus `lights.json`, für Spiel, Rechenschritt und Prüfung */
export const readLight = (room: string, file: { look?: Look | undefined; lights?: Readonly<Record<string, Light>> }): RoomLight => roomLight(room, { ...(file.look ? { look: file.look } : {}), lights: joinLamps(room, file.lights) });
