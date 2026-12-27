/** Ansicht des Menüs. `ton` stellt die Lautstärke mit der Linie selbst. */
export type View = "start" | "einstellungen" | "ton" | "mitwirkende";
/** Breite des Namens als Anteil der Fläche. Breiter als die Linie des Ladens (60 %): Mit dem Licht wächst sie auf dieses Maß. */
export const SPAN = 0.76;
/** Was ein Hintergrund wissen muss. `power`: 0 Nacht, 1 Licht. `x`: Lage des Lichts auf der Linie, -0,5 bis 0,5 */
export type BackdropProps = { power: number; x: number; view: View };
/**
 * Spielstand, den „Fortsetzen“ anbietet. Mehr braucht das Menü vom Speichern nicht: Fehlt die Angabe, gibt es den Punkt nicht.
 * `chapter` und `place` stehen als kurze Zeile darunter, so wie der Spieler sie kennt („Prolog“, „Zimmer“). `resume` sagt dem Spiel, dass
 * es mit dem Stand beginnt. Es kehrt sofort zurück, danach öffnet das Menü das Tor (`gate.enter`).
 */
export type Saved = { chapter: string; place: string; resume(): void };
/** Ton des Spiels, so wie ihn auch die Tafel im Spiel stellt */
export type Sound = { volume: number; music: boolean; muted: boolean };
export type SoundStore = { readonly values: Sound; subscribe(listener: () => void): () => void; set(change: Partial<Sound>): void };
