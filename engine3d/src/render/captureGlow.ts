// Malt leuchtende Punkte in eine Aufnahme (capture.ts), im selben Schritt, der jede Seite in den Würfel kopiert. Flammen zeichnet
// das Spiel in einem eigenen Durchgang, deshalb fehlen sie im Bild der Aufnahme. Als Netz im Raum kosteten sie ein weiteres
// Programm im Hauptpass. Was vor einer Flamme steht, verdeckt sie: Die Tiefe der Seite ist noch da.
import { Color, Matrix4, Vector3, Vector4, type Camera, type Node, type TextureNode } from "three/webgpu";
import { exp, float, getViewPosition, step, uniform, uniformArray, uv, vec3 } from "three/tsl";

type F = Node<"float">;
type P = Node<"vec3">;
/** Ein leuchtender Punkt: Mitte in Weltachsen, Halbmesser in Metern, Leuchtdichte */
export type Glow = { at: Vector3; radius: number; color: Color };

/** So viele Punkte fasst eine Aufnahme. */
export const MAX_GLOWS = 8;

export type GlowPaint = {
  /** Licht aller Punkte je Bildpunkt der Seite, deren Tiefe `depth` zeigt */
  node(depth: TextureNode): P;
  /** Stellt die Punkte für die Seite ein, die `eye` gerade gezeichnet hat. */
  aim(glows: readonly Glow[], eye: Camera): void;
};

/** `size`: Kantenlänge einer Seite */
export function createGlowPaint(size: number): GlowPaint {
  // xyz: Lage vor der Kamera, w: Halbmesser. Unbenutzte Plätze sind schwarz.
  const places = Array.from({ length: MAX_GLOWS }, () => new Vector4(0, 0, 1, 1)), colors = Array.from({ length: MAX_GLOWS }, () => new Color(0));
  const place = uniformArray(places, "vec4"), color = uniformArray(colors, "color"), unproject = uniform(new Matrix4()), at = new Vector3();
  const one = (i: number, ray: P, far: F): P => {
    const spot = place.element(i) as unknown as Node<"vec4">, middle = spot.xyz as unknown as P, radius = spot.w as unknown as F;
    const along = middle.dot(ray).toVar() as F, aside = middle.dot(middle).sub(along.mul(along)).max(0) as F;
    // Kleiner als ein Bildpunkt wird keiner: Er wird breiter und dafür dunkler, sonst flimmerte er von Aufnahme zu Aufnahme.
    const own = radius.mul(radius).toVar() as F, wide = own.add(along.div(size / 2).pow(2)).toVar() as F;
    const seen = exp(aside.div(wide).negate()).mul(own.div(wide)).mul(step(0, along)).mul(step(along.sub(radius), far)) as F;
    return (color.element(i) as unknown as P).mul(seen);
  };
  return {
    node(depth) {
      const surface = getViewPosition(uv(), depth.sample(uv()).r, unproject).toVar() as unknown as P;
      const far = surface.length().toVar() as F, ray = surface.div(far.max(float(1e-4))).toVar() as unknown as P;
      return places.reduce((sum, _, i) => sum.add(one(i, ray, far)) as P, vec3(0) as unknown as P);
    },
    aim(glows, eye) {
      unproject.value.copy(eye.projectionMatrixInverse);
      colors.forEach((c, i) => {
        const glow = glows[i];
        if (!glow) { c.setScalar(0); return; }
        c.copy(glow.color);
        at.copy(glow.at).applyMatrix4(eye.matrixWorldInverse);
        places[i]!.set(at.x, at.y, at.z, glow.radius);
      });
    },
  };
}
