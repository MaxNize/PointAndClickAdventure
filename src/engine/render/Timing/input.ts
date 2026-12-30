// Maus und Tasten am Zeitspiel (FA-E-63, FA-E-64, FA-E-66). Gewertet wird das Drücken, mit der Zeit des Ereignisses. Solange gespielt wird, kommt ein
// Klick ins Bild nicht beim Raum an. Esc, Tab und alles mit Strg, Alt oder Cmd gehen durch, ebenso Klicks und Tasten in den Listen.
import type { OpenTiming } from "../../core/timing/types.ts";

type Deps = {
  open(): OpenTiming | undefined;
  /** Die Leiste mit den Knöpfen */ panel(): HTMLElement | null;
  hit(stamp: number): void;
  /** Der so vielte Ruf, beim Brauen die so vielte Zutat, ab 0 */ call(index: number, stamp: number): void;
  /** Beim Brauen: Flamme eine Stufe größer oder kleiner */ fire(by: 1 | -1, stamp: number): void;
  view?: Pick<EventTarget, "addEventListener">; page?: Pick<Document, "querySelector" | "activeElement">;
};
const CONTROLS = "button, a, input, select, textarea, dialog, .context-menu, .timing";
const isPress = ({ key }: KeyboardEvent) => key === " " || key === "Enter";
const isShortcut = (e: KeyboardEvent | WheelEvent) => e.ctrlKey || e.altKey || e.metaKey;
const STEPS: Record<string, 1 | -1> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
const FLAMES: Record<string, 1 | -1> = { ArrowUp: 1, ArrowDown: -1 };
/** Ein Raster am Rad ist eine Stufe, ein Wisch auf dem Tastfeld höchstens eine je `WHEEL_MS`. Kleiner als `WHEEL_LEAST` ist nur Zittern. */
const WHEEL_MS = 120, WHEEL_LEAST = 4;
const swallow = (e: Event) => { e.preventDefault(); e.stopImmediatePropagation(); };
const inRoom = ({ target }: Event) => !(target as Partial<Element> | null)?.closest?.(CONTROLS);

export function bindTimingInput({ open, panel, hit, call, fire, view = window, page = document }: Deps): () => void {
  const stop = new AbortController(), playing = () => open()?.phase === "play";
  const covered = () => page.querySelector("dialog[open], .context-menu") !== null;
  const listen = <E extends Event>(type: string, act: (e: E) => void) => view.addEventListener(type, act as (e: Event) => void, { signal: stop.signal, capture: true, passive: false });
  /** Gehörte der letzte Druck ins Zeitspiel? Dann auch sein Klick, selbst wenn die Runde dazwischen zu Ende ging. */
  let mine = false;

  listen<PointerEvent>("pointerdown", (e) => {
    mine = e.button === 0 && playing() && inRoom(e);
    if (!mine) return;
    e.stopPropagation();
    if (open()!.kind === "beat") hit(e.timeStamp);
  });
  listen<MouseEvent>("click", (e) => { if ((mine || playing()) && inRoom(e)) swallow(e); });

  let turned = -Infinity;
  listen<WheelEvent>("wheel", (e) => {
    if (!playing() || open()!.kind !== "heat" || isShortcut(e) || covered()) return;
    swallow(e);
    if (Math.abs(e.deltaY) < WHEEL_LEAST || e.timeStamp - turned < WHEEL_MS) return;
    turned = e.timeStamp;
    fire(e.deltaY < 0 ? 1 : -1, e.timeStamp);
  });

  const calls = () => [...(panel()?.querySelectorAll<HTMLElement>("[data-call]") ?? [])];
  const focused = () => calls().indexOf(page.activeElement as HTMLElement);
  /** Pfeile gehen im Kreis durch die Rufe oder Zutaten. */
  const move = (step: 1 | -1) => { const all = calls(), at = focused(); all[at < 0 ? (step > 0 ? 0 : all.length - 1) : (at + step + all.length) % all.length]?.focus(); };
  /** Leertaste oder Eingabe auf einem Knopf, der weder Ruf noch Zutat ist? Den drückt der Browser. */
  const onOther = () => focused() < 0 && !!panel()?.contains(page.activeElement);
  const onPress = (e: KeyboardEvent, kind: OpenTiming["kind"]) => {
    if (!playing()) return; // Sätze beendet das Spiel.
    // Gehalten liefe die Flamme sonst Stufe um Stufe bis zum Überkochen.
    if (onOther()) { if (kind === "heat" && e.repeat) swallow(e); return; }
    swallow(e);
    if (e.repeat) return;
    const at = focused();
    if (kind === "beat") hit(e.timeStamp); else if (at >= 0) call(at, e.timeStamp);
  };
  /** Pfeile und Ziffern. Rückgabe: was die Taste tut, wenn sie hier etwas bedeutet */
  const actOf = ({ key, timeStamp }: KeyboardEvent, kind: OpenTiming["kind"]) => {
    const by = FLAMES[key], step = STEPS[key];
    if (kind === "beat") return undefined;
    if (by && kind === "heat") return { once: true, run: () => fire(by, timeStamp) };
    if (step) return { once: false, run: () => move(step) };
    return /^[1-9]$/.test(key) ? { once: true, run: () => call(Number(key) - 1, timeStamp) } : undefined;
  };
  listen<KeyboardEvent>("keydown", (e) => {
    const timing = open();
    if (!timing || isShortcut(e) || covered()) return;
    if (isPress(e)) return onPress(e, timing.kind);
    const act = actOf(e, timing.kind);
    if (!act) return;
    swallow(e);
    if (!(act.once && e.repeat)) act.run();
  });
  return () => stop.abort();
}
