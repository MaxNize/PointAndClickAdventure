// Werte des Werkzeugs „Hilfslinien“ (FA-DEV-21, Architektur: Testraum): Pose, Tiefenskalierung, effektives Tempo und
// Strecke je Laufdurchlauf des gewählten Akteurs, dazu die Drehpunkte der gezeigten Ansicht. Gerechnet wird mit den
// Funktionen des Kerns (`depthScale`, `viewOfFacing`, `actorActivity`) und der Darstellung (`animationFor`), nicht
// nachgebaut. Ohne DOM, in Node testbar (hilfslinien.test.mjs).
import type { ContentIndex } from "../../../../../core/content/load.ts";
import { actorActivity, PLAYER } from "../../../../../core/runtime/runtime.ts";
import type { GameState } from "../../../../../core/runtime/state.ts";
import { depthScale } from "../../../../../core/scene/depth.ts";
import { viewOfFacing, type View } from "../../../../../core/scene/view.ts";
import type { Facing, Point, Room } from "../../../../../core/schema/index.ts";
import { animationFor } from "../../../../../render/animation/select.ts";
import { STAGE_ID } from "../../../buehne/studio.ts";
import { actorRef, type ActorRef } from "../../../shell/tool.ts";

export type ActorPose = { x: number; y: number; facing: Facing; path: readonly Point[] };

/** Was das Feld zeigt. Figurwerte fehlen bei Gegenständen. */
export type Readout = ActorRef & ActorPose & {
  actor: string;
  activity: string;
  /** Tiefenskalierung am Fußpunkt (`depthScale`) */
  scale: number;
  figure?: {
    view: View; flipped: boolean;
    /** `pivots` der gezeigten Ansicht aus character.json */
    pivots: [string, Point][];
    /** `speed` aus character.json, Raumeinheiten je Sekunde bei Skalierung 1 */
    speed: number;
    /** Effektives Tempo wie in `advance`: `speed` mal Tiefenskalierung, Raumeinheiten je Sekunde */
    tempo: number;
    /** Nur mit Laufanimation in dieser Ansicht: Dauer eines Durchlaufs und die Strecke, die die Figur dabei zurücklegt */
    walk?: { duration: number; stride: number; strideFigure?: number };
  };
};

type Stage = { content: ContentIndex; state: GameState };

/** Platzierung auf der Bühne als Pose, Gegenstände blicken nach vorn. */
function placementOf(room: Room | undefined, ref: ActorRef): ActorPose | undefined {
  const placed = ref.kind === "character" ? room?.characters?.find((c) => c.character === ref.ref) : room?.items?.find((i) => i.item === ref.ref);
  return placed && { x: placed.x, y: placed.y, facing: "facing" in placed ? placed.facing : "front", path: [] };
}

/** Pose eines Akteurs: Spielfigur und bewegte Figuren aus dem Zustand, sonst die Platzierung auf der Bühne. */
export function poseOf({ content, state }: Stage, key: string, ref: ActorRef): ActorPose | undefined {
  if (key === PLAYER) return state.player;
  return state.figures.get(key) ?? placementOf(content.rooms.get(STAGE_ID)?.def, ref);
}

/** Werte eines viewBox-Attributs (`min-x min-y breite höhe`, Leerzeichen oder Kommas), `undefined` ohne vier Zahlen. */
export function parseViewBox(value: string | null | undefined): [number, number, number, number] | undefined {
  const box = value?.trim().split(/[\s,]+/).map(Number);
  return box?.length === 4 && box.every(Number.isFinite) ? (box as [number, number, number, number]) : undefined;
}

/** Höhe der viewBox eines SVG-Texts, wie `viewBoxOf` in der Darstellung, ohne DOM. */
export function viewBoxHeight(svg: string | undefined): number | undefined {
  const height = parseViewBox(svg?.match(/viewBox\s*=\s*["']([^"']+)["']/)?.[1])?.[3];
  return height !== undefined && height > 0 ? height : undefined;
}

function walkOf(stage: Stage, ref: string, view: View, tempo: number) {
  const entry = stage.content.characters.get(ref)!;
  const animation = entry.animations?.walk;
  if (!animation || animationFor(entry.animations, "walk", view) !== "walk") return undefined;
  const { duration } = animation;
  const height = viewBoxHeight(entry.svg);
  // In Figurkoordinaten (viewBox der character.svg), unabhängig von der Tiefe: so lang ist ein Schritt in der Zeichnung.
  const strideFigure = height === undefined ? undefined : (entry.def.speed * duration * height) / entry.def.height;
  return { duration, stride: tempo * duration, ...(strideFigure === undefined ? {} : { strideFigure }) };
}

function figureOf(stage: Stage, ref: string, pose: ActorPose, depth: Room["depth"]): Readout["figure"] {
  const def = stage.content.characters.get(ref)?.def;
  if (!def) return undefined;
  const { view, flipped } = viewOfFacing(pose.facing);
  // Dieselbe Rechnung wie `advance` in core/runtime/movement.ts.
  const tempo = def.speed * depthScale(pose.y, depth);
  const walk = walkOf(stage, ref, view, tempo);
  return { view, flipped, pivots: Object.entries(def.pivots[view]), speed: def.speed, tempo, ...(walk ? { walk } : {}) };
}

/** Werte des Akteurs `key` (Schlüssel wie `data-actor`), `undefined`, wenn er nicht auf der Bühne steht. */
export function readout(stage: Stage, key: string): Readout | undefined {
  const ref = actorRef(stage, key);
  const depth = stage.content.rooms.get(STAGE_ID)?.def.depth;
  const pose = ref && poseOf(stage, key, ref);
  if (!ref || !pose || !depth) return undefined;
  const figure = ref.kind === "character" ? figureOf(stage, ref.ref, pose, depth) : undefined;
  const { x, y, facing, path } = pose;
  return {
    ...ref, actor: key, x, y, facing, path, activity: actorActivity(stage.state, key), scale: depthScale(y, depth),
    ...(figure ? { figure } : {}),
  };
}

/** 2D-Matrix wie DOMMatrix (a, b, c, d, e, f). */
export type Matrix = { a: number; b: number; c: number; d: number; e: number; f: number };

/** Punkt durch eine Matrix, wie `DOMPoint.matrixTransform`. */
export const applyMatrix = (m: Matrix, [x, y]: Point): Point => [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f];

/** Pfad der begehbaren Fläche: Außenrand und je Loch ein Teilpfad. Mit `fill-rule="evenodd"` bleiben die Löcher frei. */
export const walkablePath = ({ outer, holes = [] }: Room["walkable"]): string =>
  [outer, ...holes].map((ring) => `M${ring.map(([x, y]) => `${x} ${y}`).join("L")}Z`).join("");
