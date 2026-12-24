// Was am Körper hängt und nachschwingt: eine Laterne, ein federnder Ausleger. Ein Punkt am Körper wird beschleunigt, die
// Masse dahinter will bleiben, wo sie ist. Schrittweite fest, deshalb unabhängig von der Bildrate.
import { Quaternion, Vector3 } from "three";

export type SwingSpec = {
  /** Eigenschwingungen je Sekunde und Dämpfung (1 = schwingt nicht nach) */ hz: number; damping: number;
  /** Schwerpunkt vom Gelenk aus, in Metern, im Bezug des Körpers */ arm: readonly [number, number, number];
  /** größter Ausschlag in Grad */ max: number;
  /** Hängt frei: Ruhelage ist senkrecht, auch wenn sich der Körper neigt */ hangs?: boolean | undefined;
};
/** `at`: Gelenk im Bezug des Körpers in Ruhe */
export type Swing = SwingSpec & { at: readonly [number, number, number] };

/** Stöße der Schritte sind kürzer als eine Rechenstufe, das begrenzt sie */
const HARDEST = 14;

export function createSwing(spec: Swing) {
  const angle = new Vector3(), speed = new Vector3(), was = new Vector3(), flow = new Vector3(), flowWas = new Vector3(), pull = new Vector3(), torque = new Vector3(), tilt = new Vector3(), back = new Quaternion();
  const arm = new Vector3(...spec.arm), inertia = arm.lengthSq(), w = 2 * Math.PI * spec.hz, limit = (spec.max * Math.PI) / 180;
  let fresh = true;
  return {
    /** Ausschlag als Drehvektor im Bezug des Körpers, Bogenmaß */
    angle,
    reset() { fresh = true; angle.set(0, 0, 0); speed.set(0, 0, 0); },
    /** `at`: Gelenk in der Welt, `body`: Drehung des Körpers, `lean`: seine Neigung im eigenen Bezug */
    step(h: number, at: Vector3, body: Quaternion, lean: Vector3) {
      if (fresh) { was.copy(at); flow.set(0, 0, 0); }
      flowWas.copy(flow);
      flow.copy(at).sub(was).divideScalar(h);
      was.copy(at);
      if (fresh) { fresh = false; flowWas.copy(flow); }
      pull.copy(flowWas).sub(flow).divideScalar(h).clampLength(0, HARDEST).applyQuaternion(back.copy(body).invert());
      torque.copy(arm).cross(pull).divideScalar(inertia);
      tilt.copy(angle);
      if (spec.hangs) tilt.add(lean);
      speed.addScaledVector(torque, h).addScaledVector(tilt, -w * w * h).multiplyScalar(Math.exp(-2 * spec.damping * w * h));
      angle.addScaledVector(speed, h).clampLength(0, limit);
    },
  };
}
