// Schalter der Spielseite in der Adresse, für Bilder, Tests und zum Ausprobieren.
import { ANTIALIAS, type Antialias } from "../render/antialias.ts";
import { CALM_MODES, type CalmMode } from "../render/calmMeshes.ts";
import { readPatterns, type Patterns } from "../materials/patterns.ts";
import { STAGES, type StageName } from "../materials/night.ts";
import type { SavedState } from "@engine/core/schema/state.ts";
import type { Look } from "../world/figureLook.ts";
import { readGraphicsAddress, type GraphicsAddress } from "./graphicsStore.ts";
import { readPlayerAddress } from "./playerStore.ts";

export type GameOptions = {
  /** `quality` und `gfx`: gehen vor dem Speicher und werden nicht gespeichert */
  graphics: GraphicsAddress;
  /** `kanten`: anderer Kantenfilter, nur für Vergleiche. `aus`: ohne Filter und ohne Versatz der Projektion */
  antialias?: Antialias | "aus";
  /** `raster=aus`: ohne das Rauschen gegen Farbstufen, nur für Vergleiche */
  dithering: boolean;
  /** `muster`: Oberflächen ohne Muster, nur zum Messen */
  patterns?: Patterns;
  /** `stimmung`: überall diese Bildstimmung, `neutral` das unveränderte Bild, `aus` ohne den Schritt in der Bildkette, zum Messen */
  mood?: string;
  /** `schatten=immer`: jede Schattenkarte jedes Bild ganz neu, zum Vergleichen und Messen (render/shadowCache.ts) */
  freshShadows: boolean;
  /** `ruhe=aus`: jedes Netz rechnet jedes Bild voll. `ruhe=pruefen`: meldet, was dabei stehen geblieben wäre (render/calmMeshes.ts) */
  calm: CalmMode;
  /** `wandel=<name>:<stand>`: hält eine Verwandlung des Startraums zwischen 0 und 1 fest. `wandel=aus`: ohne die zweite Fassung der Materialien, zum Messen */
  change?: { id: string; at: number | "aus" };
  forceWebGL: boolean;
  /** `ui=0`: ohne Oberfläche, für Bilder */
  ui: boolean;
  /** Titel beim Start. Entfällt mit `ui=0`, mit `room` und mit `title=0`. */
  title: boolean;
  /** Startraum statt game.json, mit `flags` und `items`. Der Raum beginnt dann in Ruhe, `onEnter` läuft nicht. */
  room?: string;
  /** `raeume=<n>`: höchstens so viele Räume im Speicher, auch Nachbarn gehen. Nur für Tests */
  rooms?: number;
  /** `licht=alt`: ohne gebackenes Licht, für Vergleichsbilder bis zum Ende des Lichtpakets */
  oldLight: boolean;
  /** `figur`: wen man spielt (Demo: lio, vita), geht vor dem Speicher und wird nicht gespeichert */
  player?: string;
  /** `figuren=dunkel|farbig`: geht vor dem Speicher und wird nicht gespeichert */
  figures?: Look;
  /** `leistung=1|0`: Performance-Overlay, geht vor dem Speicher und wird nicht gespeichert */
  meter?: boolean;
  /** `fluessigkeit=alt`: Flüssigkeiten der Figuren wie in den Clips, zum Vergleichen und Messen */
  oldLiquids: boolean;
  /** `stufe=fremd|angesprochen|bekannt`: alle Figuren außer der Spielfigur auf dieser Stufe, für Bilder */
  stage?: StageName;
  flags: string[];
  items: string[];
  /** Spielstand, mit dem es beginnt. Kommt nie aus der Adresse, sondern aus dem Speicher (saving/session.ts). */
  saved?: SavedState;
  /** `saved` ist der Anfang eines Kapitels: `onEnter` seines Raums läuft noch (docs/vertrag/kapitelwechsel.md). */
  opens?: boolean;
};

const list = (v: string | null) => (v ?? "").split(",").filter(Boolean);

function readRooms(rooms: string | null): { rooms?: number } {
  if (rooms === null) return {};
  if (!/^([2-9]|[1-9]\d+)$/.test(rooms)) throw new Error(`Unbekannte raeume „${rooms}“. Erwartet eine Zahl ab 2, denn bei einer Türfahrt sind zwei zu sehen`);
  return { rooms: Number(rooms) };
}

function readCalm(wanted: string | null): CalmMode {
  const calm = CALM_MODES.find((m) => m === (wanted ?? "an"));
  if (!calm) throw new Error(`Unbekannte ruhe „${wanted}“. Es gibt: ${CALM_MODES.join(", ")}`);
  return calm;
}

export function readGameOptions(search: string): GameOptions {
  const q = new URLSearchParams(search), backend = q.get("backend") ?? "webgpu", room = q.get("room");
  if (backend !== "webgpu" && backend !== "webgl") throw new Error(`Unbekanntes backend „${backend}“. Es gibt: webgpu, webgl`);
  const light = q.get("licht") ?? "neu";
  if (light !== "neu" && light !== "alt") throw new Error(`Unbekanntes Licht „${light}“. Es gibt: neu, alt`);
  const edges = q.get("kanten"), antialias = ([...ANTIALIAS, "aus"] as const).find((k) => k === edges);
  if (edges !== null && !antialias) throw new Error(`Unbekannter Kantenfilter „${edges}“. Es gibt: ${ANTIALIAS.join(", ")}, aus`);
  const dither = q.get("raster"), patterns = q.get("muster"), mood = q.get("stimmung");
  if (dither !== null && dither !== "aus") throw new Error(`Unbekanntes raster „${dither}“. Es gibt: aus`);
  const shadows = q.get("schatten");
  if (shadows !== null && shadows !== "immer") throw new Error(`Unbekannte schatten „${shadows}“. Es gibt: immer`);
  const liquids = q.get("fluessigkeit") ?? "neu";
  if (liquids !== "neu" && liquids !== "alt") throw new Error(`Unbekannte fluessigkeit „${liquids}“. Es gibt: neu, alt`);
  const wandel = q.get("wandel"), [, changeId = "", changeAt = ""] = /^([^:]+):([\d.]+)$/.exec(wandel ?? "") ?? [], change = wandel === "aus" ? { id: "", at: "aus" as const } : { id: changeId, at: Number(changeAt) };
  if (wandel !== null && wandel !== "aus" && !(changeId && change.at as number <= 1)) throw new Error(`Unbekannter wandel „${wandel}“. Erwartet aus oder <name>:<stand von 0 bis 1>, z. B. putto:0.5`);
  const look = q.get("figuren"), figures = (["dunkel", "farbig"] as const).find((l) => l === look), wanted = q.get("stufe"), stage = STAGES.find((s) => s === wanted);
  if (look !== null && !figures) throw new Error(`Unbekanntes Aussehen „${look}“. Es gibt: farbig, dunkel`);
  if (wanted !== null && !stage) throw new Error(`Unbekannte Stufe „${wanted}“. Es gibt: ${STAGES.join(", ")}`);
  const meter = q.get("leistung");
  if (meter !== null && meter !== "0" && meter !== "1") throw new Error(`Unbekannte leistung „${meter}“. Es gibt: 0, 1`);
  return { ...readRooms(q.get("raeume")), ...(meter === null ? {} : { meter: meter === "1" }), ...(figures ? { figures } : {}), ...readPlayerAddress(q), ...(stage ? { stage } : {}), dithering: dither !== "aus", freshShadows: shadows === "immer", calm: readCalm(q.get("ruhe")), ...(patterns === null ? {} : { patterns: readPatterns(patterns) }), ...(antialias ? { antialias } : {}), ...(mood === null ? {} : { mood }), ...(wandel === null ? {} : { change }), graphics: readGraphicsAddress(q), oldLight: light === "alt", oldLiquids: liquids === "alt", forceWebGL: backend === "webgl", ui: q.get("ui") !== "0", title: q.get("ui") !== "0" && !room && q.get("title") !== "0", flags: list(q.get("flags")), items: list(q.get("items")), ...(room ? { room } : {}) };
}
