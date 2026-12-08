// Werkzeug „Animation auslösen“ des Testraums (FA-DEV-19): Animationen einer Figur mit fehlenden Teilen je Ansicht,
// die Einstellung der Schleife (`w.animation`), der Effekt für „Einmal“ und die Blickrichtung über das Setup.
// Reine Funktionen ohne DOM, in Node testbar (animation.test.mjs).
import type { CharacterEntry } from "../../../../../core/content/load.ts";
import { PLAYER } from "../../../../../core/runtime/runtime.ts";
import type { View } from "../../../../../core/scene/view.ts";
import type { Animation, Animations, Effect, Facing } from "../../../../../core/schema/index.ts";
import { placedKey } from "../../../setup/capture.ts";
import { movePlaced, setPlayerAt, type SetupChange } from "../../../setup/setup.ts";
import type { ActorRef } from "../../../shell/tool.ts";

export const TOOL_ID = "animation";
export const VIEWS: readonly View[] = ["side", "front", "back"];
/** Dauer des Knopfs „Sprechen“ in Millisekunden */
export const SPEAK_MS = 3000;
/** Blickrichtungen mit Beschriftung, in der Reihenfolge der Knöpfe */
export const FACINGS: readonly { facing: Facing; label: string }[] = [
  { facing: "left", label: "links" },
  { facing: "right", label: "rechts" },
  { facing: "front", label: "vorn" },
  { facing: "back", label: "hinten" },
];

export type MissingParts = { view: View; parts: string[] };
export type AnimationRow = { name: string; duration: number; loop: boolean; views: View[]; missing: MissingParts[] };
/** Schleife aus `w.animation`: welcher Akteur welche Animation erzwungen in Schleife spielt */
export type LoopSetting = { actor: string; name: string };

/** Teile aus den Spuren von `animation` in `view`, die es in der Ansicht nicht gibt. Sortiert, ohne Doppelte. */
export function missingParts(animation: Animation, view: View, present: ReadonlySet<string>): string[] {
  const parts = (animation.views[view]?.tracks ?? []).map((t) => t.part);
  return [...new Set(parts.filter((p) => !present.has(p)))].sort();
}

/**
 * Eine Zeile je Animation in der Reihenfolge der Datei, mit den Ansichten, die sie definiert, und den Teilen, die ihr
 * dort fehlen. `partsOf(view)`: Teile (`data-part`) der Ansicht in der Grafik der Figur.
 */
export function animationRows(animations: Animations | undefined, partsOf: (view: View) => ReadonlySet<string>): AnimationRow[] {
  return Object.entries(animations ?? {}).map(([name, a]) => {
    const views = VIEWS.filter((v) => a.views[v] !== undefined);
    const missing = views.map((view) => ({ view, parts: missingParts(a, view, partsOf(view)) })).filter((m) => m.parts.length > 0);
    return { name, duration: a.duration, loop: a.loop, views, missing };
  });
}

/** Hinweis statt der Liste, `undefined`, wenn der Akteur eine Figur mit animations.json ist. */
export function animationNote(ref: ActorRef | undefined, entry: CharacterEntry | undefined): string | undefined {
  if (!ref) return "Kein Akteur gewählt.";
  if (ref.kind === "item") return "Gegenstände haben keine Animationen.";
  if (!entry?.animations) return "Keine animations.json neben character.json. Die Figur hat keine Animation.";
  return undefined;
}

const isText = (v: unknown): v is string => typeof v === "string" && v !== "";

/** Einstellung aus der URL prüfen: `{ actor, name }` mit nicht leeren Texten, sonst `undefined`. */
export function parseLoop(value: unknown): LoopSetting | undefined {
  if (typeof value !== "object" || value === null) return undefined;
  const { actor, name } = value as Record<string, unknown>;
  return isText(actor) && isText(name) ? { actor, name } : undefined;
}

/**
 * Zustand der Schleife: `off-stage`, wenn der Akteur nicht auf der Bühne steht, `missing`, wenn seine animations.json
 * die Animation nicht (mehr) hat, z. B. nach Hot Reload. Nur bei `running` wird sie erzwungen, sonst gilt der Zustand.
 */
export type LoopState = "none" | "off-stage" | "missing" | "running";

export function loopState(loop: LoopSetting | undefined, ref: ActorRef | undefined, animations: Animations | undefined): LoopState {
  if (!loop) return "none";
  if (!ref) return "off-stage";
  return animations?.[loop.name] ? "running" : "missing";
}

/** Text zur Schleife im Feld */
export function loopText(loop: LoopSetting | undefined, state: LoopState): string {
  if (!loop || state === "none") return "Keine Schleife.";
  const head = `Schleife: ${loop.name} (${loop.actor})`;
  if (state === "off-stage") return `${head}. Der Akteur steht nicht auf der Bühne.`;
  if (state === "missing") return `${head}. Animation fehlt in animations.json, es läuft der Zustand.`;
  return head;
}

/** Effekt für „Einmal“, wie im Spiel: `playAnimation`, für die Spielfigur ohne `character`. */
export function playOnce(actor: string, ref: ActorRef, name: string): Effect {
  return actor === PLAYER ? { type: "playAnimation", animation: name } : { type: "playAnimation", animation: name, character: ref.ref };
}

/**
 * Änderung für `restage`: Der Akteur blickt nach `facing` und steht, wo er gerade steht (`restage` übernimmt vorher die
 * Posen aus der Laufzeit). So steht die Blickrichtung in der URL. Unbekannter Akteur: Setup unverändert.
 */
export function turnTo(actor: string, facing: Facing): SetupChange {
  return (s) => {
    if (actor === PLAYER) return s.playerAt ? setPlayerAt({ ...s.playerAt, facing })(s) : s;
    const placed = s.placed.find((p) => placedKey(p) === actor);
    return placed ? movePlaced(placed.kind, placed.ref, { x: placed.x, y: placed.y, facing })(s) : s;
  };
}

/** Dauer für die Anzeige, z. B. „0,8 s“ */
export const formatSeconds = (seconds: number): string => `${String(seconds).replace(".", ",")} s`;
