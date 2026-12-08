// Ziehen auf der Bühne (FA-DEV-18, Architektur: Testraum): Ein gesetzter Akteur folgt mit seinem Fußpunkt dem Zeiger,
// live über `scene.place`, ohne neue Laufzeit. Erst beim Loslassen ändert `restage` das Setup (`movePlaced`). Ein Klick
// ohne Bewegung wählt den Akteur nur aus, ein Doppelklick auf eine gesetzte Figur macht sie zur Spielfigur. `cancel`
// mitten im Ziehen oder ein `move` ohne gedrückte Taste (Loslassen verpasst) stellt den Akteur zurück. Ohne DOM: Das Zeigerereignis liefert Koordinaten, Knopf und Pointer-ID.
import { closestWalkablePoint } from "../../../../../../core/geometry/closestPoint.ts";
import { PLAYER } from "../../../../../../core/runtime/runtime.ts";
import { STAGE_ID } from "../../../../buehne/studio.ts";
import { movePlaced, type Pose } from "../../../../setup/setup.ts";
import { actorRef, type ActorRef, type StagePointer, type TestraumContext } from "../../../../shell/tool.ts";
import { adopt, stagePlacements } from "../einsetzen.ts";

/** Ab so vielen Bildschirmpixeln Weg gilt eine Geste als Ziehen, darunter als Klick. */
export const DRAG_THRESHOLD_PX = 4;

type Drag = ActorRef & { key: string; pointerId: number; from: Pose; start: { x: number; y: number }; moved: boolean };
type Ctx = TestraumContext;
type Press = Extract<StagePointer, { type: "down" | "move" | "up" | "cancel" }>;
type Click = Extract<StagePointer, { type: "click" }>;

/** Gesetzter Akteur (nicht die Spielfigur) mit seiner Pose auf der Bühne, sonst `undefined`. */
function placedActor(ctx: Ctx, key: string | undefined): (ActorRef & { key: string; pose: Pose }) | undefined {
  if (!key || key === PLAYER) return undefined;
  const ref = actorRef(ctx, key);
  const pose = stagePlacements(ctx.content).get(key);
  return ref && pose ? { ...ref, key, pose: { x: pose.x, y: pose.y, facing: pose.facing } } : undefined;
}

/** Zeigerpunkt in die begehbare Fläche geholt, wie `deriveContent` es mit dem Setup tut. */
function poseAt(ctx: Ctx, point: StagePointer["point"], facing: Pose["facing"]): Pose {
  const walkable = ctx.content.rooms.get(STAGE_ID)?.def.walkable;
  const [x, y] = walkable ? closestWalkablePoint(walkable, point) : point;
  return { x, y, facing };
}

/** Eine gesetzte Figur wird Spielfigur, die bisherige steht an ihrer Stelle (`adopt`). */
export function takeOverActor(ctx: Ctx, character: string): void {
  const state = ctx.runtime.state;
  ctx.restage(adopt(character, state));
  ctx.select(PLAYER);
}

/** Erzeugt den Handler `onStagePointer` mit eigenem Zustand: laufendes Ziehen, zuletzt gedrückter Akteur. */
export function createDragHandler() {
  let drag: Drag | undefined;
  let pressed: string | undefined;
  // Nach einem Ziehen baut `restage` eine neue Bühne samt Zeiger-Router, der die Geste nicht mehr kennt. Das folgende
  // `click` verbraucht deshalb das Werkzeug selbst, sonst liefe die Spielfigur los. Das nächste `down` setzt zurück.
  let swallowClick = false;
  /** Ereignis desselben Zeigers wie das laufende Ziehen. Andere Zeiger (z. B. ein zweiter Finger) zählen nicht. */
  const ours = (e: Press) => drag !== undefined && e.event.pointerId === drag.pointerId;

  function down(ctx: Ctx, e: Press): boolean {
    swallowClick = false;
    drag = undefined;
    pressed = undefined;
    const actor = e.event.button === 0 ? placedActor(ctx, e.actor) : undefined;
    if (!actor) return false;
    pressed = actor.key;
    ctx.select(actor.key);
    try {
      ctx.scene?.element.setPointerCapture(e.event.pointerId);
    } catch {
      // Ohne Capture geht das Ziehen auch, solange der Zeiger über der Bühne bleibt.
    }
    drag = { kind: actor.kind, ref: actor.ref, key: actor.key, pointerId: e.event.pointerId, from: actor.pose, start: { x: e.event.clientX, y: e.event.clientY }, moved: false };
    return true;
  }

  function move(ctx: Ctx, e: Press): boolean {
    if (!drag || !ours(e)) return false;
    // Keine Taste mehr gedrückt: Das Loslassen ging verloren (z. B. außerhalb des Fensters). Nicht weiter hängen.
    if (e.event.buttons === 0) return cancel(ctx, e);
    const far = Math.hypot(e.event.clientX - drag.start.x, e.event.clientY - drag.start.y) >= DRAG_THRESHOLD_PX;
    if (!drag.moved && !far) return true;
    drag.moved = true;
    ctx.scene?.place?.(drag.key, poseAt(ctx, e.point, drag.from.facing));
    return true;
  }

  function up(ctx: Ctx, e: Press): boolean {
    if (!ours(e)) return false;
    const d = drag!;
    drag = undefined;
    if (!d.moved) return true;
    const to = poseAt(ctx, e.point, d.from.facing);
    ctx.scene?.place?.(d.key, to);
    swallowClick = true;
    ctx.restage(movePlaced(d.kind, d.ref, { x: Math.round(to.x), y: Math.round(to.y), facing: to.facing }));
    return true;
  }

  function cancel(ctx: Ctx, e: Press): boolean {
    if (!ours(e)) return false;
    const d = drag!;
    drag = undefined;
    if (d.moved) ctx.scene?.place?.(d.key, d.from);
    return true;
  }

  // Mit Pointer-Capture trifft `click` die Bühne, nicht den Akteur: Es zählt der Akteur aus dem `down` derselben Geste.
  function click(ctx: Ctx, e: Click): boolean {
    const key = e.actor ?? pressed;
    pressed = undefined;
    if (swallowClick) {
      swallowClick = false;
      return true;
    }
    const actor = placedActor(ctx, key);
    if (!actor) return false;
    if (e.event.detail >= 2 && actor.kind === "character") takeOverActor(ctx, actor.ref);
    return true;
  }

  return (ctx: Ctx, e: StagePointer): boolean => {
    switch (e.type) {
      case "down": return down(ctx, e);
      case "move": return move(ctx, e);
      case "up": return up(ctx, e);
      case "cancel": return cancel(ctx, e);
      case "click": return click(ctx, e);
    }
  };
}
