// Typen des Effekt-Läufers (FA-E-17, Engine-Konzept: Modulschnitt und Zeitmodell, Asset-Vertrag: Aktionen).
// Ein Handler je Effekt-Typ. Er ändert den Zustand über `ctx` und sagt mit seinem Ergebnis, wie es weitergeht.
import type { ContentIndex } from "../content/load.ts";
import type { EngineEvents, EventBus, RuntimeError } from "../runtime/events.ts";
import type { GameState } from "../runtime/state.ts";
import type { ContentError, Effect } from "../schema/index.ts";
import type { World } from "../state/world.ts";
import type { EffectRunner } from "./runner.ts";

/** Alles, was ein Handler lesen und ändern darf. Folge-Stories ergänzen hier, was ihre Handler brauchen. */
export type EffectContext = {
  /** Aktueller Inhalt. Bei jedem Zugriff neu lesen, die Laufzeit kann ihn ersetzen (FA-DEV-08). */
  readonly content: ContentIndex;
  /** Lesen ja. Flags und Inventar nur über `world` ändern, damit Ereignisse und Folgen stimmen. */
  readonly state: GameState;
  readonly world: World;
  readonly events: EventBus<EngineEvents>;
  /** Ladefehler zum aktuellen Inhalt, z. B. für ungültige Räume beim Raumwechsel (FA-E-16). Ohne Angabe keine. */
  readonly loadErrors?: readonly ContentError[];
};

/**
 * Ein Effekt, der die Liste anhält, z. B. `wait` oder `say`, später `walkTo`. Der Läufer ruft `advance` gleich nach
 * dem Start mit der übrigen Zeit des laufenden Ticks auf (außerhalb von `tick` mit 0), danach bei jedem `tick` mit
 * dessen Zeit und bei jedem `runEffects` während des Blockierens mit 0. Rückgabe: die übrige Zeit (≥ 0), sobald der
 * Effekt fertig ist, sonst `undefined`. Die übrige Zeit bekommt der nächste Effekt, so bleiben große Ticks
 * deterministisch. Ein Blocker ohne eigene Dauer (z. B. bis Dialogende) prüft seinen Zustand und gibt dann 0 zurück.
 */
export type Blocker = {
  advance(dtMs: number): number | undefined;
  /**
   * Befehl `skip`: beendet oder überspringt, was der Effekt als überspringbar anbietet. `say` endet sofort, danach
   * liefert `advance` die ganze Zeit als übrig (FA-E-18). Ein Dialog überspringt nur die laufende Zeile und wartet weiter
   * (FA-E-19). Eine Zwischensequenz spult vor (FA-E-20), mit `line` reicht sie es nach innen weiter: Dort endet nur der
   * laufende Sprechtext. Ohne `skip` lässt sich der Effekt nicht überspringen.
   */
  skip?(line?: boolean): void;
  /**
   * Vorspulen einer Zwischensequenz (FA-E-20): stellt das Endergebnis sofort her, z. B. Figur am Ziel. Danach ruft der
   * Läufer `advance(Infinity)`. Ohne `finish` reicht das allein (`wait`, `say`). Wartet der Effekt danach noch (z. B. auf
   * eine Eingabe), hält er auch das Vorspulen an.
   */
  finish?(): void;
};

/**
 * Ergebnis eines Handlers:
 * - nichts: fertig, der nächste Effekt läuft sofort.
 * - `next`: fertig, diese Effekte laufen an seiner Stelle als Nächstes (`if`), auch Aufgaben ohne Effekt-Typ (`stepRound`).
 * - `wait`: blockiert, bis `wait.advance` fertig meldet.
 * - `error`: gescheitert. Der Läufer meldet das Ereignis `error` und läuft mit dem nächsten Effekt weiter.
 */
export type Outcome = void | { next: readonly (Effect | EffectTask)[] } | { wait: Blocker } | { error: RuntimeError };

export type EffectType = Effect["type"];
export type EffectOf<K extends EffectType> = Extract<Effect, { type: K }>;
/** Neuer, leerer Läufer mit demselben Kontext und denselben Handlern, für eigene Abschnitte (Zwischensequenz, FA-E-20). */
export type SpawnRunner = () => EffectRunner;
export type EffectHandler<K extends EffectType> = (ctx: EffectContext, effect: EffectOf<K>, spawn: SpawnRunner) => Outcome;
/** Eintrag der Warteschlange ohne Effekt-Typ aus dem Vertrag, z. B. Sequenz ab Schritt n (FA-DEV-14). Läuft wie ein Handler. */
export type EffectTask = (ctx: EffectContext, spawn: SpawnRunner) => Outcome;

/** Registry: höchstens ein Handler je Typ. Fehlt einer, meldet der Läufer `effect.unsupported`. */
export type EffectHandlers = { [K in EffectType]?: EffectHandler<K> };
