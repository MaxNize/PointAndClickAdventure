// Liegender Schnee: matt, hell und weich gewellt. Er streut das Licht auch in Kehlen, deshalb wird dort wenig dunkel, und nichts
// glitzert. Name, Netzlänge und Vertexfarbe: docs/vertrag/material.md, „Schnee“.
import { float, mix, select, smoothstep, vec3, vec4 } from "three/tsl";
import { lookupWhere, sharpFootprint } from "./filter.ts";
import { noiseTextures } from "./noise.ts";
import type { HallLook } from "./recipes-halls.ts";
import { blend, cavity, featureSize, grainy, hex, place, relief, skew, tilt, unskew, type F, type Surface, type V3, type V4 } from "./surface.ts";

/** Kacheln je Meter: weiche Wellen, so groß wie eine Hand, lockere Körnung von wenigen Millimetern, aus der Ferne Klümpchen von ein bis zwei Zentimetern */
const WAVES = 0.8, CRUMBS = 14, CLODS = 5;
/** Ab so vielen Metern je Bildpunkt gelten die Klümpchen: Die Körnung blendet dort aus, und Wehen sähen aus wie glatter Ton. */
const CLODS_FROM = 0.0035;
/**
 * Schatten, Licht und Harsch. Nie reines Weiß: Heller als der Himmel dahinter darf er nicht wirken. `DUSTED` ist ein Filter für den
 * Schmutz: Er nimmt vor allem Grün und Blau weg. So bleibt Schnee auch unter eisblauem Licht silbern, und die Wellen behalten ihre Zeichnung.
 */
const SHADE = 0xaebdd8, BRIGHT = 0xe6ecf6, CRUST = 0xc3d2ea, DUSTED = 0xe4a391;

/**
 * Körnung oder Klümpchen mit einem einzigen Griff: Je Bildpunkt gilt eine der beiden Größen. Beide zugleich kosteten rund 1 ms je Bild. Die Wellen
 * fransen die Grenze aus, sonst liefe sie bei einer Fahrt als gerader Strich über den Boden.
 */
function crumbs(wave: F) {
  const far = sharpFootprint.mul(wave.sub(0.5).mul(0.8).add(1)).greaterThan(CLODS_FROM), scale = select(far, float(CLODS), float(CRUMBS)) as F;
  const seen = select(far, grainy(featureSize(CLODS)), grainy(featureSize(CRUMBS))) as F, t = lookupWhere(noiseTextures().relief, skew(place.mul(scale) as V3), scale, seen);
  return { far, grain: vec4(unskew(t.xyz.sub(0.5).mul(2) as V3), t.w) as V4 };
}

export const snowCover = (s: Surface): HallLook => {
  const wave = relief(place.mul(WAVES) as V3), { far, grain: crumb } = crumbs(wave.w as F), high = crumb.w.sub(0.5);
  // Die Tönung verschiebt den ganzen Verlauf, die Wellen legen Täler ins Schattenblau.
  const tone = s.tone.sub(1).div(0.9).add(0.62).add(wave.w.sub(0.5).mul(0.45)).add(high.mul(select(far, 0.7, 0.35))).clamp(0, 1) as F;
  const crust = smoothstep(0.25, 0.75, s.wear.add(wave.w.sub(0.5).mul(0.5)).mul(smoothstep(0, 0.1, s.wear))) as F;
  // Klümpchen zählen hier nicht: Als Schmutz gelesen wären sie rote und blaue Punkte.
  const trodden = smoothstep(0.2, 0.8, s.dirt.add(high.mul(select(far, 0, 0.35))).mul(smoothstep(0, 0.1, s.dirt))) as F;
  const loose = crust.mul(0.75).oneMinus().mul(trodden.mul(0.8).add(1));
  return {
    ownTone: true,
    color: blend(blend(hex(SHADE), hex(BRIGHT), tone), hex(CRUST), crust.mul(0.6) as F).mul(mix(vec3(1), hex(DUSTED), trodden)).mul(cavity(s.ao, 0.35)) as V3,
    rough: mix(float(0.95), 0.6, crust) as F,
    normal: tilt(wave.xyz.mul(0.1).add(crumb.xyz.mul(loose).mul(select(far, 0.15, 0.17))) as V3),
  };
};
