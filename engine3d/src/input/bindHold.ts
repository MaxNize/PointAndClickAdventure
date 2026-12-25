// Maus, Finger und Tasten zum Gedrückthalten (hold.ts). Ein Druck gehört von Anfang bis Loslassen hierher, samt seinem Klick:
// Wer über das Ende einer Sequenz hinaus hält, löst im Spiel nichts aus.
import { isMuteKey } from "../features/sound/store.ts";
import { createHold, type Skippable } from "./hold.ts";
import { createHoldRing, type HoldView } from "./holdRing.ts";

export type HoldUse = Skippable & {
  /** Gehören Klicks und Tasten gerade hierher? Dann erreichen sie das Spiel nicht, auch wenn es nichts zu überspringen gibt. */
  owns(): boolean;
  /** Es gibt nur dieses Bild, keine Knöpfe: Jede Taste zählt. Sonst Leertaste und Eingabe. */
  whole?: boolean;
};
type Deps = { page?: EventTarget; view?: HoldView; /** Nächstes Bild */ frame?: (step: (ms: number) => void) => unknown; clock?: () => number };

/** So lange (ms) nach dem Loslassen kann der Klick noch kommen: Beim Antippen ist er ein eigenes, späteres Ereignis. */
export const CLICK_MS = 400;
/** Längster Schritt (s). Nach einem Ruck springt der Ring nicht voll. */
const LONGEST = 0.1;
/** Weiter gezogen (Bildpunkte) dreht jemand den Blick (features/director/freeLook.ts) und will nichts überspringen. */
const STRAY_PX = 24;
const MODIFIERS = new Set(["Shift", "Control", "Alt", "AltGraph", "Meta", "CapsLock", "NumLock"]);
/** Hier bedeuten Klick und Taste etwas anderes. */
const CHOICES = ".dialog-choices, .context-menu, dialog", CONTROLS = `${CHOICES}, button, a, input, select, .toolbar`;

const inside = (target: EventTarget | null, what: string) => !!(target as Partial<Element> | null)?.closest?.(what);
const swallow = (e: Event) => { e.preventDefault(); e.stopImmediatePropagation(); };
/** F1 bis F12 gehören dem Browser: Neuladen, Vollbild, Werkzeuge. */
const FUNCTION = /^F([1-9]|1[0-2])$/;
const plain = (e: KeyboardEvent) => !e.ctrlKey && !e.altKey && !e.metaKey && !MODIFIERS.has(e.key) && !FUNCTION.test(e.key) && !isMuteKey(e);

export function bindHold(use: HoldUse, { page = window, view = createHoldRing(), frame = requestAnimationFrame, clock = () => performance.now() }: Deps = {}): () => void {
  const hold = createHold(use), stop = new AbortController(), on = { signal: stop.signal, capture: true };
  /** Finger, Maus oder Taste, die zuletzt gedrückt wurde und noch unten ist. Bleibt gesetzt, auch wenn der Druck nichts mehr überspringt. Ein neuer Druck löst sie ab: Ihr Loslassen kann verloren gehen. */
  let source: string | undefined;
  /** Finger oder Maus, die hier gedrückt wurde und noch unten ist, auch wenn eine Taste sie abgelöst hat: Ihr Klick gehört nicht dem Spiel. */
  let pointer: string | undefined;
  let click: ReturnType<typeof setTimeout> | undefined, closed = false, drawing = false, last = 0, from = { x: 0, y: 0 };

  const draw = (ms: number) => {
    hold.update(Math.min(LONGEST, Math.max(0, ms - last) / 1000));
    last = ms;
    drawing = hold.busy;
    if (drawing) { view.show(hold.look); frame(draw); } else view.hide();
  };
  const wake = () => { if (drawing) return; drawing = true; last = clock(); frame(draw); };
  const settle = () => { clearTimeout(click); click = undefined; if (closed && !source && !pointer) stop.abort(); };
  const press = (by: string) => { source = by; hold.press(); wake(); };
  const lift = (counts: boolean) => { source = undefined; if (counts) hold.release(); else hold.cancel(); wake(); };
  const mine = (e: Event) => !closed && use.owns() && (use.whole || !inside(e.target, CONTROLS) || inside(e.target, ".inventory"));

  const listen = <E extends Event>(type: string, act: (e: E) => void) => page.addEventListener(type, act as (e: Event) => void, on);
  const of = (e: PointerEvent) => `pointer ${e.pointerId}`, keyOf = (e: KeyboardEvent) => `key ${e.code || e.key}`;

  listen<PointerEvent>("pointerdown", (e) => {
    pointer = undefined;
    settle();
    if (e.button !== 0 || !mine(e)) return;
    from = { x: e.clientX, y: e.clientY };
    press((pointer = of(e)));
  });
  for (const type of ["pointerup", "pointercancel"]) listen<PointerEvent>(type, (e) => {
    if (pointer !== of(e)) return;
    pointer = undefined;
    click = setTimeout(settle, CLICK_MS);
    if (source === of(e)) lift(type === "pointerup");
  });
  listen<PointerEvent>("pointermove", (e) => {
    if (pointer !== of(e)) return;
    const holds = source === pointer;
    if (e.buttons === 0) { pointer = undefined; if (holds) lift(false); settle(); } // Außerhalb des Fensters losgelassen, das meldet nicht jeder Browser.
    else if (holds && !use.whole && Math.hypot(e.clientX - from.x, e.clientY - from.y) > STRAY_PX) hold.cancel();
  });
  listen("blur", (e) => { if (e.target === page && (source || pointer)) { pointer = undefined; if (source) lift(false); settle(); } });
  listen<MouseEvent>("click", (e) => {
    const own = click !== undefined && e.detail !== 0;
    if (own || mine(e)) swallow(e);
    if (own) settle();
  });
  listen("contextmenu", (e) => {
    const pressed = pointer !== undefined || click !== undefined; // langes Antippen
    if (!pressed && !mine(e)) return;
    swallow(e);
    if (!pressed) { hold.press(); hold.release(); wake(); }
  });

  /** `whole`: Neuladen und dergleichen gehen weiter. Sonst nur die zwei Tasten, die auch im Gespräch weiterschalten. */
  const counts = (e: KeyboardEvent) => plain(e) && mineKey(e) && (use.whole || e.key === " " || e.key === "Enter");
  const mineKey = (e: KeyboardEvent) => !closed && use.owns() && (use.whole || (!inside(e.target, CHOICES) && !document.querySelector("dialog[open]")));
  listen<KeyboardEvent>("keydown", (e) => {
    if (source === keyOf(e)) {
      if (e.repeat) return swallow(e);
      lift(false); // Ihr Loslassen kam nie an, das ist ein neuer Druck.
      settle();
    }
    if (!counts(e)) return;
    swallow(e);
    if (!e.repeat) press(keyOf(e));
  });
  listen<KeyboardEvent>("keyup", (e) => {
    if (source !== keyOf(e)) return;
    swallow(e);
    lift(true);
    settle();
  });

  return () => {
    closed = true;
    hold.cancel();
    if (!source && !pointer && click === undefined) stop.abort();
  };
}
