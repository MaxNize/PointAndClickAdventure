// Zeit und Eingaben der Eröffnung: läuft sie, springt sie, steht sie in einzelnen Bildern („Bewegung verringern“)? Dazu der
// Blick, der ein wenig der Maus folgt. Keine Wartezeiten des Browsers, alles hängt an `update`.
import { MathUtils, Vector3 } from "three/webgpu";
import { isMuteKey } from "../../features/sound/store.ts";
import { createTwice } from "../../input/twice.ts";
import { playArea } from "../../app/playArea.ts";
import type { Cut } from "./ride.ts";

const FADE_SEC = 0.35, STILL_FADE = 0.8, EASE = 2.2;
const MODIFIERS = new Set(["Shift", "Control", "Alt", "AltGraph", "Meta", "CapsLock", "NumLock"]);
const UP = new Vector3(0, 1, 0);

type Deps = { calm: boolean; now(): number; /** Stellt alles auf eine Zeit */ jump(t: number): void; done(): void };

export function createSteer(cut: Cut, { calm, now, jump, done }: Deps) {
  const { marks, stills } = cut, stop = new AbortController(), listen = { signal: stop.signal, capture: true };
  /** Laufende Blende: erst dunkel, dann bei `to` wieder hell */
  let fade: { x: number; sec: number; to: number } | undefined, dark = calm ? 1 : 0, still = 0, held = 0, ended = false;
  const twice = createTwice();
  const pointer = { x: 0, y: 0 }, eased = { x: 0, y: 0 }, side = new Vector3(), way = new Vector3();
  const end = () => { if (!ended) { ended = true; done(); } };
  const leave = (to: number, sec = FADE_SEC) => { fade ??= { x: 0, sec, to }; };

  const press = () => {
    if (calm) { leave(marks.end); return; }
    if (now() < marks.ride) leave(marks.ride);
    else if (twice.press()) leave(marks.end);
  };
  addEventListener("pointerdown", press, listen);
  addEventListener("pointermove", ({ clientX: x, clientY: y }) => { const at = playArea.toLocal({ x, y }), { width, height } = playArea.now; pointer.x = (at.x / width) * 2 - 1; pointer.y = (at.y / height) * 2 - 1; }, listen);
  addEventListener("keydown", (e) => {
    // M schaltet den Ton, das überspringt nichts.
    if (e.repeat || MODIFIERS.has(e.key) || isMuteKey(e)) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (e.key === "Escape") end(); else press();
  }, listen);

  const runFade = (dt: number) => {
    if (!fade) return;
    const before = fade.x;
    fade.x += dt / fade.sec;
    if (before < 1 && fade.x >= 1) { if (fade.to >= marks.end) { end(); return; } jump(fade.to); twice.reset(); }
    dark = fade.x < 1 ? fade.x : Math.max(0, 2 - fade.x);
    if (fade.x >= 2) fade = undefined;
  };
  const showStill = (dt: number) => {
    if (dark > 0 && !fade && held === 0) fade = { x: 1, sec: STILL_FADE, to: 0 };
    held += dt;
    if (still >= stills.length || held < stills[still]![1] || fade) return;
    held = 1e-6; still++;
    if (still < stills.length) leave(stills[still]![0], STILL_FADE); else leave(marks.end, STILL_FADE);
  };

  return {
    start: calm ? stills[0]![0] : 0,
    get hint() { return fade ? 0 : twice.share; },
    get dark() { return dark; },
    /** Gibt zurück, um wie viel die Fahrt weitergeht (s) */
    update(dt: number): number {
      if (ended) return 0;
      twice.update(dt);
      if (calm) showStill(dt);
      runFade(dt);
      const k = 1 - Math.exp(-EASE * dt);
      eased.x += (pointer.x - eased.x) * k; eased.y += (pointer.y - eased.y) * k;
      if (calm) return 0;
      if (now() + dt >= marks.end) end();
      return dt;
    },
    /** Dreht den Blick um höchstens `degrees` zur Maus hin */
    turn(position: Vector3, target: Vector3, degrees: number) {
      if (calm || degrees <= 0) return;
      way.subVectors(target, position);
      side.crossVectors(way, UP).normalize();
      way.applyAxisAngle(UP, -eased.x * degrees * MathUtils.DEG2RAD).applyAxisAngle(side, -eased.y * degrees * 0.6 * MathUtils.DEG2RAD);
      target.copy(position).add(way);
    },
    dispose() { stop.abort(); },
  };
}
