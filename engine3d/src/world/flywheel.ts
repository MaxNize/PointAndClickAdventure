// Schwungrad und gedämpfte Feder als geschlossene Formeln über der Zeit. Beide merken sich nur den Stand beim letzten
// Umschalten und rechnen von dort aus: Der Wert hängt nie von der Bildrate ab, und auch nach Stunden läuft nichts weg.
// Zeiten in Sekunden auf einer gemeinsamen Uhr, die der Aufrufer führt.

export type Flywheel = {
  /** Schaltet zum Zeitpunkt `t`. `snap`: sofort auf voller Drehzahl bzw. im Stillstand, ohne Anlauf. */
  set(on: boolean, t: number, snap?: boolean): void;
  /** Umdrehungen seit Beginn, nicht umgebrochen */
  turns(t: number): number;
  /** Anteil der vollen Drehzahl, 0 bis 1 */
  level(t: number): number;
};

/** Drehzahl steigt in `upSec` gleichmäßig auf `rpm` und fällt in `downSec` auf 0. */
export function createFlywheel(rpm: number, upSec: number, downSec: number): Flywheel {
  let on = false;
  let since = 0;
  let startLevel = 0;
  let startTurns = 0;
  /** Dauer der Rampe ab dem letzten Umschalten */
  const ramp = () => (on ? (1 - startLevel) * upSec : startLevel * downSec);
  const level = (t: number) => {
    const total = ramp();
    const dt = t - since;
    const target = on ? 1 : 0;
    return dt >= total ? target : startLevel + (target - startLevel) * (dt / total);
  };
  const turns = (t: number) => {
    const dt = t - since;
    const ramped = Math.min(dt, ramp());
    // Fläche unter der Drehzahl: Trapez während der Rampe, danach Rechteck.
    const sum = ((startLevel + level(since + ramped)) / 2) * ramped + (on ? dt - ramped : 0);
    return startTurns + (rpm / 60) * sum;
  };
  return {
    level, turns,
    set(next, t, snap = false) {
      if (next === on && !snap) return;
      const now = { turns: turns(t), level: snap ? Number(next) : level(t) };
      [on, since, startLevel, startTurns] = [next, t, now.level, now.turns];
    },
  };
}

export type Spring = {
  /** Neues Ziel ab `t`, bei `delayMs` entsprechend später. `snap`: sofort und in Ruhe am Ziel. */
  set(target: number, t: number, snap?: boolean): void;
  value(t: number): number;
};

/** Gedämpfte Feder um das Ziel. `hz`: Eigenfrequenz, `damping`: 1 = ohne Überschwingen, darunter federt sie nach. */
export function createSpring(hz: number, damping: number, delaySec = 0, start = 0): Spring {
  const w = 2 * Math.PI * hz;
  let from = { t: 0, x: start, v: 0, target: start };
  let pending: { t: number; target: number } | undefined;

  const evaluate = (t: number) => {
    const dt = Math.max(0, t - from.t);
    const y = from.x - from.target;
    if (y === 0 && from.v === 0) return { x: from.target, v: 0 };
    const k = damping * w;
    const decay = Math.exp(-k * dt);
    const b = from.v + k * y;
    if (Math.abs(damping - 1) < 1e-6) return { x: from.target + decay * (y + b * dt), v: decay * (from.v - k * b * dt) };
    const wd = w * Math.sqrt(Math.abs(1 - damping * damping));
    const [c, s] = damping < 1 ? [Math.cos(wd * dt), Math.sin(wd * dt)] : [Math.cosh(wd * dt), Math.sinh(wd * dt)];
    return { x: from.target + decay * (y * c + (b / wd) * s), v: decay * (from.v * c - ((k * from.v + w * w * y) / wd) * s) };
  };
  /** Übernimmt ein verzögertes Ziel genau zu seinem Zeitpunkt, egal wann das nächste Bild kommt. */
  const settle = (t: number) => {
    if (!pending || t < pending.t) return;
    from = { ...evaluate(pending.t), ...pending };
    pending = undefined;
  };
  return {
    set(target, t, snap = false) {
      settle(t);
      if (snap) [from, pending] = [{ t, x: target, v: 0, target }, undefined];
      else if ((pending?.target ?? from.target) !== target) pending = from.target === target ? undefined : { t: t + delaySec, target };
      settle(t);
    },
    value(t) {
      settle(t);
      return evaluate(t).x;
    },
  };
}
