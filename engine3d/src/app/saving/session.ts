// Das Speichern einer geöffneten Seite: womit sie beginnt, was der Titel anbietet und wer sichert (docs/vertrag/spielstand.md).
import type { ContentIndex } from "@engine/core/content/load.ts";
import type { SavedState } from "@engine/core/schema/state.ts";
import type { TitleGate } from "../../ui/title/gate.ts";
import type { SavedOffer } from "../../world/gameExtras.ts";
import type { Game } from "../game.ts";
import type { GameOptions } from "../options.ts";
import { createAutosave, type Autosave } from "./autosave.ts";
import { unknownFlags } from "./fit.ts";
import { FORMAT } from "./record.ts";
import { createSlots, type SlotStorage } from "./slots.ts";
import { chooseStart, createOrders, type Start } from "./start.ts";

type Deps = {
  /** `chapter`: Kapitelname in der Beschriftung des Stands (tools/lib/games.mjs) */ game: { id: string; chapter: string };
  build: string;
  /** Spielfiguren des Spiels, die erste ist die Vorgabe */ players: readonly string[];
  options: Pick<GameOptions, "title" | "flags" | "items">;
  /** Inhalt je Spielfigur, `undefined`, wenn er nicht lädt */ contentOf(figure: string): ContentIndex | undefined;
  storage: SlotStorage | undefined;
  tab: Parameters<typeof createOrders>[0];
  gate: Pick<TitleGate, "view" | "enter">;
  reload(): void;
};

export type Session = {
  readonly start: Start;
  /** Spielfigur des Stands. Sie geht der gemerkten Wahl vor und ändert sie nicht. */ readonly figure: string | undefined;
  readonly state: SavedState | undefined;
  /** Für den Titel */ readonly offer: SavedOffer | undefined;
  /** Beginnt von vorn. Der Stand bleibt, bis das neue Spiel zum ersten Mal sichert. */ fresh(): void;
  /** Gibt es einen Stand, mit dem es nach dem Neuladen weitergeht? */ canResume(): boolean;
  /** Sichert dieses Spiel, sobald `arm` gerufen ist. `undefined`, wenn die Adresse einen eigenen Anfang vorgibt. */ attach(game: Pick<Game, "ctx" | "onFrame" | "player">): Autosave | undefined;
};

/** Mit eigenem Anfang in der Adresse (Bilder, Tests, Links) wird weder gelesen noch geschrieben. */
export const usesSaves = ({ title, flags, items }: Deps["options"]): boolean => title && !flags.length && !items.length;

/** Nur Zufall, kein Bezug zu Person oder Gerät. `crypto.randomUUID` gibt es ohne https nicht überall. */
const newRun = () => Math.random().toString(36).slice(2, 12);

function report({ resumed, problem }: Start, content: ContentIndex | undefined): string | undefined {
  if (problem) console.warn(`${problem.code}: ${problem.message}`);
  if (!resumed) return undefined;
  const unknown = content ? unknownFlags(content, resumed.state) : [];
  if (unknown.length) console.info(`Der Spielstand kennt Flags, die niemand mehr setzt: ${unknown.join(", ")}`);
  if (!resumed.lost.length) return undefined;
  const note = `Der Stand ist älter als das Spiel. Es fehlt: ${resumed.lost.join(", ")}`;
  console.warn(`stand.changed: ${note}`);
  return note;
}

export function createSession(deps: Deps): Session {
  const { game, build, players, options, storage, gate } = deps, on = usesSaves(options), slots = createSlots({ storage: on ? storage : undefined, game: game.id }), orders = createOrders(deps.tab, game.id);
  const known = (figure: string) => players.find((id) => id === figure), contentOf = (figure: string) => deps.contentOf(known(figure) ?? players[0] ?? "");
  // Den Auftrag immer abholen, sonst gälte er später an einer anderen Adresse.
  const order = orders.take(), start: Start = on ? chooseStart({ slots, order, contentOf }) : { chosen: false }, { resumed, problem } = start;
  const placeOf = (room: string, content = contentOf(resumed?.record.figure ?? "")) => content?.rooms.get(room)?.def.name ?? "";
  const note = report(start, contentOf(resumed?.record.figure ?? ""));
  const fresh = () => { orders.give("neu"); deps.reload(); };
  /** `run`: ein Stand von vor dieser Nummer bekommt beim Fortsetzen eine. `leaving`: Diese Seite sichert nichts mehr. */
  const run = resumed?.record.run || newRun();
  let leaving = false;
  /** Die Welt steht schon auf dem Stand. Hat ein anderer Tab seither weitergespielt, gilt dessen Stand: Je Klick lädt die Seite einmal neu. */
  function resume() {
    if (resumed?.slot !== "auto" || !slots.overtaken()) return;
    leaving = true;
    orders.give("auto");
    deps.reload();
  }

  function offerOf(): SavedOffer | undefined {
    // Hinter dem Titel steht schon der Anfang, nur nach einer Störung hilft allein das Neuladen.
    if (problem) return { problem: problem.message, fresh: () => { if (gate.view.phase === "ready") gate.enter(); else fresh(); } };
    if (!resumed) return undefined;
    const { chapter, place } = resumed.record.label;
    return { chapter: chapter || game.chapter, place: place || placeOf(resumed.state.room), resume, fresh, ...(note !== undefined && { note }) };
  }
  return {
    start, fresh,
    figure: resumed && known(resumed.record.figure),
    state: resumed?.state,
    offer: offerOf(),
    canResume: () => on && slots.read("auto")?.ok === true,
    attach({ ctx: { host }, onFrame, player }) {
      if (!on) return undefined;
      const autosave = createAutosave({
        host, slots,
        from: resumed && { state: resumed.state, continues: resumed.slot === "auto" && !resumed.lost.length },
        wrap: (state) => ({
          format: FORMAT, game: game.id, run, figure: player.value, savedAt: new Date().toISOString(), build, playedMs: Math.round((resumed?.record.playedMs ?? 0) + host.clock),
          label: { chapter: game.chapter, place: placeOf(state.room, host.runtime.content) }, state,
        }),
      });
      const flush = () => { if (!leaving) autosave.flush(); };
      onFrame(({ dt }) => { if (!leaving) autosave.update(dt); });
      addEventListener("pagehide", flush);
      document.addEventListener("visibilitychange", () => { if (document.hidden) flush(); });
      return autosave;
    },
  };
}
