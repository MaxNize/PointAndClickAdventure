// Kollisionskörper der Schwungketten (springs.ts): Kapseln zwischen zwei Gelenken, an denen Stoff und Haar abprallen, dazu der Boden.
// Die Abfrage läuft je Bild einige tausend Mal. Deshalb rechnet sie mit bloßen Zahlen und nur mit den Körpern, die ihre Kette treffen kann.
import { Vector3, type Object3D } from "three";

export type Capsule = { from: Object3D; to: Object3D; radius: number; /** Verschiebung in Metern im Bezug der Gelenke. */ offset?: Vector3; /** Nur für Ketten dieses Namens. */ only?: string };
/** So hoch über dem Boden bleibt der Stoff */
const HEM = 0.012;

export function collider(capsules: readonly Capsule[], /** Tiefer als er hängt kein Stoff */ ground?: Object3D) {
  const bars = capsules.map((c) => ({ ...c, a0: new Vector3(), b0: new Vector3(), a1: new Vector3(), b1: new Vector3(), a: new Vector3(), along: new Vector3(), long: 0 }));
  let floor = HEM;
  const place = (o: Object3D, offset: Vector3 | undefined, out: Vector3) => { if (offset) out.copy(offset).applyMatrix4(o.matrixWorld); else out.setFromMatrixPosition(o.matrixWorld); };
  return {
    /** Liest die Lage am Ende des Bildes. Weltlagen müssen aktuell sein. */
    measure() { for (const b of bars) { place(b.from, b.offset, b.a1); place(b.to, b.offset, b.b1); } },
    /** Ein neues Bild: Das Ende des vorigen ist sein Anfang */
    begin() { for (const b of bars) { b.a0.copy(b.a1); b.b0.copy(b.b1); } },
    /** Stellt alle Körper auf eine Stelle zwischen Anfang (0) und Ende (1) des Bildes */
    at(share: number) {
      floor = HEM + (ground?.matrixWorld.elements[13] ?? 0);
      for (const b of bars) { b.a.lerpVectors(b.a0, b.a1, share); b.along.lerpVectors(b.b0, b.b1, share).sub(b.a); b.long = b.along.lengthSq(); }
    },
    /** Schiebt einen Punkt dieser Kette aus allen Körpern hinaus und über den Boden */
    pusher(name: string, margin: number): (p: Vector3) => void {
      const near = bars.filter((b) => b.only === undefined || b.only === name).map((bar) => ({ bar, r: bar.radius + margin }));
      return (p) => {
        let { x, y, z } = p;
        for (const { bar: { a, along, long }, r } of near) {
          const t = Math.min(1, Math.max(0, ((x - a.x) * along.x + (y - a.y) * along.y + (z - a.z) * along.z) / long)), nx = a.x + along.x * t, ny = a.y + along.y * t, nz = a.z + along.z * t;
          const dx = x - nx, dy = y - ny, dz = z - nz, square = dx * dx + dy * dy + dz * dz;
          if (!(square < r * r && square > 1e-12)) continue; // auch bei einem Körper ohne Länge
          const k = r / Math.sqrt(square);
          x = dx * k + nx; y = dy * k + ny; z = dz * k + nz;
        }
        p.set(x, Math.max(y, floor), z);
      };
    },
  };
}
