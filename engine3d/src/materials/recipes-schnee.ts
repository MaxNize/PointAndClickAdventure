// Liegender Schnee: matt, hell und weich gewellt. Er streut das Licht auch in Kehlen, deshalb wird dort wenig dunkel, und nichts
// glitzert. Name, Netzlänge und Vertexfarbe: docs/vertrag/material.md, „Schnee“.
import { float, mix, smoothstep, vec3 } from "three/tsl";
import type { HallLook } from "./recipes-halls.ts";
import { blend, cavity, featureSize, grainWhere, grainy, hex, place, relief, tilt, type F, type Surface, type V3 } from "./surface.ts";

/** Kacheln je Meter: weiche Wellen, so groß wie eine Hand, und lockere Körnung von wenigen Millimetern */
const WAVES = 0.8, CRUMBS = 14;
/**
 * Schatten, Licht und Harsch. Nie reines Weiß: Heller als der Himmel dahinter darf er nicht wirken. `DUSTED` ist ein Filter für den
 * Schmutz: Er nimmt vor allem Grün und Blau weg. So bleibt Schnee auch unter eisblauem Licht silbern, und die Wellen behalten ihre Zeichnung.
 */
const SHADE = 0xaebdd8, BRIGHT = 0xe6ecf6, CRUST = 0xc3d2ea, DUSTED = 0xe4aa91;

export const snowCover = (s: Surface): HallLook => {
  const near = grainy(featureSize(CRUMBS)), wave = relief(place.mul(WAVES) as V3), crumb = grainWhere(CRUMBS, near);
  // Die Tönung verschiebt den ganzen Verlauf, die Wellen legen Täler ins Schattenblau.
  const tone = s.tone.sub(1).div(0.9).add(0.62).add(wave.w.sub(0.5).mul(0.45)).add(crumb.w.sub(0.5).mul(0.35)).clamp(0, 1) as F;
  const crust = smoothstep(0.25, 0.75, s.wear.add(wave.w.sub(0.5).mul(0.5)).mul(smoothstep(0, 0.1, s.wear))) as F;
  const trodden = smoothstep(0.2, 0.8, s.dirt.add(crumb.w.sub(0.5).mul(0.35)).mul(smoothstep(0, 0.1, s.dirt))) as F;
  const loose = crust.mul(0.75).oneMinus().mul(trodden.mul(0.8).add(1));
  return {
    ownTone: true,
    color: blend(blend(hex(SHADE), hex(BRIGHT), tone), hex(CRUST), crust.mul(0.6) as F).mul(mix(vec3(1), hex(DUSTED), trodden)).mul(cavity(s.ao, 0.35)) as V3,
    rough: mix(float(0.95), 0.6, crust) as F,
    normal: tilt(wave.xyz.mul(0.1).add(crumb.xyz.mul(loose).mul(0.17)) as V3),
  };
};
