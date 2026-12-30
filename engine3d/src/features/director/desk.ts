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
  /** Bild, das beim Nehmen des Platzes zuletzt gezeichnet war, in `ahead` Sekunden. Es läuft weiter: eine Rückfahrt, die Folgekamera, eine Fahrt. Führte ein höherer Rang, zählt das Bild darunter. */
  under(ahead?: number): Frame;
  /** Bild, zu dem `release` zurückfährt: das des Platzes, der dann führt, sonst das der Folgekamera */
  goal(): Frame;
};

export type Desk = {
  /** Platz mit Rang. Der höchste gewinnt, bei Gleichstand der jüngste. Dialog 10, Szenen 20, Auffaltung 30, Vergleich 40. */
  claim(name: string, rank: number, how?: {
    /** Solange dieser Platz führt, schwankt die Kamera nicht, etwa weil etwas Gezeichnetes genau auf das Bild passen muss. */ still?: boolean;
    /** Verdeckt sein Bild die Folgekamera ganz? Ohne Angabe: ja, sobald seine Fahrt am Ziel ist, außer er hat `under` gefragt. */ covers?(): boolean;
  }): Claim;
  /** Name des Platzes, der gerade führt */
  readonly owner: string | undefined;
  /** Der Platz, der gerade führt, will eine ruhige Kamera. */
  readonly still: boolean;
  /** Von der Folgekamera ist gerade nichts zu sehen. */
  readonly covered: boolean;
  /** Die Kamera fährt gerade zur Folgekamera zurück. */
  readonly returning: boolean;
  /** Führt niemand, ist die Rückfahrt sofort zu Ende. */
  land(): void;
  /** Alles vergessen, z. B. weil eine Türfahrt die Kamera übernimmt. Alte Plätze sind verbraucht. */
  reset(): void;
  update(dt: number): Frame;
};

/**
 * Das Pult für jemanden, der es irgendwann verlässt (Eröffnung). `close` gibt alle Plätze frei, die über `desk` genommen wurden, und
 * lässt keine neuen zu. `check` wirft, was eine ihrer Bildfunktionen geworfen hat.
 */
export type OwnSeats = { readonly desk: Desk; check(): void; close(): void };

/** Bildfunktionen ruft das Pult mitten im Bild auf. Wirft eine, erfährt es `failed` einmal, danach steht ihr letztes gutes Bild, am Anfang `home`. */
export function safeShot(to: () => Shot, home: () => Shot, failed: (error: unknown) => void): () => Shot {
  let last: Shot | undefined, broken = false;
  return () => {
    if (!broken) try { last = to(); } catch (error) { broken = true; failed(error); }
    return last ?? home();
  };
}

/**
 * Plätze anderer bleiben, und eine Rückfahrt, die schon läuft (`release(sec)`), läuft weiter: Ihr Platz ist da bereits verbraucht.
 */
export function ownSeats(desk: Desk, home: () => Shot): OwnSeats {
  const mine: Claim[] = [];
  let closed = false, fault: { error: unknown } | undefined;
  const safe = (to: ShotSource): ShotSource => (typeof to === "function" ? safeShot(to, home, (error) => { fault ??= { error }; }) : to);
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

type Run = { from?: ShotSource | undefined; to: ShotSource; t: number; sec: number; via: readonly Vector3[]; ease(x: number): number; /** Lief unter dem Platz, der diese Rückfahrt begann, und läuft unter seinem Bild noch aus */ below?: Run | undefined };

/** `follow` liefert das Bild der Folgekamera und wird jedes Bild gefragt. */
export function createDesk(follow: () => Shot): Desk {
  type Seat = { name: string; rank: number; still: boolean; covers?: (() => boolean) | undefined; /** Hat nach dem Bild darunter gefragt */ peeks?: boolean; run?: Run; /** Fahrt, über die der Platz wächst, siehe `under` */ base?: Run };
  let seats: Seat[] = [], back: Run = { to: follow, t: 0, sec: 0, via: [], ease: smooth }, now = read(follow);
  /** Fahrt des letzten gezeichneten Bildes. `now` ist nach einem Schnitt schon weiter. */
  let drawn = { run: back, rank: 0 };
  const top = (except?: Seat) => seats.reduce<Seat | undefined>((best, s) => (s !== except && s.run && (!best || s.rank >= best.rank) ? s : best), undefined);

  /** Was ohne diesen Platz führte */
  const beneath = (seat: Seat) => top(seat)?.run ?? back;
  const leaving = (to: ShotSource, sec: number, from: ShotSource | undefined, below: Run): Run =>
    ({ to, t: 0, sec, via: [], ease: smooth, ...(sec > 0 && { from: from ?? now }), ...(from && { below }) });
  /** Jede Fahrt, die zu sehen ist oder unter einem Bild noch ausläuft, genau einmal */
  const advance = (dt: number) => {
    const moving = new Set<Run>();
    for (const first of [top()?.run, back, ...seats.map((s) => s.base)]) for (let r = first; r && !moving.has(r); r = r.below) moving.add(r);
    for (const r of moving) {
      r.t += dt;
      if (r.t >= r.sec) r.from = r.below = undefined; // sonst hinge eine Kette aller früheren Fahrten daran
    }
  };
  const frameAt = (run: Run, t: number): Frame => {
    const to = read(run.to), x = run.sec > 0 ? t / run.sec : 1;
    if (!run.from || x >= 1) return to;
    const from = read(run.from), k = run.ease(x), way = run.via.length ? new CatmullRomCurve3([from.position, ...run.via, to.position], false, "centripetal").getPointAt(k) : undefined;
    return between(from, to, k, way);
  };

  return {
    get owner() { return top()?.name; },
    get still() { return top()?.still ?? false; },
    get covered() { const lead = top(); return lead !== undefined && (lead.covers?.() ?? (!lead.peeks && lead.run!.t >= lead.run!.sec)); },
    get returning() { return top() === undefined && back.t < back.sec; },
    claim(name, rank, { still = false, covers } = {}) {
      const seat: Seat = { name, rank, still, covers };
      const base = (seat.base = drawn.rank <= rank ? drawn.run : beneath(seat));
      seats.push(seat);
      const used = () => seats.includes(seat);
      return {
        get active() { return top() === seat; },
        get arrived() { return !seat.run || seat.run.t >= seat.run.sec; },
        move({ to, sec, via = [], ease = smooth }) { if (used()) seat.run = { from: now, to, t: 0, sec, via, ease }; },
        cut(to) { if (used()) { if (!top() || top()!.rank <= seat.rank) now = read(to); seat.run = { to, t: 0, sec: 0, via: [], ease: smooth }; } },
        under: (ahead = 0) => { seat.peeks = true; return frameAt(base, base.t + ahead); },
        goal: () => read(top(seat)?.run?.to ?? follow),
        release(sec = 1.2, from) {
          const led = top() === seat;
          seats = seats.filter((s) => s !== seat);
          if (!led) return;
          // Führt danach ein anderer Platz, fährt dessen Bild von hier aus weiter, sonst die Folgekamera.
          const next = top(), run = leaving(next?.run?.to ?? follow, sec, from, base);
          if (next) next.run = run; else back = run;
          if (sec > 0) drawn = { run, rank: next?.rank ?? 0 }; // sie beginnt genau auf dem letzten Bild
        },
      };
    },
    land() { if (!top()) drawn = { run: (back = { to: follow, t: 0, sec: 0, via: [], ease: smooth }), rank: 0 }; },
    reset() { seats = []; back = { to: follow, t: 0, sec: 0, via: [], ease: smooth }; now = read(follow); drawn = { run: back, rank: 0 }; },
    update(dt) {
      const leads = top(), run = leads?.run ?? back;
      advance(dt);
      drawn = { run, rank: leads?.rank ?? 0 };
      return (now = frameAt(run, run.t));
    },
  };
}
