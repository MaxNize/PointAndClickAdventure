// Maße der Kette, auch für die Physik. Glied im Glied: Abstand = Länge − 2 · Draht. Ungerade Zahl, damit das
// erste quer zur Öse und das letzte quer zum Haken hängt.
export const CHAIN = { length: 0.132, width: 0.078, wire: 0.017, pitch: 0.132 - 2 * 0.017, links: 15 };
/** Oberseite der Öse, auf der das erste Glied liegt. */
export const EYE_Y = 4.3315;
/** Ursprung des Hakens: Sein Bügel hängt im letzten Glied. */
export const HOOK_Y = EYE_Y - CHAIN.pitch * CHAIN.links - 0.0025;
/** Der Haken ist in kleineren Maßen gebaut und wird im Ganzen vergrößert. */
export const HOOK_SCALE = 1.36;
