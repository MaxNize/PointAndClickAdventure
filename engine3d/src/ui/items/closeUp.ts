// Ein Gegenstand groß über dem abgedunkelten Raum. Er kommt als Schicht in die Bildkette des Spiels, also mit denselben
// Farben und ohne zweite Leinwand. Geschlossen kostet die Schicht nur eine Abfrage, sie ist aber schon übersetzt.
import type { Node } from "three/webgpu";
import { color, Fn, If, mix, screenUV, smoothstep, texture, uniform, vec2, vec4 } from "three/tsl";
import type { Game } from "../../app/startGame.ts";
import type { Showcase } from "./showcase.ts";
import { coasted, turned, type Spin } from "./turntable.ts";

/** Kantenlänge des Bilds als Anteil der Fensterhöhe, seine Mitte im Fenster */
const SIZE = 0.74, MIDDLE = 0.42, MAX_PIXELS = 1200;
const OPEN_SEC = 0.09, START: Spin = { yaw: -0.45, pitch: 0.2, speed: 0 };
/** Ruhiges Drehen, bis jemand den Gegenstand anfasst */
const IDLE = 0.35;

export type CloseUp = {
  open(slot: number): void;
  close(): void;
  /** Bogenmaß, waagerecht und senkrecht */
  turn(yaw: number, pitch: number): void;
  grab(): void;
  /** Loslassen mit Schwung in Bogenmaß je Sekunde */
  release(speed: number): void;
  zoom(factor: number): void;
  readonly spin: Spin;
};

export function createCloseUp(game: Game, showcase: Showcase): CloseUp {
  const { ctx } = game, shown = uniform(0), scale = uniform(1), aspect = uniform(16 / 9), image = texture(showcase.large.texture);
  const read = (uv: Node<"vec2">) => (image.sample(uv) as unknown as { level(l: number): Node<"vec4"> }).level(0);
  ctx.pipeline.addOverlay(Fn(() => {
    const out = vec4(0).toVar();
    If(shown.greaterThan(0.002), () => {
      const p = screenUV.sub(vec2(0.5, MIDDLE)).mul(vec2(aspect, 1)).div(scale.mul(SIZE)).toVar(), far = p.length();
      // Warmer Schein hinter dem Gegenstand, nach außen dunkel
      const dim = mix(color(0x5a2c20), color(0x0c0608), smoothstep(0.05, 0.85, far)), cover = mix(0.8, 0.9, smoothstep(0.2, 0.9, far));
      const item = vec4(0).toVar();
      If(p.abs().x.max(p.abs().y).lessThan(0.5), () => { item.assign(read(p.add(0.5) as Node<"vec2">)); });
      const alpha = item.a.add(cover.mul(item.a.oneMinus()));
      out.assign(vec4(item.rgb.add(dim.mul(cover).mul(item.a.oneMinus())).div(alpha), alpha.mul(shown)));
    });
    return out;
  })() as unknown as Node<"vec4">, { graded: false });

  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  let slot: number | undefined, wanted = false, held = false, touched = false, spin = START, zoom = 1, near = 1;
  const draw = () => {
    const [, height] = game.output(), size = Math.min(MAX_PIXELS, Math.round((height * SIZE) / 16) * 16);
    showcase.drawLarge(slot!, size, spin.yaw, spin.pitch, near);
  };
  game.onFrame(({ dt }) => {
    if (slot === undefined) return;
    shown.value += ((wanted ? 1 : 0) - shown.value) * (1 - Math.exp(-dt / OPEN_SEC));
    if (!wanted && shown.value < 0.01) { shown.value = 0; slot = undefined; return; }
    if (!held) spin = coasted(touched || calm.matches ? spin : { ...spin, yaw: spin.yaw + IDLE * dt }, dt);
    near += (zoom - near) * (1 - Math.exp(-dt / 0.08));
    scale.value = calm.matches ? 1 : 0.8 + 0.2 * shown.value;
    aspect.value = ctx.camera.aspect;
    draw();
  });
  return {
    open(next) { slot = next; wanted = true; held = touched = false; spin = START; zoom = near = 1; },
    close() { wanted = held = false; },
    turn(yaw, pitch) { touched = true; spin = turned(spin, yaw, pitch); },
    grab() { held = touched = true; spin = { ...spin, speed: 0 }; },
    release(speed) { held = false; spin = { ...spin, speed: calm.matches ? 0 : Math.max(-12, Math.min(12, speed)) }; },
    zoom(factor) { zoom = Math.max(1, Math.min(2.4, zoom * factor)); },
    get spin() { return spin; },
  };
}
