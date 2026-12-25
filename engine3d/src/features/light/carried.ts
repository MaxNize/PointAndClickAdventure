// Lampen, die jemand trägt (`carried` in lights.json, FA-E-34): Sie stehen in jedem Bild am Ort ihrer Übergabe, samt Schatten. Hält ihn
// niemand mehr, bleiben sie am letzten Ort, bis sie aus sind, und warten dann auf `position`. Es ändern sich nur Werte, kein Programm.
import { Vector3 } from "three/webgpu";
import type { HeldPlace } from "../../world/held.ts";
import { carriedOf, type Carried } from "./shared.ts";
import type { LightSpec, RoomLight } from "./values.ts";

/** Greift wieder jemand danach, während die Lampe noch leuchtet, holt sie den Weg so schnell auf (1/s), statt zu springen. */
const CATCH = 6;

/** Ort der Lampe in der Welt: im Gegenstand oder von dort aus vor dem, der ihn hält */
export const lampPlace = ({ ahead: far = 0, up = 0 }: Carried, { at, ahead }: HeldPlace, out: Vector3): Vector3 => out.copy(at).addScaledVector(ahead, far).setY(at.y + up);

type Deps = {
  /** Ort der Lampe bei dem, der den Gegenstand hält, raumlokal. `undefined`: Niemand hält ihn. */ held(by: Carried, out: Vector3): Vector3 | undefined;
  /** Stärke, 1 = wie in lights.json */ level(spec: LightSpec): number;
  shown(): boolean;
  move(spec: LightSpec, position: Vector3, target: Vector3): void;
};

export function createCarried({ lights }: Pick<RoomLight, "lights">, { held, level, shown, move }: Deps) {
  const lamps = lights.flatMap((spec) => { const by = carriedOf(spec), home = new Vector3(...spec.position); return by === undefined ? [] : [{ spec, by, home, at: home.clone(), lag: new Vector3(), had: false, lit: false }]; });
  const now = new Vector3(), target = new Vector3();
  type Lamp = (typeof lamps)[number];
  /** Wo sie in diesem Bild steht */
  const place = (lamp: Lamp, dt: number): Vector3 => {
    const { spec, by, home, at, lag } = lamp, on = shown() && level(spec) > 0, here = shown() ? held(by, now) : undefined, lit = lamp.lit;
    lamp.lit = on;
    if (!here) { lamp.had = false; return now.copy(on ? at : home); }
    // Nur wer sie schon leuchten sah, soll sie gleiten sehen. Geht sie erst jetzt an, steht sie sofort in der Hand.
    if (!lamp.had) lag.copy(at).sub(here).multiplyScalar(Number(on && lit));
    lamp.had = true;
    return here.add(lag.multiplyScalar(Math.exp(-CATCH * dt)));
  };
  return {
    /** Jedes Bild, nach den Pegeln */
    update(dt: number) {
      for (const lamp of lamps) {
        const next = place(lamp, dt), { spec, at } = lamp;
        if (next.distanceToSquared(at) < 1e-12) continue;
        at.copy(next);
        // Das Ziel eines Kegels bleibt stehen. Eine Punktlampe hat keins, ihr Platz ist ein Kegel nach unten (slots.ts).
        move(spec, at, spec.target ? target.set(...spec.target) : target.copy(at).setY(at.y - 1));
      }
    },
  };
}
