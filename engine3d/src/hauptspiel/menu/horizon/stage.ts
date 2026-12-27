// Führt das Licht über die Linie. Rechnet nur, solange es sich bewegt. Es schreibt `transform` und `opacity`, dazu kommen die Bahnen im
// Dunst (rays.ts).
import { WORDMARK } from "../../brand/wordmark.ts";
import { ease, shadowMatrix, shares, type Frame, type Light, type Side } from "./light.ts";
import { createRays } from "./rays.ts";

const SETTLED = 0.0006;
export type Stage = { aim(to: Partial<Light>, sec?: number): void; dispose(): void };

export function createStage(root: HTMLElement, calm: boolean): Stage {
  const one = (name: string) => root.querySelector<HTMLElement>(name)!, shadow = one(".hz__shadow"), name = one(".hz__name"), ground = one(".hz__ground");
  const letters = [...root.querySelectorAll<HTMLElement>(".lit__letter")].map((e) => ({ at: Number(e.dataset.at), faces: [...e.querySelectorAll<SVGElement>("[data-side]")].map((f) => [f.dataset.side as Side, f] as const) }));
  const all = (what: string) => [...root.querySelectorAll<HTMLElement>(what)], still = all("[data-stays]"), rays = createRays(root.querySelector("canvas")!), sky = one(".hz__sky");
  const glows = all("[data-follows]"), lamps = all("[data-power]");
  const now: Light = { x: 0, power: 0 }, goal: Light = { x: 0, power: 0 };
  let sec = 1, frame = 0, last = 0, size: Frame = { width: 1, cap: 1, ground: 1 };
  const measure = () => { const width = name.clientWidth; size = { width, cap: (width * WORDMARK.base) / WORDMARK.width, ground: ground.clientHeight }; rays.size(sky.clientWidth, sky.clientHeight, width); };

  const draw = () => {
    shadow.style.transform = shadowMatrix(now, size);
    for (const { at, faces } of letters) { const share = shares(now, at); for (const [side, face] of faces) face.style.opacity = share[side].toFixed(3); }
    const shift = now.x * size.width;
    for (const e of glows) e.style.transform = `translate3d(${shift.toFixed(1)}px,0,0)`;
    for (const e of still) e.style.transform = `translate3d(${(-shift).toFixed(1)}px,0,0)`;
    rays.draw(now);
    for (const e of lamps) e.style.opacity = now.power.toFixed(3);
  };
  const step = (time: number) => {
    const dt = Math.min(0.05, (time - (last || time)) / 1000);
    last = time;
    now.x = ease(now.x, goal.x, dt, sec); now.power = ease(now.power, goal.power, dt, sec * 1.6);
    const resting = Math.abs(now.x - goal.x) < SETTLED && Math.abs(now.power - goal.power) < SETTLED;
    if (resting) Object.assign(now, goal);
    draw();
    frame = resting ? 0 : requestAnimationFrame(step);
    if (resting) last = 0;
  };
  const watch = new ResizeObserver(() => { measure(); draw(); });
  watch.observe(root);
  measure(); draw();
  return {
    aim(to, seconds = 1) {
      Object.assign(goal, to); sec = seconds;
      if (calm) { Object.assign(now, goal); draw(); } else if (!frame) frame = requestAnimationFrame(step);
    },
    dispose() { cancelAnimationFrame(frame); watch.disconnect(); },
  };
}
