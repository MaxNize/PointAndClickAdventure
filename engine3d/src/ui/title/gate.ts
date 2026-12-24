// Der Eingang: Ladezustand, „Eintreten“ und der Übergang ins Spiel. Ohne React, damit die Regie den Übergang führen kann:
//
//   titleGate.openWith(async (title) => { zeigeSvg(); title.clear(); await auffaltung(); });
//
// Der Kern läuft erst los, wenn das zurückgegebene Versprechen erfüllt ist. Ohne `openWith` schwingen die Türen auf.
export type TitlePhase = "loading" | "ready" | "opening" | "gone" | "failed";
export type TitleView = {
  phase: TitlePhase;
  /** 0 bis 1 */
  progress: number;
  /** Was gerade geschieht, bei `failed` der Grund */
  text: string;
  /** Ein Satz zum Rückfall auf WebGL2 */
  note?: string;
  /** `doors`: Türen schwingen auf. `clear`: Der Titel blendet nur aus. `covered`: Er steht noch, die Regie bereitet vor. */
  opening?: "doors" | "clear" | "covered";
};
export type Opening = (title: { /** Titel in 0,4 s ausblenden */ clear(): void }) => Promise<void>;

export type TitleGate = {
  readonly view: TitleView;
  subscribe(listener: () => void): () => void;
  progress(share: number, text: string): void;
  ready(note?: string): void;
  fail(reason: string): void;
  /** „Eintreten“. Wirkt nur einmal und nur, wenn alles geladen ist. */
  enter(): void;
  /** Ersetzt den Übergang. Der letzte Aufruf vor „Eintreten“ gilt. Gibt eine Funktion zum Zurücknehmen zurück. */
  openWith(opening: Opening): () => void;
  /** Der eigene Übergang ist kaputt, meldet den Fehler. Läuft er gerade, beginnt das Spiel sofort. Vor „Eintreten“ schwingen stattdessen die Türen auf. */
  abort(error: unknown): void;
  /** Erfüllt, wenn der Übergang vorbei ist und das Kapitel beginnen darf */
  readonly entered: Promise<void>;
};

export const DOORS_MS = 1800;
const pause = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

export function createTitleGate(doorsMs = DOORS_MS): TitleGate {
  let view: TitleView = { phase: "loading", progress: 0, text: "Wird aufgeschlossen" }, custom: Opening | undefined;
  const listeners = new Set<() => void>(), entered = Promise.withResolvers<void>();
  const set = (change: Partial<TitleView>) => { view = { ...view, ...change }; for (const l of [...listeners]) l(); };
  const report = (e: unknown) => console.error(`title.opening-failed: Der Übergang ist abgebrochen, das Spiel beginnt trotzdem: ${String(e)}`);
  let breakOff = (_: unknown) => {};
  const run = async () => {
    const opening = custom, broken = Promise.withResolvers<never>();
    breakOff = broken.reject;
    set({ phase: "opening", opening: opening ? "covered" : "doors" });
    try {
      await Promise.race([broken.promise, opening ? opening({ clear: () => { if (view.phase === "opening") set({ opening: "clear" }); } }) : pause(doorsMs)]);
    } catch (e) {
      report(e);
    }
    set({ phase: "gone" });
    entered.resolve();
  };
  return {
    get view() { return view; },
    subscribe(listener) { listeners.add(listener); return () => void listeners.delete(listener); },
    progress(share, text) { if (view.phase === "loading") set({ progress: Math.max(view.progress, Math.min(1, share)), text }); },
    ready(note) { if (view.phase === "loading") set({ phase: "ready", progress: 1, text: "", ...(note ? { note } : {}) }); },
    fail(reason) { set({ phase: "failed", text: reason }); },
    enter() { if (view.phase === "ready") void run(); },
    openWith(opening) { custom = opening; return () => { if (custom === opening) custom = undefined; }; },
    abort(error) { if (view.phase === "opening") breakOff(error); else { custom = undefined; report(error); } },
    entered: entered.promise,
  };
}

export const titleGate = createTitleGate();
