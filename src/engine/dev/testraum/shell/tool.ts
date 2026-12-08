// Erweiterungspunkte des Testraums (FA-DEV-17, Architektur: Testraum). Ein Werkzeug ist ein Ordner
// `werkzeuge/<gruppe>/<werkzeug>/` mit `index.ts`, dessen Default-Export ein `TestraumTool` ist. werkzeuge.ts findet
// alle per import.meta.glob, keine gemeinsame Datei muss sich ändern. Hier stehen die Typen und reine Funktionen, die
// die Shell daraus macht: Reihenfolge, Ableitungsschritte, Uhr, Reiter und Zeigerereignisse. Ohne DOM, in Node testbar.
import type { ComponentType } from "react";
import type { ContentIndex } from "../../../core/content/load.ts";
import type { Clock } from "../../../core/runtime/clock.ts";
import type { RuntimeError } from "../../../core/runtime/events.ts";
import { PLAYER, type Runtime } from "../../../core/runtime/runtime.ts";
import type { ContentError, Point } from "../../../core/schema/index.ts";
import type { BuiltRoom } from "../../../render/roomSvg.ts";
import type { DeriveStep } from "../buehne/derive.ts";
import { STAGE_ID } from "../buehne/studio.ts";
import { placedKey } from "../setup/capture.ts";
import type { Placement, SetupChange, TestraumSetup } from "../setup/setup.ts";

export type TestraumContext = {
  /** Geladener Inhalt mit allen Fehlern des Validators, unabhängig von der Bühne */
  base: { content: ContentIndex; errors: readonly ContentError[] };
  /** Abgeleiteter Inhalt der Laufzeit: genau ein Raum `_buehne` */
  content: ContentIndex;
  setup: TestraumSetup;
  /** Nur Definitionen oder Werkzeug-Einstellungen: dieselbe Laufzeit bekommt neuen Inhalt. Ändert sich die Aufstellung, wie `restage`. */
  update(change: SetupChange): void;
  /** Aufstellung ändern: Posen aus der Laufzeit übernehmen, Setup ändern, neue Laufzeit (Epoche + 1). */
  restage(change: SetupChange): void;
  runtime: Runtime;
  /** Gezeichnete Bühne, `undefined`, solange sie nicht steht oder ihr Aufbau scheiterte */
  scene: BuiltRoom | undefined;
  /** Gewählter Akteur (Schlüssel wie `data-actor`), anfangs `player`. Verschwindet er, wieder `player`. */
  selected: string;
  select(actor: string): void;
  /** Aktiver Hauptreiter: `STAGE_TAB` oder die `id` eines Werkzeugs mit `Main` */
  tab: string;
  showTab(id: string): void;
  /** Fehler in der Statuszeile zeigen */
  report(error: RuntimeError): void;
};

/**
 * Zeigerereignis auf der Bühne. `cancel` kommt bei `pointercancel` und `lostpointercapture`, also auch nach dem
 * `up` einer Geste mit Pointer-Capture: Ein Werkzeug beendet dann ein laufendes Ziehen, falls noch nicht geschehen.
 */
export type StagePointer = {
  /** In Raumeinheiten (viewBox 1920 × 1080) */
  point: Point;
  /** Akteur unter dem Zeiger (`data-actor`), z. B. `player` oder `figur-<id>` */
  actor?: string;
} & ({ type: "down" | "move" | "up" | "cancel"; event: PointerEvent } | { type: "click"; event: MouseEvent });

export type TestraumTool = {
  /** Eindeutig, Schlüssel in `setup.tools` und URL-Abschnitt `w.<id>` */
  id: string;
  title: string;
  /** Reihenfolge in Seitenleiste, Reitern, Ebenen, Ableitung und Uhr, aufsteigend */
  order: number;
  /** Feld in der Seitenleiste */
  Panel?: ComponentType<{ ctx: TestraumContext }>;
  /** Ebene über der Bühne: eigenes `<svg viewBox="0 0 1920 1080">`, Zeigerereignisse nur, wo das Werkzeug sie setzt */
  Overlay?: ComponentType<{ ctx: TestraumContext }>;
  /** Hauptansicht statt der Bühne, als eigener Reiter */
  Main?: ComponentType<{ ctx: TestraumContext }>;
  /** Zeigerereignis auf der Bühne, vor dem Laufen per Klick. `true` verbraucht es. */
  onStagePointer?(ctx: TestraumContext, e: StagePointer): boolean;
  /** Schritt auf dem abgeleiteten Inhalt, z. B. Werte ohne Speichern (FA-DEV-22) */
  derive?: DeriveStep;
  /**
   * Legt sich um die Uhr der Laufzeit (Bewegung, Sprechdauer, Effekte), z. B. Pause und Tempo (FA-DEV-20). Einmal beim
   * Laden der Seite aufgerufen. `ctx()` liefert in jedem Frame den aktuellen Kontext, z. B. `ctx().setup.tools[id]`.
   * Figuren- und Raumanimationen laufen auf dem GSAP-Ticker, nicht über diese Uhr.
   */
  wrapClock?(clock: Clock, ctx: () => TestraumContext): Clock;
};

export type ToolModule = { default?: TestraumTool };
export type ToolRegistry = { tools: TestraumTool[]; errors: RuntimeError[] };

/** Werkzeuge aus den Modulen von import.meta.glob, sortiert nach `order`, dann `id`. Ohne Default-Export oder doppelt: Fehler. */
export function collectTools(modules: Readonly<Record<string, ToolModule>>): ToolRegistry {
  const tools: TestraumTool[] = [];
  const errors: RuntimeError[] = [];
  for (const [file, module] of Object.entries(modules).sort(([a], [b]) => a.localeCompare(b))) {
    const tool = module.default;
    if (!tool?.id) errors.push({ code: "testraum.tool-invalid", message: `${file}: kein Werkzeug als Default-Export` });
    else if (tools.some((t) => t.id === tool.id)) errors.push({ code: "testraum.tool-duplicate", message: `${file}: Werkzeug „${tool.id}“ gibt es schon` });
    else tools.push(tool);
  }
  tools.sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
  return { tools, errors };
}

export const deriveSteps = (tools: readonly TestraumTool[]): DeriveStep[] => tools.flatMap((t) => (t.derive ? [t.derive] : []));

/** Jedes Werkzeug legt sich in seiner Reihenfolge um die Uhr, das letzte liegt außen. */
export const composeClock = (tools: readonly TestraumTool[], base: Clock, ctx: () => TestraumContext): Clock =>
  tools.reduce((clock, t) => t.wrapClock?.(clock, ctx) ?? clock, base);

/** Reiter der Hauptansicht: zuerst die Bühne, dann jedes Werkzeug mit `Main`. */
export const STAGE_TAB = "buehne";
export const mainTabs = (tools: readonly TestraumTool[]) => [
  { id: STAGE_TAB, title: "Bühne" },
  ...tools.filter((t) => t.Main).map((t) => ({ id: t.id, title: t.title })),
];

export type ActorRef = { kind: Placement["kind"]; ref: string };

/**
 * Figur- bzw. Gegenstands-ID zu einem Akteur-Schlüssel (`data-actor`) auf der Bühne: `player` ist die Spielfigur,
 * sonst eine gesetzte Figur oder ein gesetzter Gegenstand. `undefined`, wenn der Akteur nicht auf der Bühne steht.
 */
export function actorRef(ctx: Pick<TestraumContext, "content">, key: string): ActorRef | undefined {
  const player = ctx.content.game?.player;
  if (key === PLAYER) return player ? { kind: "character", ref: player } : undefined;
  const room = ctx.content.rooms.get(STAGE_ID)?.def;
  const placed: ActorRef[] = [
    ...(room?.characters ?? []).map((c) => ({ kind: "character" as const, ref: c.character })),
    ...(room?.items ?? []).map((i) => ({ kind: "item" as const, ref: i.item })),
  ];
  return placed.find((p) => placedKey(p) === key);
}

/** Einstellung eines Werkzeugs aus dem Setup. Prüfen muss das Werkzeug selbst, sie kommt als JSON aus der URL. */
export const toolSetting = (setup: TestraumSetup, id: string): unknown => setup.tools[id];

/**
 * Gibt Zeigerereignisse der Reihe nach an die Werkzeuge, bis eines sie verbraucht. Verbraucht ein Werkzeug `down`,
 * gehört die ganze Geste ihm: Auch das folgende `click` ist verbraucht, sonst liefe die Figur nach dem Ziehen los.
 * Wirft ein Werkzeug, meldet `report` das als `testraum.tool-failed`, die anderen kommen trotzdem dran.
 */
export function createPointerRouter(tools: () => readonly TestraumTool[], ctx: () => TestraumContext) {
  let gesture = false;
  const offer = (e: StagePointer) =>
    tools().some((t) => {
      try {
        return t.onStagePointer?.(ctx(), e) === true;
      } catch (error) {
        ctx().report({ code: "testraum.tool-failed", message: `${t.id}: ${error instanceof Error ? error.message : String(error)}` });
        return false;
      }
    });
  // `cancel` lässt die Geste stehen: Nach `lostpointercapture` folgt noch das `click` derselben Geste.
  return (e: StagePointer): boolean => {
    const consumed = offer(e);
    if (e.type === "down") gesture = consumed;
    if (e.type !== "click") return consumed;
    const swallowed = consumed || gesture;
    gesture = false;
    return swallowed;
  };
}
