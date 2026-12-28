// Effekte `putOn`, `takeOff` und `clearScale` (FA-E-67, Asset-Vertrag: Waage). Ein Gegenstand wechselt zwischen Inventar und
// Waage und ist dabei nie nirgends: Er liegt erst am neuen Ort, dann nicht mehr am alten. So blitzt kein Raumteil auf, das gilt,
// solange er weder im Inventar noch auf der Waage ist.
import type { RuntimeError } from "../../runtime/events.ts";
import type { Effect, Scale } from "../../schema/index.ts";
import { equalFlag, itemsOn, onScaleFlag, overFlag, statusOf, weightOn, type ScaleStatus } from "../../state/scales.ts";
import type { EffectContext, EffectHandler, EffectTask } from "../types.ts";

const fail = (code: string, message: string): { error: RuntimeError } => ({ error: { code, message } });
const missing = (scale: string) => fail("effect.scale-missing", `Waage „${scale}“ gibt es nicht`);

/** Je Spielzustand die Waagen, deren `balanced` noch aussteht, weil beim Gleichstand ein Gespräch offen war. Nicht im Spielstand. */
const waiting = new WeakMap<object, Set<string>>();

/** Effekte zum neuen Gleichstand. In einem offenen Gespräch keine: `startDialog` entfiele dort, `balanced` läuft erst nach dem Ende. */
function onBalanced({ state }: EffectContext, def: Scale): readonly Effect[] {
  if (!state.dialog) return def.balanced;
  waiting.set(state, (waiting.get(state) ?? new Set()).add(def.id));
  return [];
}

/** `balanced` aller Waagen, bei denen im Gespräch Gleichstand entstand, für den Läufer nach dessen Ende. Jedes läuft genau einmal. */
export const balancedAfterDialog = (state: object): EffectTask[] =>
  [...(waiting.get(state) ?? [])].map((id) => ({ content }) =>
    waiting.get(state)?.delete(id) ? { next: content.scales.get(id)?.def.balanced ?? [] } : undefined);

/**
 * Rechnet den Stand neu und liefert ihn, wenn er gewechselt hat. Das alte Flag fällt zuerst, beide zusammen gelten nie.
 * Ist der Gleichstand vorbei, entfällt ein `balanced`, das noch aussteht.
 */
function weigh({ state, world }: EffectContext, def: Scale): ScaleStatus | undefined {
  const equal = equalFlag(def.id), over = overFlag(def.id);
  const before = state.flags.has(equal) ? "equal" : state.flags.has(over) ? "over" : "under";
  const now = statusOf(def.target, weightOn(def, state.flags));
  if (now !== "equal") {
    world.setFlag(equal, false);
    waiting.get(state)?.delete(def.id);
  }
  if (now !== "over") world.setFlag(over, false);
  if (now !== "under") world.setFlag(now === "equal" ? equal : over);
  return now === before ? undefined : now;
}

/**
 * Zurück ins Inventar. Lehnt es ab (Höchstmenge, FA-G-07), bleibt der Gegenstand liegen. Den Fehler meldet `addItem` selbst.
 * Gibt es den Gegenstand nicht mehr (alter Spielstand), verschwindet er: Eine unbekannte Kennung im Inventar verhinderte jedes Sichern.
 */
function giveBack({ content, state, world }: EffectContext, scale: string, item: string): void {
  if (!content.items.has(item)) return world.setFlag(onScaleFlag(scale, item), false);
  const before = state.inventory.get(item) ?? 0;
  world.addItem(item);
  if ((state.inventory.get(item) ?? 0) > before) world.setFlag(onScaleFlag(scale, item), false);
}

/** Legt ein Exemplar aus dem Inventar auf. Liegt der Gegenstand schon dort, geschieht nichts. */
export const putOn: EffectHandler<"putOn"> = (ctx, { scale, item }) => {
  const { content, state, world } = ctx, def = content.scales.get(scale)?.def, flag = onScaleFlag(scale, item);
  if (!def) return missing(scale);
  if (state.flags.has(flag)) return undefined;
  if (!Object.hasOwn(def.values, item)) return fail("scale.item-unknown", `Gegenstand „${item}“ hat keinen Wert auf der Waage „${scale}“`);
  if (!state.inventory.has(item)) return fail("item.not-in-inventory", `Gegenstand „${item}“ ist nicht im Inventar`);
  world.setFlag(flag);
  world.removeItem(item);
  const now = weigh(ctx, def);
  return { next: now === "equal" ? onBalanced(ctx, def) : now === "over" ? def.tooMuch : [] };
};

/** Nimmt einen Gegenstand herunter. Liegt er nicht dort, geschieht nichts, wie bei `removeItem`. */
export const takeOff: EffectHandler<"takeOff"> = (ctx, { scale, item }) => {
  const def = ctx.content.scales.get(scale)?.def;
  if (!def) return missing(scale);
  if (!ctx.state.flags.has(onScaleFlag(scale, item))) return undefined;
  giveBack(ctx, scale, item);
  return { next: weigh(ctx, def) === "equal" ? onBalanced(ctx, def) : [] };
};

/** Nimmt alles auf einmal herunter. Gewogen wird erst danach, und weder `balanced` noch `tooMuch` läuft. */
export const clearScale: EffectHandler<"clearScale"> = (ctx, { scale }) => {
  const def = ctx.content.scales.get(scale)?.def;
  if (!def) return missing(scale);
  for (const item of itemsOn(scale, ctx.state.flags)) giveBack(ctx, scale, item);
  weigh(ctx, def);
  return undefined;
};
