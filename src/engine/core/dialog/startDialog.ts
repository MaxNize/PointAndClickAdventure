// Effekt `startDialog` (FA-E-19, Asset-Vertrag: Aktionen und Dialog). Öffnet den Dialog am Startknoten und hält die
// Effektliste an, bis er endet. Als Funktionsdeklaration, weil handlers.ts → session.ts → runner.ts → handlers.ts
// einen Importzyklus bildet: So ist der Handler auch dann schon da, wenn ein Test zuerst dieses Modul lädt.
import type { EffectContext, EffectOf, Outcome } from "../effects/types.ts";
import { openDialog } from "./session.ts";

const missing = (message: string): Outcome => ({ error: { code: "effect.dialog-missing", message } });

/**
 * Handler für `startDialog`. `node` startet an einem anderen Knoten als `start` (z. B. für FA-DEV-13). Fehler:
 * `effect.dialog-missing` (Dialog oder Knoten gibt es nicht), `effect.dialog-open` (es ist schon ein Dialog offen,
 * z. B. `startDialog` an einer Option). In beiden Fällen läuft die Liste weiter.
 */
export function startDialog(ctx: EffectContext, effect: EffectOf<"startDialog">, node?: string): Outcome {
  const def = ctx.content.dialogs.get(effect.dialog);
  if (!def) return missing(`Dialog „${effect.dialog}“ gibt es nicht`);
  const start = node ?? def.start;
  if (!(start in def.nodes)) return missing(`Dialog „${def.id}“ hat keinen Knoten „${start}“`);
  if (ctx.state.dialog) {
    const message = `Dialog „${def.id}“ nicht gestartet: Dialog „${ctx.state.dialog.dialog}“ ist noch offen`;
    return { error: { code: "effect.dialog-open", message } };
  }
  return { wait: openDialog(ctx, def, start) };
}
