// Landschaft des Vorplatzes als reine Rechnung, ohne three. Meter, y nach oben, die Kamera steht auf der Seite +z.
export type V3 = readonly [number, number, number];

const RAD = Math.PI / 180;
/** Richtung zur Sonne: Azimut von −z nach +x, Höhe in Grad */
export const toSun = (azimuth: number, height: number): V3 => [Math.sin(azimuth * RAD) * Math.cos(height * RAD), Math.sin(height * RAD), -Math.cos(azimuth * RAD) * Math.cos(height * RAD)];
/** Sichtbare Scheibe knapp über dem Horizont. Das Schattenlicht steht höher, sonst zerfallen die Schatten zu Strichen. */
export const DISC = toSun(-7.3, 1.35), SUN = toSun(-7.3, 6);

export const FAR = 1200;
export const STONE = { at: [-148, -4, -885], radius: 50 } as const, SCHOOL = { at: [70, -9, -172] } as const;
/** Kamm, auf dem gelaufen wird */
export const PATH_Z = 1.2;

export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const wave = (x: number, z: number, scale: number) => Math.sin(x / scale + 1.7 * Math.sin(z / (scale * 1.37))) * Math.cos(z / (scale * 0.83) - 0.9 * Math.sin(x / (scale * 1.9)));

/** Ferne Hügel. Rund um die Sonne bleiben sie niedrig, sonst verdecken sie die Scheibe. */
function hills(x: number, z: number): number {
  const far = Math.hypot(x, z), aside = Math.abs(Math.atan2(x, -z) / RAD + 7.3), open = smooth(4, 26, z < 0 ? aside : 90);
  const near = smooth(230, 480, far) * (0.5 + 0.5 * wave(x, z, 95)) * (1.5 + 9 * open);
  return near + smooth(620, 1000, far) * (0.55 + 0.45 * wave(x, z, 170)) * (3 + 21 * open);
}

/** Höhe des Bodens. Der Kamm bei z 0 bis 2 ist eben und der höchste Punkt weit und breit: Seine Kante ist die Linie unter dem Zitat. */
export function heightAt(x: number, z: number): number {
  const flat = 2.4 + 3.4 * smooth(-9, -2, x), off = Math.max(z - flat, -1.4 - z, 0), bumps = 0.28 * smooth(3, 25, off) * (wave(x, z, 7.3) + 0.6 * wave(z, x, 3.1));
  if (z > 0) return -2.65 * smooth(flat, 29, z) + 0.5 * smooth(150, 205, z) + bumps + hills(x, z);
  return -1.3 * smooth(1.4, 17, -z) - 7.7 * smooth(12, 150, -z) + 5 * smooth(300, 800, -z) + bumps * 1.6 + hills(x, z);
}

/** Feld, auf dem Halme stehen: Ecke, Größe */
export const FIELD = { x: -170, z: -72, width: 256, depth: 300 };

/** Höhe des Grases (m). Es reicht nie über die Kante des Kamms, sonst verriete es unter dem Zitat die Größe. Entlang der Fahrt weicht es aus. */
export function turfAt(x: number, z: number, aside: number): number {
  const below = -heightAt(x, z) - Math.max(0, z - 3) * 0.0065, patch = 0.72 + 0.28 * wave(x, z, 4.6) + 0.12 * wave(x, z, 1.7);
  return Math.max(0.045, clamp(below * 0.94, 0, 0.74 * patch) * smooth(-1.5, 0.3, aside) * (0.5 + 0.5 * smooth(0.35, 1.2, aside)));
}
