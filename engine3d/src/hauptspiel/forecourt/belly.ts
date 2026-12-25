// Schein vom Boden unter dem Bauch des Gefährts. Seit die Sonne nicht mehr durch den Rumpf scheint, waren die Planken bei 30 s fast
// schwarz. Dieses Licht kommt genau von unten und reicht nur bis zur Bordkante, alles andere am Gefährt bleibt, wie es ist.
import { Color, HemisphereLight, Vector3 } from "three/webgpu";
import { normalWorld, positionWorld, smoothstep, uniform } from "three/tsl";
import type { Walker } from "../../world/walk/walker.ts";
import { as, type F, type V3 } from "./air.ts";

/** Grundlicht vom Boden, überall am Gefährt (index.ts, `lamps`) */
export const GROUND = 0x5a3426;
/** So oft kommt es unter dem Bauch noch dazu, zusammen also das Fünffache */
const MORE = 4;
/** Halbe Länge, halbe Breite und Höhe (m) des Raums unter dem Rumpf: bis `full` ganz, ab `none` nichts */
export const UNDER = { long: { full: 1.45, none: 1.62 }, wide: { full: 0.95, none: 1.12 }, high: { full: 1.38, none: 1.5 } } as const;
/** Kniet sich das Gefährt hin, verdeckt es seinen eigenen Boden, und der Schein geht aus. `knee`: 0 steht, 1 kniet */
export const shineAt = (knee: number): number => { const k = Math.min(1, Math.max(0, knee / 0.6)); return MORE * (1 - k * k * (3 - 2 * k)); };

export function createBelly() {
  const light = new HemisphereLight(0x000000, 0x000000, 1), color = uniform(new Color(GROUND)), shine = uniform(0), middle = uniform(new Vector3());
  // Der „Himmel“ dieses Lichts liegt unten: Eine Fläche bekommt so viel, wie sie nach unten zeigt, eine senkrechte nichts.
  light.position.set(0, -1, 0);
  const off = as<V3>(positionWorld.sub(middle).abs()).toVar(), down = as<F>(normalWorld.y.negate());
  const within = ({ full, none }: { full: number; none: number }, far: F) => smoothstep(full, none, far).oneMinus();
  const inside = within(UNDER.long, off.x).mul(within(UNDER.wide, off.z)).mul(within(UNDER.high, off.y));
  (light as unknown as { colorNode: V3 }).colorNode = as<V3>(color.mul(shine).mul(inside).mul(smoothstep(0, 0.6, down)));
  return {
    light, shine,
    /** `share`: Anteil des Abends wie bei den anderen Lampen */
    follow({ body, kneeling }: Pick<Walker, "kneeling"> & { body: { x: number; z: number; ground: number } }, share: number) {
      middle.value.set(body.x, body.ground, body.z);
      shine.value = share * shineAt(kneeling);
    },
  };
}
