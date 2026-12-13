// Effekt `startDialog` (FA-E-19, Asset-Vertrag: Aktionen und Dialog). Öffnet den Dialog am Startknoten und hält die
// Effektliste an, bis er endet. Den inneren Läufer liefert der Effekt-Läufer als `spawn` (wie bei der Zwischensequenz,
// FA-E-20), deshalb importiert der Dialog den Läufer nicht und es gibt keinen Importzyklus über handlers.ts.
import type { ContentIndex } from "../content/load.ts";
import type { EffectContext, EffectOf, EffectTask, Outcome, SpawnRunner } from "../effects/types.ts";
import type { RuntimeError } from "../runtime/events.ts";
import { openDialog } from "./session.ts";

const missing = (message: string): Outcome => ({ error: { code: "effect.dialog-missing", message } });

/**
 * Höchstzahl ineinander laufender Dialogstarts ohne Pause. Ein Dialog, der beim Start den Raum wechselt, dessen
 * `onEnter` wieder einen Dialog startet, schachtelt sich sonst synchron bis zum Stapelüberlauf. Jede Ebene hat einen
 * eigenen inneren Läufer, `LOOP_LIMIT` greift dort nicht. Echte Ketten warten zwischendurch auf Text oder Auswahl.
 */
const MAX_NESTED_STARTS = 50;
const nested = new WeakMap<object, number>();

/** Handler für `startDialog` in der Registry: Start am Knoten `start` des Dialogs. */
export function startDialog(ctx: EffectContext, effect: EffectOf<"startDialog">, spawn: SpawnRunner): Outcome {
  return startDialogAt(ctx, effect, spawn);
}

/**
 * Startet den Dialog, mit `node` an einem anderen Knoten als `start` (z. B. für FA-DEV-13). Fehler:
 * `effect.dialog-missing` (Dialog oder Knoten gibt es nicht), `effect.dialog-open` (es ist schon ein Dialog offen,
 * z. B. `startDialog` an einer Option). In beiden Fällen läuft die Liste weiter.
 */
export function startDialogAt(ctx: EffectContext, effect: EffectOf<"startDialog">, spawn: SpawnRunner, node?: string): Outcome {
  const def = ctx.content.dialogs.get(effect.dialog);
  if (!def) return missing(`Dialog „${effect.dialog}“ gibt es nicht`);
  const start = node ?? def.start;
  if (!(start in def.nodes)) return missing(`Dialog „${def.id}“ hat keinen Knoten „${start}“`);
  if (ctx.state.dialog) {
    const message = `Dialog „${def.id}“ nicht gestartet: Dialog „${ctx.state.dialog.dialog}“ ist noch offen`;
    return { error: { code: "effect.dialog-open", message } };
  }
  const level = nested.get(ctx.state) ?? 0;
  if (level >= MAX_NESTED_STARTS) {
    const message = `Dialog „${def.id}“ nicht gestartet: mehr als ${MAX_NESTED_STARTS} Dialogstarts ineinander ohne Pause, vermutlich eine Schleife`;
    return { error: { code: "effect.loop", message } };
  }
  nested.set(ctx.state, level + 1);
  try {
    // Endet der Dialog sofort (kein Sprecher im Raum, keine Option), wartet die Liste nicht. So zählt er für den
    // Schleifenzähler des Läufers wie ein sofortiger Effekt (`LOOP_LIMIT`, FA-E-16).
    const blocker = openDialog(ctx, def, start, spawn);
    return blocker.advance(0) === undefined ? { wait: blocker } : undefined;
  } finally {
    nested.set(ctx.state, level);
  }
}

/**
 * Prüft einen Start am Knoten `node` (FA-DEV-13, `?dialog=<id>&node=<knoten>`): `content.ref-missing`, wenn es den
 * Dialog oder den Knoten nicht gibt. Ohne `node` gilt der Startknoten.
 */
export function dialogStartError(content: ContentIndex, dialog: string, node?: string): RuntimeError | undefined {
  const def = content.dialogs.get(dialog);
  if (!def) return { code: "content.ref-missing", message: `Dialog „${dialog}“ gibt es nicht` };
  if (node !== undefined && !(node in def.nodes)) return { code: "content.ref-missing", message: `Dialog „${dialog}“ hat keinen Knoten „${node}“` };
  return undefined;
}

/** Aufgabe für den Läufer (`runTask`): startet den Dialog am Knoten `node` wie `startDialog` (FA-DEV-13). */
export const dialogAt =
  (dialog: string, node?: string): EffectTask =>
  (ctx, spawn) =>
    startDialogAt(ctx, { type: "startDialog", dialog }, spawn, node);
