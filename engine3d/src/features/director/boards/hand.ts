// Maus und Tasten am Brett (FA-E-62). Ziehen, klicken und tasten gehen alle drei. Solange das Brett offen ist, kommt nichts davon beim
// Raum oder beim Menü an: Die Zuhörer hängen vor allen anderen am Fenster und halten auf, was sie selbst brauchen.
import type { Layout, Spot } from "./layout.ts";
import type { Hand } from "./motion.ts";

/** Wie beim Drehen der Kamera (freeLook.ts): Darunter ist es ein Klick. */
const DRAG_PX = 7;
export type HandDeps = {
  canvas: HTMLElement; layout(): Layout | undefined; /** Hält Maus und Tasten vom Raum fern, auch solange der Leim läuft */ open(): boolean; /** Man darf greifen */ live(): boolean; /** Punkt auf der Unterlage unter der Maus */ point(x: number, y: number): Spot | undefined; close(): void;
  /** Panel mit den Knöpfen: Dort gelten Klick und Eingabe wie immer. */ panel: HTMLElement;
  /** Beendet einen laufenden Satz. Rückgabe: ob einer lief, dann zählt der Druck nicht weiter. */ hush(): boolean;
};
type Press = { x: number; y: number; far: boolean; fresh: boolean };

/** Nehmen, führen, drehen, ablegen, ohne Fenster */
export function createGrip(layout: () => Layout | undefined) {
  const hand: Hand = { at: [0, 0], direct: false }, done = { laid: false, turned: false };
  let grab: Spot = [0, 0];
  const limit = (v: number, half: number) => Math.max(-half, Math.min(half, v));
  const grip = {
    hand,
    /** Alles schon einmal gemacht? `turns`: Es gibt etwas zu drehen */ known: (turns = true) => done.laid && (done.turned || !turns),
    under(spot: Spot): string | undefined {
      const on = layout();
      return on?.ids.map((id) => ({ id, d: on.missOf(id, spot) })).filter((o) => o.d < 0).sort((a, b) => a.d - b.d)[0]?.id;
    },
    take(id: string, from?: Spot) {
      const at = layout()!.restOf(id), [x, z] = from ?? at;
      hand.held = id; hand.at = at; hand.direct = from !== undefined; hand.focus = undefined;
      grab = [at[0] - x, at[1] - z];
    },
    put() { const id = hand.held; if (id) { layout()!.drop(id, hand.at); done.laid = true; } delete hand.held; return id; },
    /** Lässt los, das Stück kehrt zurück */ drop() { delete hand.held; },
    turn(by: 1 | -1) { const id = hand.held ?? hand.hover ?? hand.focus; if (id) { layout()!.turn(id, by); done.turned = true; } },
    lead([x, z]: Spot) { if (!hand.held) return; const [w, d] = layout()!.roomOf(hand.held); hand.direct = true; hand.at = [limit(x + grab[0], w + 0.025), limit(z + grab[1], d + 0.025)]; },
    /** Mit Pfeilen: über die Plätze hinauf und hinab, zur Seite auf die freie Fläche */
    steer(dx: number, dz: number) {
      if (!hand.held) return;
      const on = layout()!, aside = on.asideOf(hand.held), slots = on.slots(), now = slots.findIndex((s) => s.id === on.slotAt(hand.at)), [x, z] = hand.at;
      hand.direct = false;
      if (dx) hand.at = Math.abs(x) > on.reach && Math.sign(x) !== dx ? [0, z] : [aside * dx, z];
      else if (now < 0) hand.at = [x, limit(z + dz * 0.06, on.roomOf(hand.held)[1])];
      else hand.at = [0, slots[Math.max(0, Math.min(slots.length - 1, now + dz))]!.z];
    },
    release() { delete hand.held; hand.hover = hand.focus = undefined; },
  };
  return grip;
}

const foreign = (e: KeyboardEvent) => e.ctrlKey || e.altKey || e.metaKey || /^F\d/.test(e.key);
const isEnter = (e: KeyboardEvent) => e.key === "Enter" || e.key === " ";
const stop = (e: Event) => { e.stopImmediatePropagation(); e.preventDefault(); };

export function createHand({ canvas, layout, open, live, point, close, panel, hush }: HandDeps) {
  const off = new AbortController(), grip = createGrip(layout), { hand } = grip;
  let press: Press | undefined, wheel = 0;
  const listen = <K extends keyof WindowEventMap>(type: K, run: (e: WindowEventMap[K]) => void) => window.addEventListener(type, (e) => { if (open() && !(e.target instanceof Node && panel.contains(e.target) && type !== "keydown")) run(e); }, { signal: off.signal, capture: true, passive: false });
  const onCanvas = (e: Event) => e.target === canvas;

  const begin = (e: PointerEvent, at: Spot) => {
    const fresh = !hand.held, id = hand.held ?? grip.under(at);
    if (!id) return;
    if (fresh) grip.take(id, at);
    hand.direct = true;
    press = { x: e.clientX, y: e.clientY, far: false, fresh };
  };
  listen("pointerdown", (e) => {
    if (!onCanvas(e)) return;
    stop(e);
    if (hush() || !live()) return;
    const at = point(e.clientX, e.clientY);
    if (e.button === 2) grip.turn(1);
    else if (e.button === 0 && at) begin(e, at);
  });
  const follow = (e: PointerEvent) => {
    const at = point(e.clientX, e.clientY);
    if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) >= DRAG_PX) press.far = true;
    if (hand.held && at) grip.lead(at);
    hand.hover = hand.held || !at || !onCanvas(e) ? undefined : grip.under(at);
    canvas.style.cursor = hand.held ? "grabbing" : hand.hover ? "grab" : "default";
  };
  listen("pointermove", (e) => { if (live()) follow(e); });
  // Losgelassen nach dem Ziehen legt ab. Ein Klick nimmt in die Hand, der nächste legt ab.
  listen("pointerup", (e) => { if (e.button === 0 && press) { if (press.far || !press.fresh) grip.put(); press = undefined; } });
  for (const type of ["click", "contextmenu", "auxclick"] as const) listen(type, (e) => { if (onCanvas(e)) stop(e); });
  listen("wheel", (e) => { stop(e); if (!live()) return; wheel += e.deltaY; if (Math.abs(wheel) >= 60) { grip.turn(wheel > 0 ? 1 : -1); wheel = 0; } });

  const KEYS: Readonly<Record<string, () => void>> = {
    q: () => grip.turn(-1), e: () => grip.turn(1), ArrowUp: () => grip.steer(0, -1), ArrowDown: () => grip.steer(0, 1), ArrowLeft: () => grip.steer(-1, 0), ArrowRight: () => grip.steer(1, 0),
    Escape: () => { if (hand.held) { grip.drop(); press = undefined; } else close(); },
  };
  const cycle = (by: number) => {
    const { ids } = layout()!, buttons = [...panel.querySelectorAll<HTMLButtonElement>("button:not(:disabled)")], stops = [...ids, ...buttons], now = buttons.indexOf(document.activeElement as HTMLButtonElement);
    const i = now >= 0 ? ids.length + now : ids.indexOf(hand.focus ?? ""), next = stops[(i + by + (i < 0 && by < 0 ? 1 : 0) + stops.length) % stops.length]!;
    if (typeof next === "string") { (document.activeElement as HTMLElement | null)?.blur(); hand.focus = next; } else { hand.focus = undefined; next.focus(); }
  };
  /** Eingabe nimmt das gewählte Stück oder legt das gehaltene ab */
  const enter = () => {
    if (hush() || !live()) return;
    if (hand.held) hand.focus = grip.put();
    else if (hand.focus) grip.take(hand.focus);
  };
  const strike = (e: KeyboardEvent) => {
    if (isEnter(e)) enter();
    else if (!live()) return;
    else if (e.key !== "Tab") KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key]?.();
    else if (!hand.held) cycle(e.shiftKey ? -1 : 1);
  };
  listen("keydown", (e) => {
    if (foreign(e)) return;
    // Auf einem Knopf drückt die Eingabe ihn, der Raum erfährt davon nichts. Läuft ein Satz, beendet sie nur ihn, und wer sie gedrückt hält,
    // drückt den Knopf kein zweites Mal: Beides kostete sonst einen Versuch.
    if (isEnter(e) && !hand.held && panel.contains(document.activeElement)) return e.repeat || hush() ? stop(e) : e.stopImmediatePropagation();
    stop(e);
    strike(e);
  });
  return { hand, known: grip.known, release() { grip.release(); press = undefined; canvas.style.cursor = ""; }, dispose: () => off.abort() };
}
