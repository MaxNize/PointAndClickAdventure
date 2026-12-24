// Adresse des Betrachters, z. B. viewer.html?asset=probe&view=schraeg&light=raum&rot=pivot:handrad:z:45
// Dieselbe Schreibweise gilt je Zelle im Kontaktblatt: "schraeg@pivot:handrad;light=studio&wire=1".
import { isQualityName, type QualityName } from "../render/quality.ts";
import type { Look } from "../world/figureLook.ts";

export type Vec = [number, number, number];
export const VIEWS = ["vorn", "rechts", "hinten", "links", "schraeg", "schraeg-links", "schraeg-hinten", "oben", "unten"] as const;
export type ViewName = (typeof VIEWS)[number];
export const CHANNELS = ["ao", "wear", "dirt", "tone", "normal"] as const;
export type Channel = (typeof CHANNELS)[number];
export const LIQUIDS = ["alt", "pendel", "neu"] as const;
export type LiquidMode = (typeof LIQUIDS)[number];
type AxisName = "x" | "y" | "z";

export type ViewerOptions = {
  asset: string;
  view: ViewName;
  /** Knoten, auf den die Kamera zielt, sonst das ganze Asset. */
  focus?: string;
  /** Abstand als Vielfaches, unter 1 ist näher. */
  zoom: number;
  /** Winkel um Y und Höhe in Grad, statt der festen Ansicht. */
  angle?: [number, number];
  from?: Vec; to?: Vec; fov: number;
  light: "raum" | "studio";
  quality: QualityName | "bild";
  webgl: boolean; wire: boolean; floor: boolean; hotspots: boolean; ruler: boolean; turn: boolean; ui: boolean;
  channel?: Channel;
  state?: string; clip?: string;
  /** Zeit in Sekunden für diese Ansicht. Damit zeigt ein Kontaktblatt mehrere Augenblicke. */
  time?: number;
  /** Figur wie im Spiel: Stoff schwingt, Blick und Griff gehen zu einem Ort. `rig=0` zeigt den nackten Clip. */
  rig: boolean; look?: Vec; reach?: Vec;
  /** `aussehen=dunkel`: dunkle Fassung einer Figur, die auch eine farbige hat. */ dressed: Look;
  /** Vitas Trank: `neu` wie im Spiel, `pendel` ohne das Material für Flüssigkeiten, `alt` ganz wie im Clip. */ liquid: LiquidMode;
  hide: string[]; show: string[];
  rotate: { node: string; axis: AxisName; degrees: number }[];
  move: { node: string; axis: AxisName; meters: number }[];
  /** Dreht um Z, Umdrehungen je Minute. */
  spin: { node: string; rpm: number }[];
  glow: { node: string; value: number }[];
  svg?: string; svghide: string[];
};

const KEYS = ["asset", "view", "focus", "zoom", "angle", "from", "to", "fov", "light", "quality", "backend", "wire", "floor", "hotspots", "ruler", "turn", "ui", "channel", "state", "clip", "time", "rig", "look", "reach", "aussehen", "fluessigkeit", "hide", "show", "rot", "move", "spin", "glow", "svg", "svghide"];

/** Liest die Adresse. Tippfehler sind ein Fehler, sonst zeigt ein Bild still etwas anderes als gedacht. */
export function readViewer(search: string): ViewerOptions {
  const q = new URLSearchParams(search);
  for (const key of q.keys()) if (!KEYS.includes(key)) throw new Error(`Unbekannter Schalter „${key}“. Es gibt: ${KEYS.join(", ")}`);
  const pick = <T extends string>(key: string, list: readonly T[], fallback: T): T => {
    const value = (q.get(key) ?? fallback) as T;
    if (!list.includes(value)) throw new Error(`${key}=${value} gibt es nicht. Möglich: ${list.join(", ")}`);
    return value;
  };
  const numbers = (key: string, count: number): number[] | undefined => {
    const text = q.get(key);
    if (text === null) return undefined;
    const values = text.split(",").map(Number);
    if (values.length !== count || values.some((v) => !Number.isFinite(v))) throw new Error(`${key} erwartet ${count} Zahlen mit Komma`);
    return values;
  };
  const flag = (key: string, fallback: boolean) => { const v = q.get(key); return v === null ? fallback : v !== "0"; };
  const list = (key: string) => (q.get(key) ?? "").split(",").filter(Boolean);
  // Knotennamen enthalten selbst „:“, deshalb von hinten zerlegen.
  const tail = (key: string, parts: number) => list(key).map((item) => {
    const bits = item.split(":"), rest = bits.splice(bits.length - parts, parts);
    if (!bits.length || !Number.isFinite(Number(rest[parts - 1]))) throw new Error(`${key}=${item}: erwartet Knoten${parts === 2 ? ":Achse" : ""}:Zahl`);
    return { node: bits.join(":"), rest };
  });
  const axis = (value: string): AxisName => { if (!/^[xyz]$/.test(value)) throw new Error(`Achse ${value} gibt es nicht`); return value as AxisName; };
  const quality = q.get("quality") ?? "bild";
  if (quality !== "bild" && !isQualityName(quality)) throw new Error(`Unbekannte Stufe: ${quality}`);
  return {
    asset: q.get("asset") ?? "probe", view: pick("view", VIEWS, "schraeg"), focus: q.get("focus") ?? undefined, zoom: numbers("zoom", 1)?.[0] ?? 1,
    angle: numbers("angle", 2) as [number, number] | undefined, from: numbers("from", 3) as Vec | undefined, to: numbers("to", 3) as Vec | undefined, fov: numbers("fov", 1)?.[0] ?? 28,
    light: pick("light", ["raum", "studio"] as const, "raum"), quality, webgl: pick("backend", ["webgpu", "webgl"] as const, "webgpu") === "webgl",
    wire: flag("wire", false), floor: flag("floor", true), hotspots: flag("hotspots", false), ruler: flag("ruler", false), turn: flag("turn", false), ui: flag("ui", true),
    channel: q.has("channel") ? pick("channel", CHANNELS, "ao") : undefined, state: q.get("state") ?? undefined, clip: q.get("clip") ?? undefined, time: numbers("time", 1)?.[0], rig: flag("rig", true), look: numbers("look", 3) as Vec | undefined, reach: numbers("reach", 3) as Vec | undefined, dressed: pick("aussehen", ["farbig", "dunkel"] as const, "farbig"), liquid: pick("fluessigkeit", LIQUIDS, "neu"), hide: list("hide"), show: list("show"),
    rotate: tail("rot", 2).map(({ node, rest }) => ({ node, axis: axis(rest[0]), degrees: Number(rest[1]) })), move: tail("move", 2).map(({ node, rest }) => ({ node, axis: axis(rest[0]), meters: Number(rest[1]) })),
    spin: tail("spin", 1).map(({ node, rest }) => ({ node, rpm: Number(rest[0]) })), glow: tail("glow", 1).map(({ node, rest }) => ({ node, value: Number(rest[0]) })),
    svg: q.get("svg") ?? undefined, svghide: list("svghide"),
  };
}

/** Zelle „ansicht@knoten;weitere=schalter“ auf die Grundadresse legen. */
export function withCell(search: string, cell: string): string {
  const q = new URLSearchParams(search), [head, extra = ""] = cell.split(/;(.*)/s), [view, focus] = head.split(/@(.*)/s);
  q.set("view", view);
  if (focus) q.set("focus", focus);
  for (const [key, value] of new URLSearchParams(extra)) q.set(key, value);
  return q.toString();
}
