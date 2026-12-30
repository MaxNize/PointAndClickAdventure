// Ruhe beim Ausweichen: Kommt mitten im Satz ein Knopf dazu oder verschwindet einer, gleitet die Blase auf ihren neuen Platz.
type Spot = { left: number; top: number };
/** So weich (Sekunden) holt sie auf. Nach 0,5 s ist sie da. */
const SOFT = 0.1;

export function createGlide() {
  let left = 0, top = 0;
  return {
    /** Der Platz springt von `from` nach `to`. Zu sehen ist davon in diesem Bild noch nichts. */
    leap(from: Spot, to: Spot) { left += from.left - to.left; top += from.top - to.top; },
    step(dt: number) { const rest = Math.exp(-dt / SOFT); left *= rest; top *= rest; },
    rest() { left = top = 0; },
    of: (at: Spot): Spot => ({ left: at.left + left, top: at.top + top }),
  };
}
