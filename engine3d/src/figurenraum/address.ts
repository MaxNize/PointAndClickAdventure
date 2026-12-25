// Was der Figurenraum zeigt, steht ganz in der Adresse: Neuladen oder Weitergeben zeigt dasselbe Bild (FA-DEV-27).
// Nur Rechnung, ohne Browser. Unbekannte Werte fallen auf die Vorgabe zurück, ein alter Link öffnet also immer.
import type { Detail } from "../../assets-src/kit/figur/limits.ts";

export const ROOMS = ["studio", "werkstatt", "foyer", "galerie", "maschinenraum", "buehne"] as const;
export type RoomId = (typeof ROOMS)[number];
export const LOOKS = ["fremd", "angesprochen", "bekannt", "farbig"] as const;
export type LookId = (typeof LOOKS)[number];

export type View = {
  figure: string;
  /** Geprüfte eigene Figur, damit sie das Neuladen übersteht (`recallDelivery`) */
  file: string;
  /** Gewünschte Fassung der gewählten Figur. Gibt es sie nicht, steht die normale da */
  detail: Detail;
  room: RoomId;
  clip: string;
  /** Angehaltene Stelle in Sekunden, `undefined`: läuft */
  hold: number | undefined;
  tempo: number;
  loop: boolean;
  /** Drehung der Figur in Grad, 0 blickt zur Kamera */
  turn: number;
  /** Kamera: Höhe in Grad, Kreisen um die Figur in Grad, Nähe von −1 (weit) über 0 (ganze Figur) bis 1 (Gesicht) */
  pitch: number;
  circle: number;
  zoom: number;
  /** Ziehen bewegt die Kamera statt der Figur */
  orbit: boolean;
  spin: boolean;
  look: LookId;
  /** Zweite Figur, leer: keine */
  other: string;
  ruler: boolean;
  /** Klick auf den Boden schickt die Figur dorthin */
  walk: boolean;
  /** Standplatz im Grundriss, ohne Angabe der Platz des Raums */
  at: readonly [number, number] | undefined;
};

export const START: View = {
  figure: "", file: "", detail: "normal", room: "studio", clip: "idle", hold: undefined, tempo: 1, loop: true, turn: 20, pitch: 6, circle: 0, zoom: 0,
  orbit: false, spin: false, look: "bekannt", other: "vita", ruler: false, walk: false, at: undefined,
};

export const TEMPO = { min: 0.1, max: 2 } as const;
export const PITCH = { min: -8, max: 65 } as const;
export const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
/** Winkel in Grad in (−180, 180] */
export const wrap = (deg: number) => { const w = ((deg % 360) + 360) % 360; return w > 180 ? w - 360 : w; };
const round = (v: number, digits: number) => Number(v.toFixed(digits));

type Field<T> = { name: string; read(text: string): T | undefined; write(value: T): string };
const number = (name: string, min: number, max: number, digits = 1): Field<number> => ({
  name, write: (v) => String(round(v, digits)),
  read(text) { const v = Number(text); return text.trim() !== "" && Number.isFinite(v) ? clamp(v, min, max) : undefined; },
});
const angle = (name: string): Field<number> => ({ ...number(name, -1e6, 1e6), read(text) { const v = number(name, -1e6, 1e6).read(text); return v === undefined ? v : wrap(v); } });
const flag = (name: string): Field<boolean> => ({ name, write: (v) => (v ? "1" : "0"), read: (text) => (text === "1" ? true : text === "0" ? false : undefined) });
const oneOf = <T extends string>(name: string, all: readonly T[]): Field<T> => ({ name, write: (v) => v, read: (text) => all.find((v) => v === text) });
const word = (name: string): Field<string> => ({ name, write: (v) => v, read: (text) => (/^[\w-]*$/.test(text) ? text : undefined) });
const file: Field<string> = { name: "datei", write: (v) => v, read: (text) => (/^\/__figurenraum\/glb\/[\w-]+\/[\w-]+\.glb$/.test(text) ? text : undefined) };
const point: Field<View["at"]> = {
  name: "platz", write: (v) => (v ? v.map((n) => Math.round(n)).join(",") : ""),
  read(text) { const m = /^(-?\d+),(-?\d+)$/.exec(text); return m ? [Number(m[1]), Number(m[2])] : undefined; },
};

const FIELDS: { [K in keyof View]: Field<View[K]> } = {
  figure: word("figur"), file, detail: oneOf("modell", ["normal", "fein"]), room: oneOf("raum", ROOMS), clip: word("bewegung"), hold: number("zeit", 0, 600, 3) as Field<number | undefined>,
  tempo: number("tempo", TEMPO.min, TEMPO.max, 2), loop: flag("schleife"), turn: angle("drehung"), pitch: number("hoehe", PITCH.min, PITCH.max), circle: angle("kreis"), zoom: number("naehe", -1, 1, 3),
  orbit: flag("kamera"), spin: flag("drehteller"), look: oneOf("aussehen", LOOKS), other: word("neben"), ruler: flag("messlatte"), walk: flag("laufen"), at: point,
};
const KEYS = Object.keys(FIELDS) as (keyof View)[];

export function readAddress(search: string): View {
  const q = new URLSearchParams(search), out: Record<string, unknown> = { ...START };
  for (const key of KEYS) {
    const { name, read } = FIELDS[key], text = q.get(name), value = text === null ? undefined : read(text);
    if (value !== undefined) out[key] = value;
  }
  return out as View;
}

/** Nur, was von der Vorgabe abweicht, damit der Link kurz bleibt. */
export function writeAddress(view: View): string {
  const q = new URLSearchParams();
  for (const key of KEYS) {
    const { name, write } = FIELDS[key] as Field<unknown>, value = view[key];
    if (value !== undefined && write(value) !== (START[key] === undefined ? undefined : write(START[key]))) q.set(name, write(value));
  }
  const text = q.toString().replaceAll("%2C", ",").replaceAll("%2F", "/");
  return text && `?${text}`;
}
