// Die Namenslampen im Festsaal: eine je Schüler aus Vitas Jahrgang, vier Spalten über den beiden Tischen, vier Reihen in die Tiefe.
// Zur Bühne hin hängen sie tiefer. So laufen alle auf das Fenster zu, und aus der Standardkamera verdeckt keine Lampe die dahinter. Meter im Raum.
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

/** Kasten der Lampe: Breite, Höhe, Tiefe und Abstand seiner Mitte unter dem Ort der Lampe. Höher darf er nicht werden, sonst verdeckt er die Reihe dahinter. */
export const PLATE = { size: [0.8, 0.38, 0.2] as [number, number, number], below: 0.2 };
/** Dach und Haken über dem Kasten */
export const ROOF = 0.12;
/** Höhe der Buchstaben je Zeile, ein Name allein steht größer */
export const TEXT = { first: 0.132, second: 0.11, alone: 0.17 } as const;
/** Zeilen eines Namens, Mitte des Kastens im Ursprung */
export const rowsOf = (name: string): { text: string; at: [number, number]; size: number }[] => { const [first, second] = name.split(" "); return second ? [{ text: first!, at: [0, 0.012], size: TEXT.first }, { text: second, at: [0, -0.137], size: TEXT.second }] : [{ text: first!, at: [0, -TEXT.alone / 2], size: TEXT.alone }]; };
/** Tische unter den Lampen: Höhe der Platte, Kante zum Mittelgang und nach außen, Buchstabenhöhe der Namen darauf */
export const TABLE = { y: 0.776, text: 0.062, most: 0.4, x: { left: [5.18, 5.62], right: [10.38, 10.82] } } as const;
/** Mitte des Namens auf dem Tisch: auf der Tischhälfte unter der eigenen Lampe */
export const namePlace = ({ at: [x, , z] }: Lamp): [x: number, z: number] => { const [outer, inner] = x < AXIS ? TABLE.x.left : [TABLE.x.right[1], TABLE.x.right[0]]; return [Math.abs(x - AXIS) > 2.6 ? outer : inner, z]; };
