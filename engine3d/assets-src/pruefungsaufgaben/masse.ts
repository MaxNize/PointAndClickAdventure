// Maße der Prüfungsaufgaben in Metern. Der Ursprung liegt unter der linken Schale auf der Tischplatte, die rechte steht `RIGHT` daneben.
/** Etwas nach vorn: Hinter der linken Schale steht die Handwaage des Prüfungstischs */
export const LEFT_Z = 0.022;
export const RIGHT = 0.52;
/** Boden der rechten Schale innen, ihr Rand und wie flach sie von vorn gedrückt ist */
export const FLOOR = 0.064, RIM = { r: 0.14, y: 0.105 } as const, OVAL = 0.84;
/** Boden der linken Schale innen */
export const DISH = 0.0085;
/** So weit liegen Kupfer und Zinn vor dem Trennen von ihrem Platz weg (beigabe.json) */
export const JOINED = { kupfer: 0.05, zinn: -0.047 } as const;
/** Docht des Brenners */
export const WICK = 0.0345;
