// Zeiger-Router der Bühne (FA-DEV-17, Architektur: Testraum). Gibt Zeigerereignisse an die Werkzeuge und merkt sich
// die laufende Geste. Ohne DOM, in Node testbar. Re-exportiert aus tool.ts.
import type { StagePointer, TestraumContext, TestraumTool } from "./tool.ts";

/** Laufende Geste: von einem `down` bis zum nächsten `down`. */
type Gesture = { actor?: string; swallowClick: boolean };

/** Ereignisse nach dem `down`, die den Akteur aus dem `down` tragen. `move` behält nur den Akteur unter dem Zeiger. */
const AFTER_DOWN: ReadonlySet<StagePointer["type"]> = new Set(["up", "cancel", "click", "dblclick"]);

const withDownActor = (e: StagePointer, actor: string | undefined): StagePointer =>
  actor !== undefined && AFTER_DOWN.has(e.type) ? { ...e, downActor: actor } : e;

/**
 * Gibt Zeigerereignisse der Reihe nach an die Werkzeuge, bis eines sie verbraucht. Eine Geste reicht vom `down` bis
 * zum nächsten `down`. Verbraucht ein Werkzeug `down`, ist auch das erste folgende `click` verbraucht, sonst liefe die
 * Figur nach dem Ziehen los. `up`, `cancel`, `click` und `dblclick` tragen `downActor`, den Akteur unter dem `down`.
 * Die Bühne legt den Router einmal an, nicht je Szene: Die Geste übersteht ein `restage` mitten in ihr.
 * Wirft ein Werkzeug, meldet `report` das als `testraum.tool-failed`, die anderen kommen trotzdem dran.
 */
export function createPointerRouter(tools: () => readonly TestraumTool[], ctx: () => TestraumContext) {
  let gesture: Gesture = { swallowClick: false };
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
  return (input: StagePointer): boolean => {
    if (input.type === "down") gesture = { actor: input.actor, swallowClick: false };
    const consumed = offer(withDownActor(input, gesture.actor));
    if (input.type === "down") gesture.swallowClick = consumed;
    if (input.type !== "click") return consumed;
    const swallowed = consumed || gesture.swallowClick;
    gesture.swallowClick = false;
    return swallowed;
  };
}
