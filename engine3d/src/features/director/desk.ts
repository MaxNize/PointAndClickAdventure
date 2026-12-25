// Kamerapult: Wer die Kamera führen will (Dialog, Auffaltung, Theaterstück, Finale), nimmt sich hier einen Platz und fährt
// oder schneidet von dort. Ohne Platz gilt die Folgekamera. Reine Rechnung ohne Szene, Anleitung: docs/kamera.md.
import type { Vector3 } from "three";
import { CatmullRomCurve3, MathUtils } from "three";
import type { CameraGoal } from "../../world/viewCamera.ts";

/** Was das Bild außer der Kamera zeigt. `focus`: Punkt in der Welt, der scharf ist. `blur`: Stärke der Unschärfe, 0 aus. */
export type Look = { focus?: Vector3 | undefined; blur: number; exposure: number; letterbox: number };
export type Shot = CameraGoal & Partial<Look>;
export type Frame = CameraGoal & Look;
/** Fest oder je Bild neu gerechnet, dann folgt die Kamera dem, was sich bewegt. */
export type ShotSource = Shot | (() => Shot);

export type Move = {
  to: ShotSource;
  sec: number;
  /** Zwischenpunkte der Kamera in der Welt */
  via?: readonly Vector3[];
  ease?: (x: number) => number;
};

export type Claim = {
  /** Die Kamera hört gerade auf diesen Platz, nicht auf einen mit höherem Rang. */
  readonly active: boolean;
  /** Die letzte Fahrt ist am Ziel. */
  readonly arrived: boolean;
  /** Fahrt vom jetzigen Bild aus */
  move(move: Move): void;
  /** Harter Schnitt */
  cut(to: ShotSource): void;
  /** Gibt die Kamera zurück: nach `sec` Sekunden Fahrt, mit 0 als Schnitt. Danach ist der Platz verbraucht. `from`: Bild, das unter der Fahrt noch ausläuft, sonst steht das letzte. */
  release(sec?: number, from?: () => Shot): void;
  /** Bild, das ohne diesen Platz zu sehen wäre, in `ahead` Sekunden. Eine Rückfahrt darunter läuft weiter. */
  under(ahead?: number): Frame;
};

export type Desk = {
  /** Platz mit Rang. Der höchste gewinnt, bei Gleichstand der jüngste. Dialog 10, Szenen 20, Auffaltung 30, Vergleich 40. */
  claim(name: string, rank: number, how?: {
    /** Solange dieser Platz führt, schwankt die Kamera nicht, etwa weil etwas Gezeichnetes genau auf das Bild passen muss. */ still?: boolean;
  }): Claim;
  /** Name des Platzes, der gerade führt */
  readonly owner: string | undefined;
  /** Der Platz, der gerade führt, will eine ruhige Kamera. */
  readonly still: boolean;
  /** Alles vergessen, z. B. weil eine Türfahrt die Kamera übernimmt. Alte Plätze sind verbraucht. */
  reset(): void;
  update(dt: number): Frame;
};

/**
 * Das Pult für jemanden, der es irgendwann verlässt (Eröffnung). `close` gibt alle Plätze frei, die über `desk` genommen wurden, und
 * lässt keine neuen zu. `check` wirft, was eine ihrer Bildfunktionen geworfen hat.
 */
export type OwnSeats = { readonly desk: Desk; check(): void; close(): void };

/**
 * Plätze anderer bleiben, und eine Rückfahrt, die schon läuft (`release(sec)`), läuft weiter: Ihr Platz ist da bereits verbraucht.
 * Bildfunktionen ruft das Pult mitten im Bild auf. Wirft eine, gilt für dieses Bild ihr letztes gutes, am Anfang `home`.
 */
export function ownSeats(desk: Desk, home: () => Shot): OwnSeats {
  const mine: Claim[] = [];
  let closed = false, fault: { error: unknown } | undefined;
  const safe = (to: ShotSource): ShotSource => {
    if (typeof to !== "function") return to;
    let last: Shot | undefined;
    return () => { try { last = to(); } catch (error) { fault ??= { error }; } return last ?? home(); };
  };
  const claim: Desk["claim"] = (...how) => {
    const seat = desk.claim(...how);
    if (closed) seat.release(0); else mine.push(seat);
    return Object.create(seat, { cut: { value: (to: ShotSource) => seat.cut(safe(to)) }, move: { value: (way: Move) => seat.move({ ...way, to: safe(way.to) }) } }) as Claim;
  };
  return {
    desk: Object.create(desk, { claim: { value: claim } }) as Desk,
    check() { if (fault) throw fault.error; },
    close() { closed = true; for (const seat of mine.splice(0)) seat.release(0); },
  };
}

export const smooth = (x: number) => { const t = MathUtils.clamp(x, 0, 1); return t * t * (3 - 2 * t); };
/** Kommt sofort in Schwung und läuft lange aus, für das Nachgleiten nach einem Schnitt */
export const glide = (x: number) => 1 - (1 - MathUtils.clamp(x, 0, 1)) ** 3;

const read = (s: ShotSource): Frame => ({ blur: 0, exposure: 1, letterbox: 0, ...(typeof s === "function" ? s() : s) });

/** Bild zwischen zweien. Ein fehlender Schärfepunkt übernimmt den des anderen, sonst risse die Schärfe beim Blenden. */
export function between(a: Frame, b: Frame, k: number, position = a.position.clone().lerp(b.position, k)): Frame {
  const mix = (x: number, y: number) => MathUtils.lerp(x, y, k), [fa, fb] = [a.focus ?? b.focus, b.focus ?? a.focus];
  return {
    position, target: a.target.clone().lerp(b.target, k), fov: mix(a.fov, b.fov), focus: fa && fb && fa.clone().lerp(fb, k),
    blur: mix(a.blur, b.blur), exposure: mix(a.exposure, b.exposure), letterbox: mix(a.letterbox, b.letterbox),
  };
}

type Run = { from?: ShotSource; to: ShotSource; t: number; sec: number; via: readonly Vector3[]; ease(x: number): number; /** Lief unter dem Platz, der diese Rückfahrt begann, und läuft unter seinem Bild noch aus */ below?: Run | undefined };

/** `follow` liefert das Bild der Folgekamera und wird jedes Bild gefragt. */
export function createDesk(follow: () => Shot): Desk {
  type Seat = { name: string; rank: number; still: boolean; run?: Run };
  let seats: Seat[] = [], back: Run = { to: follow, t: 0, sec: 0, via: [], ease: smooth }, now = read(follow);
  const top = (except?: Seat) => seats.reduce<Seat | undefined>((best, s) => (s !== except && s.run && (!best || s.rank >= best.rank) ? s : best), undefined);

  /** Was ohne diesen Platz führte */
  const beneath = (seat: Seat) => top(seat)?.run ?? back;
  const leaving = (to: ShotSource, sec: number, from: ShotSource | undefined, below: Run): Run =>
    ({ to, t: 0, sec, via: [], ease: smooth, ...(sec > 0 && { from: from ?? now }), ...(from && { below }) });
  const advance = (run: Run, dt: number) => { for (let r: Run | undefined = run; r; r = r.below) r.t += dt; };
  const frameAt = (run: Run, t: number): Frame => {
    const to = read(run.to), x = run.sec > 0 ? t / run.sec : 1;
    if (!run.from || x >= 1) return to;
    const from = read(run.from), k = run.ease(x), way = run.via.length ? new CatmullRomCurve3([from.position, ...run.via, to.position], false, "centripetal").getPointAt(k) : undefined;
    return between(from, to, k, way);
  };

  return {
    get owner() { return top()?.name; },
    get still() { return top()?.still ?? false; },
    claim(name, rank, { still = false } = {}) {
      const seat: Seat = { name, rank, still };
      seats.push(seat);
      let below: Run | undefined;
      const used = () => seats.includes(seat);
      return {
        get active() { return top() === seat; },
        get arrived() { return !seat.run || seat.run.t >= seat.run.sec; },
        move({ to, sec, via = [], ease = smooth }) { if (used()) seat.run = { from: now, to, t: 0, sec, via, ease }; },
        cut(to) { if (used()) { if (!top() || top()!.rank <= seat.rank) now = read(to); seat.run = { to, t: 0, sec: 0, via: [], ease: smooth }; } },
        under(ahead = 0) { const run = below ?? beneath(seat); return frameAt(run, run.t + ahead); },
        release(sec = 1.2, from) {
          const led = top() === seat;
          below = beneath(seat);
          if (below.t >= below.sec) below.below = undefined; // sonst hinge eine Kette aller früheren Fahrten daran
          seats = seats.filter((s) => s !== seat);
          if (!led) return;
          // Führt danach ein anderer Platz, fährt dessen Bild von hier aus weiter, sonst die Folgekamera.
          const next = top(), run = leaving(next?.run?.to ?? follow, sec, from, below);
          if (next) next.run = run; else back = run;
        },
      };
    },
    reset() { seats = []; back = { to: follow, t: 0, sec: 0, via: [], ease: smooth }; now = read(follow); },
    update(dt) {
      const run = top()?.run ?? back;
      advance(run, dt);
      if (run !== back) advance(back, dt); // eine Rückfahrt läuft auch unter einem Platz weiter
      return (now = frameAt(run, run.t));
    },
  };
}
