// Stillstand und gespeicherte Bilder rechnet der Figurenraum immer nativ. Kommt die Grafikkarte dabei nicht mit, spart er nur,
// solange sich etwas bewegt. Der Wechsel ist ein Wert der Bildkette, kein neues Programm.

/** Ab dieser mittleren Dauer eines Bildes (s) ruckelt es sichtbar: unter 25 Bilder je Sekunde */
const SLOW = 1 / 25;
/** So viele Bilder zählen für das Urteil, davor läuft der Aufbau noch nach */
const COUNT = 30, SKIP = 20;

export type Sharpness = {
  /** Einmal je Bild. Ergebnis: Soll dieses Bild nativ sein? */
  next(seconds: number, moving: boolean): boolean;
};

/** `allowed`: Darf gespart werden? Nicht, wenn die Adresse die Schärfe festlegt. */
export function createSharpness(allowed: boolean): Sharpness {
  let seen = 0, sum = 0, slow = false;
  return {
    next(seconds, moving) {
      seen++;
      if (allowed && !slow && seen > SKIP) {
        sum += seconds;
        if (seen === SKIP + COUNT) { slow = sum / COUNT > SLOW; seen = sum = 0; }
      }
      return !(slow && moving);
    },
  };
}
