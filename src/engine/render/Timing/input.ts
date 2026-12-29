// Maus und Tasten am Zeitspiel (FA-E-63, FA-E-64). Gewertet wird das Drücken, mit der Zeit des Ereignisses. Solange gespielt wird, kommt ein
// Klick ins Bild nicht beim Raum an. Esc, Tab und alles mit Strg, Alt oder Cmd gehen durch, ebenso Klicks und Tasten in den Listen.
import type { OpenTiming } from "../../core/timing/types.ts";

type Deps = {
  open(): OpenTiming | undefined;
  /** Die Leiste mit den Knöpfen */ panel(): HTMLElement | null;
  hit(stamp: number): void;
  /** Der so vielte Ruf, ab 0 */ call(index: number, stamp: number): void;
  view?: Pick<EventTarget, "addEventListener">; page?: Pick<Document, "querySelector" | "activeElement">;
};
const CONTROLS = "button, a, input, select, textarea, dialog, .context-menu, .timing";
const isPress = ({ key }: KeyboardEvent) => key === " " || key === "Enter";
const isShortcut = (e: KeyboardEvent) => e.ctrlKey || e.altKey || e.metaKey;
const STEPS: Record<string, 1 | -1> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
const swallow = (e: Event) => { e.preventDefault(); e.stopImmediatePropagation(); };
const inRoom = ({ target }: Event) => !(target as Partial<Element> | null)?.closest?.(CONTROLS);

export function bindTimingInput({ open, panel, hit, call, view = window, page = document }: Deps): () => void {
  const stop = new AbortController(), playing = () => open()?.phase === "play";
  const listen = <E extends Event>(type: string, act: (e: E) => void) => view.addEventListener(type, act as (e: Event) => void, { signal: stop.signal, capture: true });
  /** Gehörte der letzte Druck ins Zeitspiel? Dann auch sein Klick, selbst wenn die Runde dazwischen zu Ende ging. */
  let mine = false;

  listen<PointerEvent>("pointerdown", (e) => {
    mine = e.button === 0 && playing() && inRoom(e);
    if (!mine) return;
    e.stopPropagation();
    if (open()!.kind === "beat") hit(e.timeStamp);
  });
  listen<MouseEvent>("click", (e) => { if ((mine || playing()) && inRoom(e)) swallow(e); });

  const calls = () => [...(panel()?.querySelectorAll<HTMLElement>("[data-call]") ?? [])];
  const focused = () => calls().indexOf(page.activeElement as HTMLElement);
  /** Pfeile gehen im Kreis durch die Rufe. */
  const move = (step: 1 | -1) => { const all = calls(), at = focused(); all[at < 0 ? (step > 0 ? 0 : all.length - 1) : (at + step + all.length) % all.length]?.focus(); };
  const onPress = (e: KeyboardEvent, kind: OpenTiming["kind"]) => {
    const at = focused();
    if ((at < 0 && panel()?.contains(page.activeElement)) || !playing()) return; // „Ohne Zeitdruck“ drückt der Browser, Sätze beendet das Spiel.
    swallow(e);
    if (e.repeat) return;
    if (kind === "beat") hit(e.timeStamp); else if (at >= 0) call(at, e.timeStamp);
  };
  listen<KeyboardEvent>("keydown", (e) => {
    const timing = open(), step = STEPS[e.key];
    if (!timing || isShortcut(e) || page.querySelector("dialog[open], .context-menu")) return;
    if (isPress(e)) return onPress(e, timing.kind);
    if (timing.kind !== "call" || !(step || /^[1-9]$/.test(e.key))) return;
    swallow(e);
    if (step) move(step); else if (!e.repeat) call(Number(e.key) - 1, e.timeStamp);
  });
  return () => stop.abort();
}
