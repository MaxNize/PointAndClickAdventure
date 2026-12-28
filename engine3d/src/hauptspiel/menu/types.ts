/** Ansicht des Menüs. `neu` fragt vor einem neuen Spiel nach, `ton` stellt die Lautstärke mit der Linie selbst. */
export type View = "start" | "neu" | "einstellungen" | "ton" | "mitwirkende";
/** Breite des Namens als Anteil der Fläche. Breiter als die Linie des Ladens (60 %): Mit dem Licht wächst sie auf dieses Maß. */
export const SPAN = 0.76;
/** Was der Hintergrund wissen muss. `power`: 0 Nacht, 1 Licht. `x`: Lage des Lichts auf der Linie, -0,5 bis 0,5 */
export type BackdropProps = { power: number; x: number; view: View };
