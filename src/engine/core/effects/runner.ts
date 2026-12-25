// Effekt-Läufer (FA-E-17, Engine-Konzept: Zeitmodell, Asset-Vertrag: Aktionen). Eine Warteschlange von Effekten,
// die der Reihe nach laufen. Sofortige Effekte laufen gleich durch, ein blockierender hält die Schlange an, bis
// `tick` ihn fertig meldet. `if` setzt seinen Zweig an seine eigene Stelle, Verschachtelung und Reihenfolge bleiben.
// Der Zustand des Läufers ist flüchtig und gehört nicht in den Spielstand.
import type { RuntimeError } from "../runtime/events.ts";
import { effectList, type Effect } from "../schema/effect.ts";
import { HANDLERS } from "./handlers.ts";
import type { Blocker, EffectContext, EffectHandler, EffectHandlers, EffectTask, EffectType, Outcome } from "./types.ts";

export type EffectRunner = {
  /** true, solange ein Effekt blockiert oder Effekte warten. */
  readonly busy: boolean;
  /**
   * Hängt `effects` hinten an die Schlange und führt aus, was sofort geht. Läuft schon ein Skript, kommen die
   * Effekte danach dran. Ruft ein Zuhörer `run` während eines Effekts auf, gilt dasselbe.
   */
  run(effects: readonly Effect[]): void;
  /** Wie `run` mit einem Eintrag, der kein Effekt aus dem Vertrag ist, z. B. Sequenz ab Schritt n (FA-DEV-14). */
  runTask(task: EffectTask): void;
  /**
   * Lässt `dtMs` Millisekunden für den blockierenden Effekt vergehen und führt danach aus, was sofort geht. Rückgabe: die
   * übrige Zeit, wenn danach nichts mehr wartet, sonst `undefined` (für verschachtelte Läufer, FA-E-20).
   */
  tick(dtMs: number): number | undefined;
  /**
   * Überspringt den blockierenden Effekt, wenn er das kann (`Blocker.skip`, FA-E-18), und führt danach aus, was sofort
   * geht. Sonst passiert nichts. `line`: höchstens einen Sprechtext beenden, nie eine ganze Zwischensequenz.
   */
  skip(line?: boolean): void;
  /**
   * Vorspulen (FA-E-20): Jeder wartende und jeder folgende Effekt stellt sofort sein Endergebnis her (`Blocker.finish`),
   * sofortige laufen normal. Hält an, wenn ein Effekt danach noch wartet.
   */
  fastForward(): void;
};

const unsupported = (type: string): RuntimeError => ({
  code: "effect.unsupported",
  message: `Effekt „${type}“ wird noch nicht unterstützt und übersprungen`,
});

/**
 * Höchstzahl an Effekten, die in einem Durchlauf ohne wartenden Effekt starten (FA-E-16). Zwei Räume, die sich per
 * `onEnter` gegenseitig zurückschicken, liefen sonst synchron endlos und froren den Tab ein. Handgeschriebene Listen
 * samt `if`-Zweigen und `onEnter` bleiben um Größenordnungen darunter, eine Schleife erreicht die Grenze in Millisekunden.
 * Nur verstrichene Zeit setzt den Zähler zurück: ein wartender Effekt (`wait`, `say`, Laufen), der vom Tick Zeit
 * verbraucht. Ein wartender Effekt, der sofort fertig ist (z. B. `walkTo` auf die eigene Position), und das Vorspulen
 * (FA-E-20) zählen nicht als Pause, eine Schleife liefe sonst ohne Pause.
 */
export const LOOP_LIMIT = 10_000;

export function createEffectRunner(ctx: EffectContext, handlers: EffectHandlers = HANDLERS): EffectRunner {
  const queue: (Effect | EffectTask)[] = [];
  let blocker: Blocker | undefined;
  let draining = false;
  let forwarding = false;
  const spawn = () => createEffectRunner(ctx, handlers);

  function handle(effect: Effect): Outcome {
    const handler = handlers[effect.type] as EffectHandler<EffectType> | undefined;
    return handler ? handler(ctx, effect, spawn) : { error: unsupported(effect.type) };
  }

  /** Startet einen Effekt über seinen Handler, eine Aufgabe (`runTask`) direkt. */
  function start(effect: Effect | EffectTask): void {
    const outcome = typeof effect === "function" ? effect(ctx, spawn) : handle(effect);
    if (!outcome) return;
    if ("next" in outcome) queue.unshift(...outcome.next);
    else if ("wait" in outcome) blocker = outcome.wait;
    else ctx.events.emit("error", outcome.error);
  }

  function discard(left: number): number {
    queue.length = 0;
    blocker = undefined;
    return left;
  }

  /** Gibt dem wartenden Effekt Zeit, beim Vorspulen sein Endergebnis. Rückgabe: übrige Zeit, sobald nichts mehr wartet. */
  function release(left: number): number | undefined {
    if (!blocker) return left;
    const rest = forwarding ? finishNow(blocker, left) : blocker.advance(left);
    if (rest !== undefined) blocker = undefined;
    return rest;
  }

  /**
   * Führt Effekte aus, bis einer blockiert oder die Schlange leer ist. `dtMs` ist die Zeit für Blockierer.
   * Rückgabe: übrige Zeit bei leerer Schlange, sonst `undefined`.
   */
  function drain(dtMs: number): number | undefined {
    if (draining) return undefined;
    draining = true;
    try {
      let left = dtMs;
      let started = 0; // Effekte seit der letzten verstrichenen Zeit, Schutz vor Endlosschleifen
      const abortLoop = () => {
        discard(left);
        ctx.events.emit("error", {
          code: "effect.loop",
          message: `Mehr als ${LOOP_LIMIT} Effekte ohne Pause, vermutlich eine Schleife (z. B. onEnter mit changeRoom hin und zurück). Die Warteschlange wurde verworfen`,
        });
        return left;
      };
      for (;;) {
        // Nach `endGame` läuft nichts mehr (FA-E-22): Rest der Liste, vorgemerkte und neue Effekte fallen weg.
        if (ctx.state.ended) return discard(left);
        const rest = release(left);
        if (rest === undefined) return undefined;
        if (rest < left) started = 0; // Zeit verging: eine echte Pause (LOOP_LIMIT)
        left = rest;
        // Noch einmal nach dem Blocker: Eine Zwischensequenz kann das Spiel in ihrem eigenen Läufer beenden (FA-E-20).
        if (ctx.state.ended) return discard(left);
        const next = queue.shift();
        if (!next) return left;
        start(next);
        if (++started > LOOP_LIMIT) return abortLoop();
      }
    } finally {
      draining = false;
    }
  }

  return {
    get busy() {
      return blocker !== undefined || queue.length > 0;
    },
    run(effects) {
      queue.push(...effects);
      drain(0);
    },
    runTask(task) {
      queue.push(task);
      drain(0);
    },
    tick(dtMs) {
      if (dtMs > 0) return drain(dtMs);
      return blocker || queue.length > 0 ? undefined : 0;
    },
    skip(line) {
      if (!blocker?.skip) return;
      blocker.skip(line);
      drain(0);
    },
    fastForward() {
      forwarding = true;
      try {
        drain(0);
      } finally {
        forwarding = false;
      }
    },
  };
}

/** Vorspulen eines Blockers (FA-E-20): Endergebnis, dann unbegrenzte Zeit. Verbraucht keine Zeit des Ticks. */
function finishNow(blocker: Blocker, left: number): number | undefined {
  blocker.finish?.();
  return blocker.advance(Infinity) === undefined ? undefined : left;
}

export type ParseEffectsResult = { ok: true; effects: Effect[] } | { ok: false; error: RuntimeError };

/** Prüft eine Effektliste von außen (z. B. DEV-Testzugang) mit dem Schema aus dem Asset-Vertrag. */
export function parseEffects(input: unknown): ParseEffectsResult {
  const parsed = effectList.safeParse(input);
  if (parsed.success) return { ok: true, effects: parsed.data };
  const message = parsed.error.issues.map((i) => `${i.path.join(".") || "(Liste)"}: ${i.message}`).join("; ");
  return { ok: false, error: { code: "effect.invalid", message: `Effektliste ungültig: ${message}` } };
}
