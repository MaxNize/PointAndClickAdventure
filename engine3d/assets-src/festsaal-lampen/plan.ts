// Die Namenslampen im Festsaal: eine je Schüler aus Vitas Jahrgang, vier Spalten über den beiden Tischen, vier Reihen in die Tiefe.
// Zur Bühne hin hängen sie tiefer. So laufen alle auf das Fenster zu, und aus der Standardkamera verdeckt kein Schild das Glas dahinter. Meter im Raum.
export type Lamp = { id: string; name: string; at: [x: number, y: number, z: number] };

export const CEILING = 6.2;
/** Mitte des Raums. Die Spalten liegen spiegelbildlich dazu. */
export const AXIS = 8;
const COLUMNS = [AXIS - 3.24, AXIS - 1.98, AXIS + 1.98, AXIS + 3.24] as const, ROWS = [[7.5, 3.86], [6.3, 3.57], [5.1, 3.28], [3.9, 2.99]] as const;

/** Reihe für Reihe von vorn nach hinten, je Reihe von links nach rechts */
const NAMES: readonly (readonly [id: string, name: string])[] = [
  ["regina", "Regina Aurum"], ["vita", "Vita"], ["honor", "Honor Plumbum"], ["fides", "Fides Stannum"],
  ["dominae", "Dominae Feroces"], ["salus", "Salus Herba"], ["patiens", "Patiens Charta"], ["audacia", "Audacia Ferrum"],
  ["placere", "Placere Mel"], ["venia", "Venia Argilla"], ["semper", "Semper Filum"], ["cautus", "Cautus Corium"],
  ["plus", "Plus Argentum"], ["fortuna", "Fortuna Cuprum"], ["gloria", "Gloria Vitrum"], ["prudens", "Prudens Cortex"],
];
export const LAMPS: readonly Lamp[] = NAMES.map(([id, name], i) => { const [z, y] = ROWS[Math.floor(i / 4)]!; return { id, name, at: [COLUMNS[i % 4]!, y, z] }; });

/** Schild unter der Lampe: Breite, Höhe, Tiefe und Abstand seiner Mitte unter der Mitte des Glases */
export const PLATE = { size: [0.82, 0.24, 0.03] as [number, number, number], below: 0.27 };
