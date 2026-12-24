// Der Uhrwerkvogel im großen Finale: Er kommt aus der Nacht durch das Tor, steigt über den Brunnen und kreist unter dem
// Kronleuchter. Bewegt wird `pivot:flug` (Nase +X), die Flügel schlägt der Clip aus world3d/foyer/vogel.json.
import { MathUtils, Matrix4, Vector3 } from "three";
import type { WorldContext } from "../../world/context.ts";
import { METERS_PER_UNIT } from "../../world/roomFrame.ts";
import type { Vec3 } from "../../world/schema.ts";

/** Raumlokale Meter. `gate`: gerader Anflug von `from` aus, `ring`: Kreis unter dem Kronleuchter, gegen den Uhrzeigersinn von oben */
export const FLIGHT = { speed: 3.4, gate: { x: 6, y: 2.25, from: -7 }, ring: { x: 6, z: 4.6, radius: 2.9, y: 4.15, wave: 0.3 } } as const;
/** Zwischen diesen Sekunden geht der Anflug in den Kreis über. */
const [JOIN, JOINED] = [2.3, 5.1];
/** Winkel auf dem Kreis zur Mitte des Übergangs. So gesucht, dass er dabei zwischen 2,3 und 3,4 m/s bleibt und nirgends ruckt. */
const JOIN_AT = 3.5;
/** So weit auf der Bahn ist er schon, wenn das Funkenpulver zündet (s). Sonst käme er erst nach dem Blick in die Kuppel. */
export const HEAD_START = 1.1;
/** Größte Schräglage in der Kurve (Grad) */
const BANK = 28;

/** Ort des Vogels nach `t` Sekunden Bahn, raumlokal */
export function birdAt(t: number): Vec3 {
  const { speed, gate, ring } = FLIGHT, a = JOIN_AT - ((t - (JOIN + JOINED) / 2) * speed) / ring.radius, k = MathUtils.smootherstep(t, JOIN, JOINED);
  const line: Vec3 = [gate.x, gate.y + 0.06 * Math.sin(t * 3.1), gate.from + speed * t];
  const circle: Vec3 = [ring.x + ring.radius * Math.cos(a), ring.y + ring.wave * Math.sin(t * 0.8), ring.z + ring.radius * Math.sin(a)];
  return line.map((v, i) => MathUtils.lerp(v, circle[i]!, k)) as Vec3;
}

export function createBird({ host, stage }: Pick<WorldContext, "host" | "stage">) {
  const { state } = host.runtime, x = new Vector3(), y = new Vector3(), z = new Vector3(), turn = new Matrix4();
  let since: number | undefined;
  return {
    update(dt: number) {
      const room = stage.active, node = room.id === "foyer" && state.flags.has("foyer.feuerwerk-gross") ? room.node("pivot:flug") : undefined;
      if (!node?.parent) { since = undefined; return; }
      since = (since ?? HEAD_START - dt) + dt;
      const at = (t: number) => { const [px, py, pz] = birdAt(t); return room.frame.toWorld([px / METERS_PER_UNIT, pz / METERS_PER_UNIT], py); };
      const here = at(since), step = 0.05, next = at(since + step), last = at(since - step);
      // Schräglage aus der Fliehkraft: Beschleunigung quer zur Bahn gegen die Schwere
      const pull = next.clone().add(last).addScaledVector(here, -2).divideScalar(step * step).setY(0).addScaledVector(y.set(0, 1, 0), 9.81);
      x.subVectors(next, last).normalize();
      z.crossVectors(x, pull).normalize();
      y.crossVectors(z, x);
      const roll = y.angleTo(new Vector3(0, 1, 0).addScaledVector(x, -x.y).normalize()), most = BANK * MathUtils.DEG2RAD;
      if (roll > most) { y.lerp(new Vector3(0, 1, 0), 1 - most / roll).normalize(); z.crossVectors(x, y).normalize(); y.crossVectors(z, x); }
      node.parent.updateWorldMatrix(true, false);
      node.position.copy(node.parent.worldToLocal(here));
      node.quaternion.setFromRotationMatrix(node.parent.matrixWorld.clone().invert().setPosition(0, 0, 0).multiply(turn.makeBasis(x, y, z)));
    },
  };
}
