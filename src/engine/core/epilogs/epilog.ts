// Epilog (FA-E-79, Asset-Vertrag: Epilog): Folge von Schattenbildern mit Text, Effekt `startEpilog`. Sie hält die Effektliste an wie ein
// Gespräch und steht still, bis jemand weiterschaltet. Einen eigenen Befehl gibt es nicht: `skip` mit `line` geht ein Bild weiter, `skip`
// ohne `line` überspringt die ganze Folge. Danach läuft `after` an der Stelle des Effekts, in beiden Fällen gleich. So kann die Folge am
// Ende des Spiels stehen oder mitten in einem Gespräch, das danach weitergeht. Was offen ist, ist flüchtig.
import type { ContentIndex } from "../content/load.ts";
import type { Blocker, EffectContext, EffectOf, Outcome } from "../effects/types.ts";
import type { GameState } from "../runtime/state.ts";
import type { Epilog, Shade } from "../schema/index.ts";
import { evalCondition } from "../state/conditions.ts";

/** Laufende Folge in `GameState.epilog`. `step`: Stelle in `steps`, ab 0, entfallene Schritte zählen mit. Jede Änderung ist ein neues Objekt. */
export type OpenEpilog = { readonly epilog: string; readonly step: number };

/** Schatten einer Figur, `own`: Sie zeigt kurz ihre eigene Farbe */
export type Shadow = { figure: string; as: Shade; own: boolean };
/** Was gerade zu sehen ist. `figures` fehlt, wenn es das Bild nicht gibt: Der Text läuft trotzdem. */
export type EpilogView = { def: Epilog; step: number; picture: string; text: string; figures?: Shadow[] };

type Open = Pick<EffectContext, "state" | "events">;

/** Bild und Text der laufenden Folge, `undefined` ohne. Das `if` des offenen Schritts zählt nicht mehr: Kein Bild verschwindet von selbst. `step` liegt immer in der Folge, auch wenn neuer Inhalt kürzer ist (FA-DEV-08). */
export function readEpilog(content: ContentIndex, state: Pick<GameState, "epilog" | "flags" | "inventory">): EpilogView | undefined {
  const def = state.epilog && content.epilogs.get(state.epilog.epilog)?.def;
  if (!def) return undefined;
  return viewOf(def, Math.min(state.epilog!.step, def.steps.length - 1), state);
}

/** Was nach dem nächsten Weiterschalten zu sehen wäre, wenn bis dahin nichts anderes geschieht. `undefined`: Die Folge endet. */
export function peekEpilog(content: ContentIndex, state: Pick<GameState, "epilog" | "flags" | "inventory">): EpilogView | undefined {
  const now = readEpilog(content, state), step = now ? stepFrom(now.def, now.step + 1, state) : -1;
  return now && step >= 0 ? viewOf(now.def, step, state) : undefined;
}

type Known = Pick<GameState, "flags" | "inventory">;
/** Erster Schritt ab `from`, dessen Bedingung jetzt gilt, sonst -1 */
const stepFrom = ({ steps }: Epilog, from: number, state: Known) => steps.findIndex((s, i) => i >= from && (s.if === undefined || evalCondition(s.if, state)));

function viewOf(def: Epilog, step: number, state: Known): EpilogView {
  const { picture, text } = def.steps[step]!;
  const drawn = Object.hasOwn(def.pictures, picture) ? def.pictures[picture] : undefined;
  const figures = drawn?.figures.flatMap(({ figure, shades }): Shadow[] => {
    const now = shades.find((s) => s.if === undefined || evalCondition(s.if, state));
    return now ? [{ figure, as: now.as, own: now.own === true }] : [];
  });
  return { def, step, picture, text, ...(figures && { figures }) };
}

/** Beendet die laufende Folge. Rückgabe: ob eine lief. `after` läuft mit dem nächsten `tick` oder `runEffects`. */
export function shutEpilog({ state, events }: Open): boolean {
  if (!state.epilog) return false;
  const { epilog } = state.epilog;
  state.epilog = undefined;
  events.emit("epilogEnded", { epilog });
  return true;
}

/** Zeigt den ersten Schritt ab `from`, dessen Bedingung jetzt gilt (FA-E-90). Kommt keiner mehr, endet die Folge. */
function show(ctx: EffectContext, def: Epilog, from: number): void {
  const step = stepFrom(def, from, ctx.state);
  if (step < 0) return void shutEpilog(ctx);
  ctx.state.epilog = { epilog: def.id, step };
  ctx.events.emit("epilogStep", ctx.state.epilog);
}

function next(ctx: EffectContext): void {
  const now = readEpilog(ctx.content, ctx.state);
  if (!now) return void shutEpilog(ctx);
  show(ctx, now.def, now.step + 1);
}

const watching = (ctx: EffectContext): Blocker => ({
  advance() {
    if (ctx.state.epilog && !readEpilog(ctx.content, ctx.state)) shutEpilog(ctx); // Neuer Inhalt ohne diese Folge: Niemand käme mehr weiter.
    return ctx.state.epilog ? undefined : 0;
  },
  skip: (line) => (line ? next(ctx) : void shutEpilog(ctx)),
  finish: () => void shutEpilog(ctx),
});

/** Handler für `startEpilog`: das erste Bild, dann warten. Unbekannte Folge: `effect.epilog-missing`, die Liste läuft weiter. */
export function startEpilog(ctx: EffectContext, { epilog }: EffectOf<"startEpilog">): Outcome {
  const def = ctx.content.epilogs.get(epilog)?.def;
  if (!def) return { error: { code: "effect.epilog-missing", message: `Epilog „${epilog}“ gibt es nicht` } };
  show(ctx, def, 0);
  // `after` erst lesen, wenn es dran ist: Der Inhalt kann inzwischen neu sein.
  return { next: [(now) => ({ wait: watching(now) }), (now) => ({ next: now.content.epilogs.get(epilog)?.def.after ?? [] })] };
}
