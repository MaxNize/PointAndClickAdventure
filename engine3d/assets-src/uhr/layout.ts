// Maße des Uhrwerks, ohne three: Bauteile, world3d/werkstatt/uhr.json und Tests rechnen mit denselben Zahlen.

/** Zeigerachse. Es ist zehn vor sieben, draußen geht die Sonne unter. Winkel in Grad, positiv gegen den Uhrzeigersinn. */
export const HANDS = { y: 3.28, hour: -(6 + 50 / 60) * 30, minute: -50 * 6 } as const;
/** Pendel: eine volle Schwingung je Umdrehung der Phase `uhr`, also 1 s. Länge = g / (2π)². Bei 0 und 0,5 kehrt es um. */
export const PENDULUM = { y: 3.236, length: 0.248, swing: 9, period: 1 } as const;
/** Hemmrad: je Tick ein halber Zahn, nach Tick und Tack ist es einen Zahn weiter. */
export const ESCAPE = { y: 3.193, radius: 0.034, teeth: 15 } as const;
