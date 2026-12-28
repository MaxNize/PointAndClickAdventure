// Dialog-Ablauf (FA-E-19, Asset-Vertrag: Dialog, Engine-Konzept: Zeitmodell). Eine Zustandsmaschine je offenem Dialog:
// Zeilen und Effekte eines Knotens laufen über einen eigenen Effekt-Läufer, danach bietet der Dialog die Optionen mit
// erfüllter Bedingung an und wartet auf `choose`. Gesperrte (`lockedIf`, FA-E-46) stehen dabei, sind aber nicht wählbar. Die Option führt ihre Effekte aus und folgt `next` oder beendet bei
// `end`. Nach außen ist der Dialog ein Blocker: Die Effektliste mit `startDialog` steht, bis der Dialog endet.
// Der Dialog ist flüchtig und steht nicht im Spielstand. `state.dialog` sagt, ob einer offen ist (z. B. für `save.busy`).
import { balancedAfterDialog } from "../effects/scale/scale.ts";
import type { Blocker, EffectContext, SpawnRunner } from "../effects/types.ts";
import type { CommandContext, CommandResult } from "../runtime/commands.ts";
import type { Dialog, DialogNode, Effect } from "../schema/index.ts";
import { evalCondition } from "../state/conditions.ts";

/** Angebotene Option, wie die Darstellung sie zeigt. `locked`: zu sehen, aber nicht wählbar (FA-E-46). */
export type DialogChoice = { id: string; text: string; locked?: true };

/** Offener Dialog in `GameState.dialog`. `options` ist leer, solange Zeilen oder Effekte laufen, sonst ist mindestens eine wählbar. */
export type OpenDialog = { dialog: string; node: string; options: readonly DialogChoice[] };

type Option = NonNullable<DialogNode["options"]>[number];
type Offered = { option: Option; locked: boolean };
type Phase = { kind: "node"; node: DialogNode } | { kind: "choosing"; offered: Offered[] } | { kind: "chosen"; option: Option };

const NONE: readonly DialogChoice[] = Object.freeze([]);

/** Schlüssel der Spielfigur in `lines[].speaker` (Asset-Vertrag: Dialog). */
const PLAYER_SPEAKER = "player";

/** Wahl der Option je Spielzustand. Nur der offene Dialog steht hier, `choose` findet ihn darüber. */
const choosers = new WeakMap<object, (option: string) => CommandResult>();

const fail = (code: string, message: string): CommandResult => ({ ok: false, error: { code, message } });

/** Zeile als Effekt `say`, damit sie denselben Weg nimmt wie jeder Sprechtext (FA-E-18). `player` heißt Spielfigur. */
const lineEffect = (line: DialogNode["lines"][number]): Effect =>
  line.speaker === PLAYER_SPEAKER ? { type: "say", text: line.text } : { type: "say", text: line.text, speaker: line.speaker };

/**
 * Öffnet `def` am Knoten `start` und liefert den Blocker für den Effekt-Läufer. Der Knoten muss existieren, das prüft
 * der Aufrufer. Meldet `dialogOpened`, je Angebot `dialogOptions` und am Ende `dialogClosed`. `spawn` liefert den
 * inneren Läufer für Zeilen und Effekte.
 */
export function openDialog(ctx: EffectContext, def: Dialog, start: string, spawn: SpawnRunner): Blocker {
  const { state, events } = ctx;
  const sub = spawn();
  const view: OpenDialog = { dialog: def.id, node: start, options: NONE };
  let phase: Phase;
  let closed = false;
  // Ein Raumwechsel (`changeRoom` an einer Option oder im Knoten, FA-E-16) schließt den Dialog sofort. Die übrigen
  // Effekte, auch `onEnter` des Zielraums, laufen danach im inneren Läufer zu Ende, ohne `next` und ohne Angebot.
  // So darf `onEnter` selbst einen Dialog starten.
  const offRoom = events.on("roomEntered", () => close());

  const showOptions = (options: readonly DialogChoice[]) => {
    view.options = options;
    events.emit("dialogOptions", { dialog: def.id, node: view.node, options });
  };

  function close(): void {
    if (closed) return;
    closed = true;
    offRoom();
    if (choosers.get(state) === choose) choosers.delete(state);
    if (state.dialog === view) state.dialog = undefined;
    events.emit("dialogClosed", { dialog: def.id });
    // Gleichstand einer Waage im Gespräch (FA-E-67): `balanced` läuft jetzt im inneren Läufer, nach allem, was dort noch ansteht.
    for (const task of balancedAfterDialog(state)) sub.runTask(task);
  }

  /** Knoten betreten: Zeilen als Sprechtext, danach die Effekte des Knotens. Liest den Inhalt neu (FA-DEV-08). */
  function enter(id: string): void {
    const node = ctx.content.dialogs.get(def.id)?.nodes[id];
    if (!node) {
      events.emit("error", { code: "effect.dialog-missing", message: `Dialog „${def.id}“ hat keinen Knoten „${id}“ mehr` });
      return close();
    }
    view.node = id;
    phase = { kind: "node", node };
    sub.run([...node.lines.map(lineEffect), ...(node.effects ?? [])]);
  }

  /** Optionen anbieten, deren Bedingung jetzt erfüllt ist. Ist keine davon wählbar, endet der Dialog. */
  function offer(node: DialogNode): void {
    const offered = (node.options ?? [])
      .filter((o) => o.if === undefined || evalCondition(o.if, state))
      .map((option) => ({ option, locked: option.lockedIf !== undefined && evalCondition(option.lockedIf, state) }));
    if (offered.every((o) => o.locked)) return close();
    phase = { kind: "choosing", offered };
    showOptions(offered.map(({ option: { id, text }, locked }) => ({ id, text, ...(locked && { locked }) })));
  }

  /** Ein Schritt der Zustandsmaschine, sobald nichts mehr läuft. */
  function step(): void {
    if (phase.kind === "node") return offer(phase.node);
    if (phase.kind === "chosen" && phase.option.next !== undefined) return enter(phase.option.next);
    close();
  }

  /**
   * Schaltet weiter, bis der Dialog wartet (Sprechtext, Effekt, Auswahl) oder endet. true: Dialog ist zu und im inneren
   * Läufer läuft nichts mehr, der Blocker ist fertig.
   */
  function settle(): boolean {
    while (!closed) {
      if (state.ended) close(); // `endGame` verwirft alles, auch die eigenen Effekte (FA-E-22)
      else if (sub.busy || phase.kind === "choosing") return false;
      else step();
    }
    return !sub.busy;
  }

  function choose(option: string): CommandResult {
    const chosen = phase.kind === "choosing" ? phase.offered.find((o) => o.option.id === option) : undefined;
    if (!chosen) return fail("command.option-unknown", `Option „${option}“ wird im Dialog „${def.id}“ gerade nicht angeboten`);
    if (chosen.locked) return fail("command.option-locked", `Option „${option}“ ist im Dialog „${def.id}“ gerade gesperrt`);
    phase = { kind: "chosen", option: chosen.option };
    showOptions(NONE);
    sub.run(chosen.option.effects ?? []);
    settle();
    return { ok: true };
  }
  choosers.set(state, choose);
  state.dialog = view;
  events.emit("dialogOpened", { dialog: def.id, node: start });
  enter(start);

  return {
    advance(dtMs) {
      // Mit 0 (z. B. nach `choose` eines Dialogs aus `onEnter` im inneren Läufer) trotzdem weiterschalten, `tick(0)` täte nichts.
      if (dtMs > 0) sub.tick(dtMs);
      else sub.run([]);
      return settle() ? 0 : undefined;
    },
    // `skip` überspringt nur die laufende Zeile (FA-E-18), nicht den Dialog.
    skip: (line) => sub.skip(line),
    // Vorspulen einer Zwischensequenz (FA-E-20): Zeilen und Effekte enden sofort, bis zur nächsten Auswahl oder zum
    // Ende. Dort hält auch das Vorspulen an. Höchstens drei Runden: Effekte der Option, dann der Knoten nach `next`,
    // dann `balanced` einer Waage. Auch nach dem Schließen (Raumwechsel an einer Option), solange der innere Läufer noch `onEnter` abarbeitet.
    finish() {
      for (let round = 0; round < 3 && phase.kind !== "choosing" && (!closed || sub.busy); round++) {
        sub.fastForward();
        if (!closed) settle();
      }
    },
  };
}

/**
 * Befehl `choose(option)`: wählt eine angebotene Option des offenen Dialogs. Ohne offenen Dialog `command.no-dialog`,
 * mit einer Option, die gerade nicht angeboten wird, `command.option-unknown`,
 * mit einer gesperrten `command.option-locked`. In allen Fällen bleibt der Zustand.
 * Danach läuft der Effekt-Läufer gleich weiter, damit nach `end` der Rest der Liste ohne Warten auf `tick` startet.
 */
export function chooseOption(ctx: Pick<CommandContext, "state" | "runEffects">, cmd: { option: string }): CommandResult {
  const choose = choosers.get(ctx.state);
  if (!choose) return fail("command.no-dialog", "Kein Dialog offen, „choose“ hat nichts zu wählen");
  const result = choose(cmd.option);
  if (result.ok) ctx.runEffects([]);
  return result;
}
