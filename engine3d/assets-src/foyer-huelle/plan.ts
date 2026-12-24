// Maße der Rotunde (world3d/foyer/base.json, plan/erweiterung/grundriss.json). Alles in Metern, raumfest: (0, 0) ist die
// Ecke des Grundrisses, der Rundbau steht mit der Mitte auf (6 / 0 / 6). Winkel zählen ab der Tormitte, rechts positiv.
import type { V2, V3 } from "../kit/solid.ts";

export const MIDDLE: V2 = [6, 6];
/** Innenfläche der Wand. */
export const RADIUS = 6;
/** Mitte des Brunnens: Um ihn liegen die Ringe des Mosaiks. */
export const FOUNTAIN = { x: 6, z: 5.3, radius: 1 };
/** Sockel, Quaderlagen, Gesims. Die Kuppel ist eine Halbellipse über `spring`. */
export const PLINTH = 0.42, COURSE = 0.453, CORNICE = { bottom: 4.9, soffit: 5.2, top: 5.44 };
export const DOME = { spring: 5.44, rise: 5.06, ribs: 16, oculus: 1.2 };
/** Türen aus dem Grundriss: Öffnung 110 × 235 cm. `field`: halbe Breite der ebenen Wandfläche für Rahmen und Medaillon. */
export const DOORS = [-62, -32, 32, 62], DOOR = { half: 0.55, height: 2.35, field: 0.8 };
/** Großes Tor. assets-src/tor setzt den Rahmen davor (290 × 305 cm), das Loch liegt darunter. */
export const GATE = { half: 1.3, spring: 2.12, crown: 2.93, field: 1.5, reveal: 0.45 };
export const TABLET = { half: 1.2 };
/** Ab hier führt die Treppe hinab. Die begehbare Fläche endet bei z 7,4. */
export const STAIR = { z: 8.15, half: 3.7, tread: 0.3, riser: 0.16, steps: 9 };
export const LANDING = -STAIR.steps * STAIR.riser;
export const ENTRANCE = { half: 1, spring: 0.18, crown: 1.18, field: 1.3 };
/** Ebene der glatten Felder: 5 mm hinter der Wandfläche, damit dort nichts flimmert. */
export const PLANE = RADIUS + 0.005;
/** Fenster in der untersten Kassettenreihe, zwischen zwei Rippen. */
export const WINDOWS = [-33.75, 33.75], WINDOW = { half: 0.52, sill: 6.1, spring: 6.93, crown: 7.45, plane: 6.34 };
/** Freie Säulen und Wandpfeiler. Ein Gebälkarm verbindet jede Säule mit ihrem Pfeiler unter der Rippe. */
export const COLUMNS: V2[] = [[2.525, 2.76], [9.475, 2.76]], COLUMN_TOP = 5.2;
export const PILASTERS = [-135, -90, -45, -22.5, 22.5, 45, 90, 135];

/**
 * Hinter diesem Winkel liegt die Wand zwischen Kamera und Raum. Dort darf kein Vorsprung eine Seite oder Oberseite nach
 * außen zeigen, sonst schwebt er im Bild: flache Profile ohne Deckfläche.
 */
export const FRONT = 95;

export const rad = (deg: number): number => (deg * Math.PI) / 180;
/** Punkt auf Winkel, Abstand zur Achse und Höhe. */
export const at = (deg: number, r: number, y: number): V3 => [MIDDLE[0] + r * Math.sin(rad(deg)), y, MIDDLE[1] - r * Math.cos(rad(deg))];
/** Oberkante der Quaderlage `n`, −1 ist der Sockel. */
export const courseTop = (n: number): number => PLINTH + (n + 1) * COURSE;
export const domeRadius = (y: number): number => RADIUS * Math.sqrt(Math.max(0, 1 - ((y - DOME.spring) / DOME.rise) ** 2));
/** Orte des Feuerwerks im Finale, raumfest: vier Raketen, die Wunderkerze am Hut des Puttos. Wie `greyPoints.json`. Die Fernraketen starten an Punkten der Nachtlandschaft. */
export const SHOW: readonly (readonly [name: string, at: V3, direction: V3])[] = [
  ["feuerwerk-1", [3.4, 4.3, 3.9], [-0.13, 1, -0.04]], ["feuerwerk-2", [8.6, 4.2, 3.9], [0.13, 1, -0.04]],
  ["feuerwerk-3", [4.7, 5.1, 2.9], [-0.06, 1, -0.04]], ["feuerwerk-4", [7.4, 5.2, 2.9], [0.06, 1, -0.04]],
  ["wunderkerze", [5.978, 1.9, 5.255], [0.08, 1, 0.05]],
];
