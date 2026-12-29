// Maße der Waage (K1-R08) in Metern, für Modell, Klickkörper und Test. Der Balken kippt um `pivot:waage-balken`, jede Schale hängt an einem
// eigenen Drehpunkt an seinem Ende. Dreht man sie um denselben Winkel zurück, hängt sie senkrecht (die `gauge` in beigabe.json machen das mit jeder Lage).
export const SEAT = 0.78, BASE = SEAT + 0.05, AXIS = 1.42, ARM = 0.2, HANG = 0.285, PAN = 0.096, SPIDER = 0.05;
/** Anschlag nach beiden Seiten in Grad. Dazwischen ist jede Neigung möglich, nichts stößt an */
export const STOP = 26;
export const BODY = { stool: [0.38, 0.83, 0.36], scale: [0.62, 0.7, 0.24] } as const;
