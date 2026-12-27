/** Ansicht des Menüs. `ton` stellt die Lautstärke mit der Linie selbst. */
export type View = "start" | "einstellungen" | "ton" | "mitwirkende";
/** Breite des Namens als Anteil der Fläche. Breiter als die Linie des Ladens (60 %): Mit dem Licht wächst sie auf dieses Maß. */
export const SPAN = 0.76;
/** Was ein Hintergrund wissen muss. `power`: 0 Nacht, 1 Licht. `x`: Lage des Lichts auf der Linie, -0,5 bis 0,5 */
export type BackdropProps = { power: number; x: number; view: View };
/** Spielstand, den „Fortsetzen“ anbietet */
export type Saved = { place: string; when: string };
/** Ton des Spiels, so wie ihn auch die Tafel im Spiel stellt */
export type Sound = { volume: number; music: boolean; muted: boolean };
export type SoundStore = { readonly values: Sound; subscribe(listener: () => void): () => void; set(change: Partial<Sound>): void };
