// Setup des Testraums (FA-DEV-17, Architektur: Testraum). Das Setup ist die Wahrheit: Bühne, Spielfigur, gesetzte Assets
// und Einstellungen der Werkzeuge. Es steht in der URL (url.ts), die Laufzeit entsteht daraus und ist Wegwerfware.
// Reine Daten und reine Funktionen, ohne DOM, in Node testbar.
import type { Facing, Room } from "../../../core/schema/index.ts";

export type Pose = { x: number; y: number; facing: Facing };
/** Gesetzte Figur (`character`) oder gesetzter Gegenstand mit world.svg (`item`), je `ref` höchstens einmal. */
export type Placement = { kind: "character" | "item"; ref: string } & Pose;
/** Studio (generierter Raum mit einstellbarer Tiefe) oder ein Raum des Inhalts (FA-DEV-24). */
export type StageSource = { kind: "studio"; depth: Room["depth"] } | { kind: "room"; id: string };

export type TestraumSetup = {
  stage: StageSource;
  /** Figur-ID der Spielfigur, `""` ohne Figur */
  player: string;
  /** Pose der Spielfigur beim Aufbau der Laufzeit. Ohne Angabe der Spawn `start` der Bühne. */
  playerAt?: Pose;
  placed: readonly Placement[];
  /** Einstellungen je Werkzeug (Schlüssel: `TestraumTool.id`), als JSON in der URL */
  tools: Readonly<Record<string, unknown>>;
};

/** Änderung am Setup, für `restage` (neue Laufzeit) oder `update` (nur neue Definitionen). */
export type SetupChange = (s: TestraumSetup) => TestraumSetup;

/** Tiefe des Studios ohne Angabe in der URL: hinten am Horizont halb so groß wie vorn. */
export const DEFAULT_DEPTH: Room["depth"] = { far: { y: 600, scale: 0.5 }, near: { y: 1040, scale: 1 } };

export const studio = (depth: Room["depth"] = DEFAULT_DEPTH): StageSource => ({ kind: "studio", depth });

export const emptySetup = (player = ""): TestraumSetup => ({ stage: studio(), player, placed: [], tools: {} });

const samePlacement = (kind: Placement["kind"], ref: string) => (p: Placement) => p.kind === kind && p.ref === ref;

/**
 * Wechselt die Spielfigur. Ein gesetztes Exemplar der neuen Spielfigur bleibt versteckt in `placed` (die Bühne zeigt
 * je Figur nur ein Exemplar) und steht wieder an seinem Platz, sobald eine andere Figur Spielfigur wird. So geht beim
 * Durchprobieren im Figur-Feld keine Aufstellung verloren. Doppelt steht keine Figur in `placed` (`place`, `takeOver`).
 */
export const setPlayer = (player: string): SetupChange => (s) => ({ ...s, player });

export const setPlayerAt = (playerAt: Pose | undefined): SetupChange => ({ playerAt: _, ...s }) =>
  playerAt ? { ...s, playerAt } : s;

/** Setzt ein Asset, ersetzt ein schon gesetztes mit demselben `kind` und `ref`. */
export const place = (p: Placement): SetupChange => (s) => ({
  ...s, placed: [...s.placed.filter((q) => !samePlacement(p.kind, p.ref)(q)), p],
});

export const removePlaced = (kind: Placement["kind"], ref: string): SetupChange => (s) => ({
  ...s, placed: s.placed.filter((q) => !samePlacement(kind, ref)(q)),
});

export const movePlaced = (kind: Placement["kind"], ref: string, pose: Pose): SetupChange => (s) => ({
  ...s, placed: s.placed.map((q) => (samePlacement(kind, ref)(q) ? { kind, ref, ...pose } : q)),
});

export const setStage = (stage: StageSource): SetupChange => (s) => ({ ...s, stage });

/** Ändert die Tiefe des Studios. Steht ein Raum auf der Bühne, bleibt alles, wie es ist. */
export const setStudioDepth = (depth: Room["depth"]): SetupChange => (s) =>
  s.stage.kind === "studio" ? { ...s, stage: studio(depth) } : s;

/** Einstellung eines Werkzeugs, `undefined` entfernt sie. */
export const setTool = (id: string, value: unknown): SetupChange => (s) => {
  const { [id]: _, ...rest } = s.tools;
  return { ...s, tools: value === undefined ? rest : { ...rest, [id]: value } };
};

/** Gleiche Aufstellung: Bühne, Spielfigur, ihre Startpose und gesetzte Assets. Werkzeug-Einstellungen zählen nicht. */
export const sameStructure = (a: TestraumSetup, b: TestraumSetup): boolean =>
  a.player === b.player && JSON.stringify([a.stage, a.playerAt, a.placed]) === JSON.stringify([b.stage, b.playerAt, b.placed]);
