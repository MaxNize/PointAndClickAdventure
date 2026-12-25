// Überspringen durch Gedrückthalten, ohne Browser: Wie lange ist gedrückt, wie voll ist der Ring, wann erscheint der Hinweis?
// Eröffnung, Auffaltung und Sequenzen teilen sich diesen Weg. Maus und Tasten: bindHold.ts, Bild: holdRing.ts.

/** So lange (s) muss man halten. */
export const HOLD_SEC = 1;
/** Kürzer (s) gilt als Klick. */
export const TAP_SEC = 0.35;
/** So lange (s) steht der Hinweis nach einem Klick, der nichts bewirkt. */
export const HINT_SEC = 2;
/** Ein voller Ring läuft in dieser Zeit (s) zurück, Ring und Hinweis blenden so schnell auf und ab. */
const BACK_SEC = 0.25, RISE_SEC = 0.08, FALL_SEC = 0.3;

export type Skippable = {
  /** Was gerade läuft und sich überspringen lässt. Wechselt es, während jemand hält, zählt dieser Druck nicht mehr. */
  now(): string | undefined;
  /** Gedrückt, ob kurz oder lang, zeigt sich erst beim Loslassen: Hier merkt sich `tap`, worauf. */
  press?(): void;
  /** Kurz gedrückt. `true`: Das hat schon etwas bewirkt, kein Hinweis. */
  tap?(): boolean;
  skip(): void;
};
/** Alles von 0 bis 1: Füllung des Rings, Deckkraft von Ring und Schrift */
export type HoldLook = { fill: number; ring: number; text: number };

const toward = (from: number, to: number, dt: number) => (to > from ? Math.min(to, from + dt / RISE_SEC) : Math.max(to, from - dt / FALL_SEC));

export function createHold({ now, press, tap, skip }: Skippable) {
  /** Was beim Drücken lief. Ohne Wert drückt niemand, oder der Druck zählt nicht mehr. */
  let held: string | undefined, sec = 0, hint = 0, full = false;
  const look: HoldLook = { fill: 0, ring: 0, text: 0 };
  /** Was beim Drücken lief, ist vorbei. */
  const drop = () => {
    const running = now();
    if (held !== running) held = undefined;
    if (running === undefined) hint = 0;
  };
  const fillUp = (dt: number) => {
    sec += dt;
    look.fill = Math.max(look.fill - dt / BACK_SEC, Math.min(1, sec / HOLD_SEC));
    if (sec < HOLD_SEC) return;
    held = undefined; hint = 0; full = true;
    skip();
  };
  return {
    look: look as Readonly<HoldLook>,
    /** Ist etwas zu sehen oder gedrückt? Sonst braucht es kein `update`. */
    get busy() { return held !== undefined || hint > 0 || look.ring > 0 || look.text > 0; },
    press() { press?.(); held = now(); sec = 0; full = false; },
    release() {
      const short = held !== undefined && held === now() && sec < TAP_SEC;
      held = undefined;
      if (short) hint = tap?.() ? 0 : HINT_SEC;
    },
    /** Losgelassen, ohne dass es als Klick zählt */
    cancel() { held = undefined; },
    update(dt: number) {
      drop();
      hint = Math.max(0, hint - dt);
      if (held !== undefined) fillUp(dt);
      else if (!full) look.fill = Math.max(0, look.fill - dt / BACK_SEC); // Voll bleibt er voll, bis er ausgeblendet ist.
      const pressed = held !== undefined;
      look.ring = toward(look.ring, pressed || hint > 0 ? 1 : 0, dt);
      look.text = toward(look.text, hint > 0 || (pressed && sec >= TAP_SEC) ? 1 : 0, dt);
      if (look.ring === 0) { look.fill = 0; full = false; }
    },
  };
}
