// Das Speichern einer geöffneten Seite: womit sie beginnt, was der Titel anbietet und wer sichert (docs/vertrag/spielstand.md).
import type { ContentIndex } from "@engine/core/content/load.ts";
import type { SavedState } from "@engine/core/schema/state.ts";
import type { TitleGate } from "../../ui/title/gate.ts";
import { chapterOf, type Chapter } from "../../world/chapters.ts";
import type { SavedOffer } from "../../world/gameExtras.ts";
import type { Game } from "../game.ts";
import { calmMotion } from "../motion.ts";
import type { GameOptions } from "../options.ts";
import { createAutosave, type Autosave } from "./autosave.ts";
import { unknownFlags } from "./fit.ts";
import { createHandOver, type HandOver } from "./handOver.ts";
import { FORMAT, type RecordResult, type SaveRecord } from "./record.ts";
import { createShelf, isLoadable, standsOf, type Kept, type Shelf } from "./shelf.ts";
import { canStore, createSlots, TEST_RUN, type Slot, type SlotStorage } from "./slots.ts";
import { attempt, chooseStart, createOrders, type Start } from "./start.ts";

type Deps = {
  /** `chapter`: Kapitelname in der Beschriftung des Stands (tools/lib/games.mjs) */ game: { id: string; chapter: string };
  build: string;
  /** Spielfiguren des Spiels, die erste ist die Vorgabe */ players: readonly string[];
  options: Pick<GameOptions, "title" | "flags" | "items">;
  /** Inhalt je Spielfigur, `undefined`, wenn er nicht lädt */ contentOf(figure: string): ContentIndex | undefined;
  /** Kapitel eines durchgehenden Spiels (docs/vertrag/kapitelwechsel.md) */ chapters?: readonly Chapter[] | undefined;
  storage: SlotStorage | undefined;
  tab: Parameters<typeof createOrders>[0];
  gate: Pick<TitleGate, "view" | "enter">;
  /** Beginnt mit diesem Stand statt mit `auto` und zählt wie ein neues Spiel. Nur die Testerhilfen geben einen mit (src/dev). */ given?: RecordResult | undefined;
  reload(): void;
};

export type Session = {
  readonly start: Start;
  /** Spielfigur des Stands. Sie geht der gemerkten Wahl vor und ändert sie nicht. */ readonly figure: string | undefined;
  readonly state: SavedState | undefined;
  /** `state` ist der Anfang eines Kapitels: `onEnter` läuft noch. */ readonly opens: boolean;
  /** Was der Spieler vor dem Beginnen wissen muss: Ohne Speicher endet das Spiel nach dem Kapitel. */ readonly warning: string | undefined;
  /** Kapitel, das der Stand spielt, das erste ist 0 */ readonly chapter: number;
  /** Für den Titel */ readonly offer: SavedOffer | undefined;
  /** Beginnt von vorn. Der Stand bleibt, bis das neue Spiel zum ersten Mal sichert. */ fresh(): void;
  /** Gibt es einen Stand, mit dem es nach dem Neuladen weitergeht? */ canResume(): boolean;
  /** Ist der automatische Stand zu kurz, um beim nächsten Spiel als „Vorheriges Spiel“ liegen zu bleiben? */ isShort(): boolean;
  /** Bleibt er liegen und verdrängt dabei ein anderes „Vorheriges Spiel“? */ replaces(): boolean;
  /** Gibt es außer dem automatischen einen Stand, der lädt? */ readonly loadable: boolean;
  /** Stände laden und speichern in diesem Spiel. `undefined`, wenn die Adresse einen eigenen Anfang vorgibt. */ shelf(game: Pick<Game, "ctx" | "player">): Shelf | undefined;
  /** Packt den Zustand dieses Spiels in die Hülle. */ wrap(game: Pick<Game, "ctx" | "player">, state: SavedState): SaveRecord;
  /** Der automatische Stand, wenn er zu diesem Durchgang gehört */ readonly latest: SaveRecord | undefined;
  /** Sichert dieses Spiel, sobald `arm` gerufen ist. `undefined`, wenn die Adresse einen eigenen Anfang vorgibt. */ attach(game: Pick<Game, "ctx" | "onFrame" | "player">): Autosave | undefined;
  /** Führt am Kapitelende ins nächste Kapitel, erst nach `attach`. `undefined`: Das Spiel endet wie jedes andere. */ handOver(game: Pick<Game, "ctx" | "player">): HandOver | undefined;
};

/** Mit eigenem Anfang in der Adresse (Bilder, Tests, Links) wird weder gelesen noch geschrieben. */
export const usesSaves = ({ title, flags, items }: Deps["options"]): boolean => title && !flags.length && !items.length;

/** So lange wird es dunkel, bevor die Seite das nächste Kapitel lädt. Dieselbe Zeit steht in ui/styles/end.css. */
const VEIL_MS = 800;

/** Nur Zufall, kein Bezug zu Person oder Gerät. `crypto.randomUUID` gibt es ohne https nicht überall. */
const newRun = () => Math.random().toString(36).slice(2, 12);

/** Nummer des Durchgangs. Ein Stand von vor dieser Nummer bekommt beim Fortsetzen eine, ein mitgegebener immer eine neue mit eigenem Anfang. */
function runOf(resumed: Start["resumed"]): string {
  if (!resumed) return newRun();
  return resumed.slot ? resumed.record.run || newRun() : TEST_RUN + newRun();
}

/** Zeit (ms) seit dem Laden: Nur „Fortsetzen“ zählt weiter. Ein anderer Platz beginnt bei 0, sein Stand liegt dort ja noch (`stays` in slots.ts). */
const sinceLoad = (resumed: Start["resumed"]): number => (resumed?.slot === "auto" ? resumed.record.sinceLoadMs ?? resumed.record.playedMs : 0);

/** Das laufende Kapitel steht in den Flags, ein Einzelspiel hat nur eines. */
const chapterIn = ({ chapters = [] }: Deps, state: SavedState | undefined): number => chapterOf(chapters, new Set(state?.flags));
const startChapter = (deps: Deps, { resumed }: Start): number => chapterIn(deps, resumed?.state);
const chapterName = (deps: Deps, state: SavedState): string => deps.chapters?.[chapterIn(deps, state)]?.name ?? deps.game.chapter;
const warningOf = ({ chapters, storage }: Deps): string | undefined =>
  chapters && !canStore(storage) ? `Dieser Browser lässt kein Speichern zu. Nach „${chapters[0]?.name}“ geht es deshalb nicht weiter.` : undefined;

function report({ resumed, problem, setback }: Start, content: ContentIndex | undefined): string | undefined {
  for (const e of [problem, setback]) if (e) console.warn(`${e.code}: ${e.message}`);
  if (!resumed) return undefined;
  const unknown = content ? unknownFlags(content, resumed.state) : [];
  if (unknown.length) console.info(`Der Spielstand kennt Flags, die niemand mehr setzt: ${unknown.join(", ")}`);
  const older = resumed.lost.length ? `Der Stand ist älter als das Spiel. Es fehlt: ${resumed.lost.join(", ")}` : undefined;
  if (older) console.warn(`stand.changed: ${older}`);
  return [setback && `${setback.message} Weiter geht es mit deinem automatischen Stand.`, older].filter(Boolean).join(" ") || undefined;
}

export function createSession(deps: Deps): Session {
  const { game, build, players, options, storage, gate, chapters } = deps, chained = chapters !== undefined, on = usesSaves(options), slots = createSlots({ storage: on ? storage : undefined, game: game.id }), orders = createOrders(deps.tab, game.id);
  const known = (figure: string) => players.find((id) => id === figure), contentOf = (figure: string) => deps.contentOf(known(figure) ?? players[0] ?? "");
  // Den Auftrag immer abholen, sonst gälte er später an einer anderen Adresse.
  const order = orders.take(), start: Start = on ? chooseStart({ slots, order, given: deps.given, contentOf, chained }) : { chosen: false }, { resumed, problem } = start;
  const placeOf = (room: string, content = contentOf(resumed?.record.figure ?? "")) => content?.rooms.get(room)?.def.name ?? "";
  const note = report(start, contentOf(resumed?.record.figure ?? ""));
  const loads = (slot: Slot) => attempt({ slots, contentOf, chained }, slot);
  const isShort = () => slots.read("auto")?.ok === true && !slots.keeps(), replaces = () => slots.read("auto")?.ok === true && slots.replaces();
  const fresh = () => { orders.give("neu"); deps.reload(); };
  /** `leaving`: Diese Seite sichert nichts mehr. */
  const run = runOf(resumed);
  let leaving = false, saving: Autosave | undefined;
  /** Die Welt steht schon auf dem Stand. Hat ein anderer Tab seither weitergespielt, gilt dessen Stand: Je Klick lädt die Seite einmal neu. */
  function resume() {
    if (resumed?.slot !== "auto" || !slots.overtaken()) return;
    leaving = true;
    orders.give("auto");
    deps.reload();
  }

  /** Ins nächste Kapitel. Hat der Spieler inzwischen selbst etwas gewählt, gilt das. */
  function leave() {
    leaving = true;
    if (!orders.waiting()) orders.give("auto");
    deps.reload();
  }

  function offerOf(): SavedOffer | undefined {
    // Hinter dem Titel steht schon der Anfang, nur nach einer Störung hilft allein das Neuladen.
    if (problem) return { problem: problem.message, fresh: () => { if (gate.view.phase === "ready") gate.enter(); else fresh(); } };
    if (!resumed) return undefined;
    const { chapter, place } = resumed.record.label;
    return { chapter: chapter || chapterName(deps, resumed.state), place: place || placeOf(resumed.state.room), resume, fresh, ...(note !== undefined && { note }), ...(isShort() && { isShort: true }), ...(replaces() && { replaces: true }) };
  }
  const wrap: Session["wrap"] = ({ ctx: { host }, player }, state) => ({
    format: FORMAT, game: game.id, run, figure: player.value, savedAt: new Date().toISOString(), build, playedMs: Math.round((resumed?.record.playedMs ?? 0) + host.clock),
    sinceLoadMs: Math.round(sinceLoad(resumed) + host.clock),
    label: { chapter: chapterName(deps, state), place: placeOf(state.room, host.runtime.content) }, state,
  });
  const latest = () => { const read = slots.read("auto"); return read?.ok && read.record.run === run ? read.record : undefined; };
  const kept = (): Kept => {
    const { wrote = false, failed = false } = saving ?? {}, slot = resumed?.slot;
    return wrote ? { state: latest()?.state, onSlot: false, failed } : { state: slot && resumed?.state, onSlot: slot !== undefined && slot !== "auto", failed };
  };
  return {
    start, fresh, wrap, isShort, replaces,
    get latest() { return latest(); },
    loadable: standsOf({ slots, loads, chapters }).some((stand) => stand.slot !== "auto" && isLoadable(stand)),
    shelf: (game) => (on ? createShelf({ slots, loads, chapters, orders, reload: deps.reload, runtime: game.ctx.host.runtime, wrap: (state) => wrap(game, state), kept }) : undefined),
    figure: resumed && known(resumed.record.figure),
    state: resumed?.state,
    opens: resumed?.opens ?? false,
    warning: on ? warningOf(deps) : undefined,
    chapter: startChapter(deps, start),
    offer: offerOf(),
    canResume: () => on && slots.read("auto")?.ok === true,
    attach(played) {
      if (!on) return undefined;
      const autosave = saving = createAutosave({
        host: played.ctx.host, slots,
        from: resumed && { state: resumed.state, continues: resumed.slot === "auto" && !resumed.lost.length, opens: resumed.opens },
        wrap: (state) => wrap(played, state),
      });
      const flush = () => { if (!leaving) autosave.flush(); };
      played.onFrame(({ dt }) => { if (!leaving) autosave.update(dt); });
      addEventListener("pagehide", flush);
      document.addEventListener("visibilitychange", () => { if (document.hidden) flush(); });
      return autosave;
    },
    handOver: (played) => (on && chapters ? createHandOver({ runtime: played.ctx.host.runtime, chapters, slots, wrap: (state) => wrap(played, state), owns: () => saving?.owns ?? false, leave, veilMs: () => (calmMotion() ? 0 : VEIL_MS) }) : undefined),
  };
}
