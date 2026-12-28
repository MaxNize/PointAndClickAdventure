// Wie das Rad der Tore rollt: Weg, Drehung, Anschlag und Zähne aus einer Rechnung, ohne three. Clip, Klang und Tests lesen alle hier.
// Zeiten in Sekunden, Wege in Metern nach links ab der Ruhelage vor dem Tor.

/** Halbmesser, Weg bis zum Prellbock, Vorder- und Rückseite vor der Wand, Länge des Clips */
export const WHEEL = { r: 2.34, travel: 4.56, front: 0.46, back: 0.24, seconds: 8.4 } as const;
/** Der Keil fällt, das Rad ruckt und steht noch einmal still, dann läuft es an, rollt und schlägt an. */
export const WEDGE = 0.5;
const GO = 1.15, CRUISE = 3.2, BRAKE = 6.8, JERK = 0.03, SLOW = 0.4;
export const HIT = 7.9;
/** Zähne am ganzen Umfang */
export const TEETH = 60;

const clamp = (v: number) => Math.min(1, Math.max(0, v)), soft = (v: number) => { const u = clamp(v); return u * u * (3 - 2 * u); };
/** Fläche unter `soft` von 0 bis u */
const under = (u: number) => u ** 3 - u ** 4 / 2;
/** Tempo in der Mitte (m/s), so gewählt, dass der Weg genau aufgeht */
export const SPEED = (WHEEL.travel - JERK) / ((CRUISE - GO) / 2 + (BRAKE - CRUISE) + ((HIT - BRAKE) * (1 + SLOW)) / 2);

const run = (t: number): number => {
  const start = (CRUISE - GO) * under(clamp((t - GO) / (CRUISE - GO))), middle = Math.min(BRAKE, Math.max(CRUISE, t)) - CRUISE, u = clamp((t - BRAKE) / (HIT - BRAKE));
  return SPEED * (start + middle + (HIT - BRAKE) * (u - (1 - SLOW) * under(u)));
};
/** Am Prellbock federt es zwei Zentimeter zurück und legt sich wieder an. */
const rebound = (t: number) => { const u = clamp((t - HIT) / (WHEEL.seconds - HIT)); return 0.02 * Math.sin(Math.PI * u ** 0.7) * (1 - u); };

/** Weg der Mitte nach links */
export const rollAt = (t: number): number => JERK * soft((t - WEDGE + 0.12) / 0.2) + run(t) - rebound(t);
/** Drehung gegen den Uhrzeigersinn, im Bogenmaß. Das Rad rutscht nie. */
export const turnAt = (t: number): number => rollAt(t) / WHEEL.r;
/** Wie tief es sackt, wenn der Keil fällt */
export const sagAt = (t: number): number => 0.01 * soft((t - WEDGE + 0.25) / 0.2);

/** Wann der `n`-te Zahn greift */
export function teethAt(): number[] {
  const pitch = (2 * Math.PI * WHEEL.r) / TEETH, out: number[] = [];
  for (let step = 0, next = pitch; step <= HIT * 1000; step++) if (rollAt(step / 1000) >= next) { out.push(step / 1000); next += pitch; }
  return out;
}

/** Fläche, die sich zwei Kreise teilen, deren Mitten `d` auseinanderliegen */
function lens(a: number, b: number, d: number): number {
  if (d >= a + b) return 0;
  if (d <= Math.abs(a - b)) return Math.PI * Math.min(a, b) ** 2;
  const at = (r: number, q: number) => r * r * Math.acos((d * d + r * r - q * q) / (2 * d * r));
  return at(a, b) + at(b, a) - Math.sqrt((a + b - d) * (d + a - b) * (d - a + b) * (d + a + b)) / 2;
}
/** Wie viel vom Rund mit Halbmesser `hole` frei ist, 0 bis 1. So wächst der Mond. */
export const openShare = (t: number, hole: number): number => 1 - lens(hole, WHEEL.r, rollAt(t)) / (Math.PI * hole * hole);
