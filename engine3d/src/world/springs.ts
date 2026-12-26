// Schwungketten für Mantel, Rock und Schal: Punkte mit Trägheit, die zur Ruheform zurückwollen, an festen Längen hängen und
// an den Beinen abprallen. Gerechnet wird in festen Schritten von 1/120 s, das Ergebnis hängt nicht an der Bildrate.
import { Quaternion, Vector3, type Object3D } from "three";
import { setWorldQuaternion } from "./ik.ts";

export type ChainOptions = {
  /** Rückkehr zur Form (1/s²) oben und an der Spitze. */ stiff: readonly [number, number];
  /** Bremse gegen den Körper (1/s) und gegen die Luft (1/s). */ damping: number; air: number;
  /** Anteil der Schwerkraft, 1 = fällt wie Stoff. */ weight: number;
  /** Abstand, den die Kette zu den Kollisionskörpern hält, in Metern. */ margin: number;
  /** Größter Winkel in Grad, um den ein Glied gegen das davor abbiegt, die Ruheform nicht mitgezählt. Langes Haar fällt damit im Bogen, statt wie eine Gliederkette umzuklappen. */ bend?: number;
  /** Nachbarn, die zusammenhängen, als Nummern der Ketten. Über einen Schlitz hinweg steht nichts. */ rings?: readonly (readonly number[])[];
  /** Geknöpfte Stellen: [Kette, Kette, Zahl der Glieder von oben], die nicht auseinandergehen. */ seams?: readonly (readonly [number, number, number])[];
};
export type Capsule = { from: Object3D; to: Object3D; radius: number; /** Verschiebung in Metern im Bezug der Gelenke. */ offset?: Vector3; /** Nur für Ketten dieses Namens. */ only?: string };
type Chain = { name: string; bones: Object3D[]; tip: Vector3; options: ChainOptions; index: number };

const STEP = 1 / 120, GRAVITY = 9.81, MAX_STEPS = 24, /** Schritte, in denen der Stoff nach einem Sprung seine Lage findet */ SETTLE = 40;
type Point = { x: Vector3; v: Vector3; /** Abweichung von der Ruheform nach den letzten beiden Schritten. */ off: Vector3; last: Vector3; length: number };

/** Vorgegebene Ruheform einer Kette in der Welt, etwa im Sitzen: Punkte ab dem Anfang, dazu je Glied Drehung und Länge gegenüber dem Netz. */
export type ChainShape = { points: Vector3[]; turns: Quaternion[]; scales: number[] };

export type Springs = {
  /** Nach der Haltung des Körpers aufrufen, Weltlagen müssen aktuell sein. */
  update(dt: number): void;
  /** Stoff hängt bei aufrechter Figur sofort ruhig, z. B. nach einem Sprung in einen anderen Raum. */
  reset(): void;
  /** Wind in Metern je Sekunde. Im Betrachter ersetzt er die Fahrt beim Gehen auf der Stelle. */
  readonly wind: Vector3;
  /** Der Stoff liegt auf (restCloth.ts): Ruheform je Kette in der Reihenfolge der Liste, für das nächste `update`. Ohne Angabe hängt er wie immer. */
  support(shapes?: readonly (ChainShape | undefined)[]): void;
};

export function createSprings(list: readonly Chain[], capsules: readonly Capsule[] = [], /** Steht am Boden, auch auf einer Stufe: Tiefer hängt kein Stoff */ ground?: Object3D): Springs {
  const chains: Chain[] = [...list], wind = new Vector3();
  const states = chains.map((c) => ({
    points: [...c.bones.slice(1).map((b) => b.position.length()), c.tip.length()].map((length): Point => ({ x: new Vector3(), v: new Vector3(), off: new Vector3(), last: new Vector3(), length })),
    /** Ruheform in Weltmaßen am Anfang und Ende des Bildes: Gelenk 0 und alle folgenden Punkte. */
    from: Array.from({ length: c.bones.length + 1 }, () => new Vector3()), to: Array.from({ length: c.bones.length + 1 }, () => new Vector3()), up: new Vector3(0, 1, 0),
  }));
  // Nachbarn gleicher Höhe
  const links: { a: Point; b: Point; length: number; tight: boolean; /** Ketten und Glied, für die Form im Sitzen */ of: [number, number, number]; home: number }[] = [];
  const place = (chain: Chain, k: number) => [...chain.bones.map((b) => b.position), chain.tip].slice(0, k + 2).reduce((s, v) => s.add(v), new Vector3());
  const link = (options: ChainOptions, one: number, two: number, count: number, tight: boolean) => {
    const [i, j] = [one, two].map((n) => chains.findIndex((c) => c.options === options && c.index === n));
    if (i < 0 || j < 0) throw new Error(`Kette ${i < 0 ? one : two} gibt es nicht`);
    states[i].points.slice(0, count).forEach((a, k) => { const b = states[j].points[k]; if (!b) return; const home = place(chains[i], k).distanceTo(place(chains[j], k)); links.push({ a, b, tight, length: home, home, of: [i, j, k + 1] }); });
  };
  for (const options of new Set(chains.map((c) => c.options))) {
    for (const ring of options.rings ?? []) ring.slice(1).forEach((n, k) => link(options, ring[k], n, Infinity, false));
    for (const [one, two, count] of options.seams ?? []) link(options, one, two, count, true);
  }
  const bars = capsules.map((c) => ({ ...c, a0: new Vector3(), b0: new Vector3(), a1: new Vector3(), b1: new Vector3(), a: new Vector3(), b: new Vector3() }));
  let fresh = true, left = 0, shapes: readonly (ChainShape | undefined)[] | undefined;
  /** Nach dem Sitzen haben die Glieder wieder ihre Länge und Lage */
  const home = chains.map((c) => c.bones.map((b) => b.position.clone())), restore = (i: number) => chains[i].bones.forEach((b, k) => { b.position.copy(home[i][k]); b.scale.setScalar(1); });

  const base = new Quaternion(), v1 = new Vector3(), v2 = new Vector3(), rest = new Vector3(), root = new Vector3(), moved = new Vector3();
  /** Ruheform: starr am Elternknochen der Kette. */
  const measure = () => {
    chains.forEach((c, i) => {
      const s = states[i], parent = c.bones[0].parent!, shape = shapes?.[i];
      if (shape) { s.to.forEach((p, k) => p.copy(shape.points[k])); s.points.forEach((p, k) => { p.length = s.to[k].distanceTo(s.to[k + 1]); }); s.up.set(0, 1, 0); return; }
      parent.getWorldQuaternion(base);
      c.bones[0].getWorldPosition(s.to[0]);
      s.up.set(0, 1, 0).applyQuaternion(base);
      c.bones.forEach((b, k) => { s.to[k + 1].copy(k + 1 < c.bones.length ? c.bones[k + 1].position : c.tip).applyQuaternion(base).add(s.to[k]); void b; });
    });
    if (shapes) for (const l of links) { const [i, j, k] = l.of; l.length = shapes[i] && shapes[j] ? states[i].to[k].distanceTo(states[j].to[k]) : l.home; }
    for (const b of bars) { if (b.offset) { b.from.localToWorld(b.a1.copy(b.offset)); b.to.localToWorld(b.b1.copy(b.offset)); } else { b.from.getWorldPosition(b.a1); b.to.getWorldPosition(b.b1); } }
  };
  const begin = () => { states.forEach((s) => s.from.forEach((p, k) => p.copy(s.to[k]))); for (const b of bars) { b.a0.copy(b.a1); b.b0.copy(b.b1); } };

  const along = new Vector3(), near = new Vector3(), middle = new Vector3();
  const push = (p: Vector3, margin: number, name: string): void => {
    for (const { a, b, radius, only } of bars) {
      if (only !== undefined && only !== name) continue;
      along.copy(b).sub(a);
      const t = Math.min(1, Math.max(0, near.copy(p).sub(a).dot(along) / along.lengthSq()));
      near.copy(a).addScaledVector(along, t);
      const d = p.distanceTo(near), r = radius + margin;
      if (d < r && d > 1e-6) p.sub(near).multiplyScalar(r / d).add(near);
    }
    p.y = Math.max(p.y, 0.012 + (ground?.matrixWorld.elements[13] ?? 0));
  };
  const before = states.map((s) => s.points.map(() => new Vector3()));

  const straight = new Vector3(), way = new Vector3(), last = new Vector3(), carry = new Quaternion();
  /** Biegt ein Glied zurück, wenn es weiter als erlaubt vom vorigen absteht. `anchor`: sein Anfang */
  const limit = ({ from, to, points }: (typeof states)[number], k: number, share: number, anchor: Vector3, most: number): void => {
    const line = (n: number, out: Vector3) => out.lerpVectors(from[n + 1], to[n + 1], share).sub(rest.lerpVectors(from[n], to[n], share)).normalize();
    line(k, straight);
    // Wohin es zeigte, wenn es dem vorigen Glied ohne eigenen Knick folgte
    if (k > 0) straight.applyQuaternion(carry.setFromUnitVectors(line(k - 1, way), last));
    const p = points[k].x, angle = way.copy(p).sub(anchor).normalize().angleTo(straight);
    if (angle > most) p.copy(anchor).addScaledVector(way.lerp(straight, Math.sin(angle - most) / (Math.sin(angle - most) + Math.sin(most))).normalize(), points[k].length);
    last.copy(p).sub(anchor).normalize();
  };

  const step = (share: number, dt: number) => {
    for (const b of bars) { b.a.lerpVectors(b.a0, b.a1, share); b.b.lerpVectors(b.b0, b.b1, share); }
    chains.forEach((c, i) => {
      const { points, from, to, up } = states[i], o = c.options, n = points.length;
      points.forEach((p, k) => {
        rest.lerpVectors(from[k + 1], to[k + 1], share);
        moved.copy(to[k + 1]).sub(from[k + 1]).divideScalar(dt);
        const stiff = o.stiff[0] + (o.stiff[1] - o.stiff[0]) * (n > 1 ? k / (n - 1) : 1);
        before[i][k].copy(p.x);
        // Rückkehr und Bremsen implizit gerechnet: bleibt auch bei großen Werten stabil
        p.v.addScaledVector(v1.copy(rest).sub(p.x), stiff * STEP).addScaledVector(moved, o.damping * STEP).addScaledVector(wind, o.air * STEP);
        // Schwerkraft minus dem, was die Ruheform schon trägt: aufrecht hebt es sich auf, beim Bücken fällt der Stoff
        p.v.y -= GRAVITY * o.weight * STEP;
        p.v.addScaledVector(up, GRAVITY * o.weight * STEP);
        p.v.multiplyScalar(1 / (1 + (o.damping + o.air) * STEP + stiff * STEP * STEP));
        p.x.addScaledVector(p.v, STEP);
      });
    });
    for (let round = 0; round < 4; round++) {
      for (const { a, b, length, tight } of links) {
        const d = a.x.distanceTo(b.x), wanted = Math.min(length * (tight ? 1 : 1.18), Math.max(length * 0.55, d));
        if (d < 1e-6 || wanted === d) continue;
        v1.copy(b.x).sub(a.x).multiplyScalar(((d - wanted) / d) * 0.4);
        a.x.add(v1); b.x.sub(v1);
      }
      chains.forEach((c, i) => {
        const { points, from, to } = states[i];
        let anchor = root.lerpVectors(from[0], to[0], share);
        points.forEach((p, k) => {
          push(p.x, c.options.margin, c.name);
          // Auch die Mitte des Glieds darf nicht im Bein stecken
          middle.copy(anchor).add(p.x).multiplyScalar(0.5);
          moved.copy(middle);
          push(moved, c.options.margin, c.name);
          p.x.addScaledVector(moved.sub(middle), 1.2);
          const d = p.x.distanceTo(anchor);
          if (d > 1e-6) p.x.sub(anchor).multiplyScalar(p.length / d).add(anchor);
          if (c.options.bend) limit(states[i], k, share, anchor, (c.options.bend * Math.PI) / 180);
          anchor = p.x;
        });
      });
    }
    chains.forEach((_, i) => states[i].points.forEach((p, k) => {
      p.v.copy(p.x).sub(before[i][k]).divideScalar(STEP).clampLength(0, 9);
      p.last.copy(p.off);
      p.off.copy(p.x).sub(rest.lerpVectors(states[i].from[k + 1], states[i].to[k + 1], share));
    }));
  };

  const settle = () => {
    measure(); begin(); left = 0; fresh = false;
    states.forEach((s) => s.points.forEach((p, k) => { p.x.copy(s.to[k + 1]); p.v.set(0, 0, 0); p.off.set(0, 0, 0); p.last.set(0, 0, 0); }));
    // Steckt die Ruheform in einem Arm oder in der Schulter, drückte der erste Schritt sie mit Wucht hinaus und das Haar flöge hoch.
    // Deshalb findet der Stoff seine Lage neben den Kapseln hier, ohne Schwung zu behalten. Steht die Figur dabei stark gebeugt, fällt er danach noch.
    for (let i = 0; i < SETTLE; i++) { step(1, STEP); for (const { points } of states) for (const p of points) p.v.set(0, 0, 0); }
    for (const { points } of states) for (const p of points) p.last.copy(p.off);
  };
  const turn = new Quaternion(), world = new Quaternion();
  return {
    wind,
    reset() { fresh = true; },
    support(next) {
      if (!next && !shapes) return;
      if (!next) { chains.forEach((_, i) => { restore(i); states[i].points.forEach((p, k, all) => { p.length = (k + 1 < all.length ? chains[i].bones[k + 1].position : chains[i].tip).length(); }); }); for (const l of links) l.length = l.home; fresh = true; }
      else if (!shapes) fresh = true;
      shapes = next;
    },
    update(dt) {
      if (fresh) settle();
      else {
        begin(); measure();
        // Sprung statt Bewegung: nicht nachschleifen
        if (states.length && states[0].to[0].distanceTo(states[0].from[0]) > 0.6) settle();
      }
      if (dt > 0) {
        let at = -left;
        const count = Math.floor((left + dt) / STEP + 1e-9);
        for (let i = 0; i < count; i++) {
          at += STEP;
          const share = Math.min(1, Math.max(0, at / dt));
          if (count - i <= MAX_STEPS) step(share, dt); // nach einem Aussetzer nur das Ende rechnen
        }
        left = Math.max(0, left + dt - count * STEP);
      }
      const blend = left / STEP;
      chains.forEach((c, i) => {
        const s = states[i], parent = c.bones[0].parent!, shape = shapes?.[i];
        parent.getWorldQuaternion(base);
        let start = s.to[0];
        c.bones.forEach((bone, k) => {
          const end = v2.lerpVectors(s.points[k].last, s.points[k].off, blend).add(s.to[k + 1]).clone(), straight = v1.copy(s.to[k + 1]).sub(s.to[k]).normalize().clone();
          turn.setFromUnitVectors(straight, end.clone().sub(start).normalize());
          if (shape) { bone.position.copy(bone.parent!.worldToLocal(start.clone())); bone.scale.setScalar(shape.scales[k] / (k > 0 ? shape.scales[k - 1] : 1)); }
          setWorldQuaternion(bone, world.copy(turn).multiply(shape ? shape.turns[k] : base));
          start = end;
        });
      });
    },
  };
}
