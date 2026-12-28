// Gemalter Fels: Farbe wie bei `bild` aus der Vertexfarbe, ohne Raumlicht. Dazu Korn und Relief aus dem Rauschen, denn auf einer Wand,
// die das Bild füllt, liegen die Ecken des Netzes viel zu weit auseinander. A sagt, wie rau die Stelle ist: 0 glatte Bruchfläche, 1 Abschlag.
// Licht rechnet hier keines. Das Relief nimmt an, dass es wie auf gemalten Flächen von links oben kommt.
import { attribute, dot, float, max, smoothstep, sRGBTransferEOTF, varying, vec3 } from "three/tsl";
import type { HallLook } from "./recipes-halls.ts";
import { detail, featureSize, grainWhere, grainy, place, type F, type V3 } from "./surface.ts";

/** Kacheln je Meter: Flecken von rund 30 cm und Korn von rund 5 cm. Der Fels steht 30 bis 45 m vor der Kamera. */
const SPOTS = 0.26, GRAIN = 1.5;
const LIGHT = vec3(-0.5, 0.76, 0.42);

export const FELS_RECIPES = {
  "bild-fels": (): HallLook => {
    const paint = attribute<"vec4">("color", "vec4"), color = varying(sRGBTransferEOTF(paint.rgb) as V3) as V3, raw = varying(paint.a as F) as F;
    // Das Korn blendet aus, bevor es kleiner wird als ein Bildpunkt, sonst flimmert es bei jeder Fahrt.
    const spots = detail(place.mul(SPOTS) as V3), seen = grainy(featureSize(GRAIN)), grain = grainWhere(GRAIN, seen);
    // Rau und glatt grenzen ausgefranst aneinander statt in einem weichen Verlauf.
    const open = smoothstep(0.36, 0.6, raw.add(spots.z.sub(0.5).mul(0.7)).add(grain.w.sub(0.5).mul(0.3))) as F;
    const lit = dot(grain.xyz, LIGHT).negate() as F, pits = smoothstep(0.36, 0.24, grain.w).mul(open) as F;
    const shade = lit.mul(open.mul(0.75).add(0.2)).add(spots.x.sub(0.5).mul(0.5)).add(spots.z.sub(0.5).mul(open.mul(0.9).add(0.25))).sub(pits.mul(0.35)).add(1) as F;
    return { unlit: true, ownTone: true, rough: float(1) as F, color: color.mul(max(shade, 0.2)) as V3, occlusion: float(0) as F };
  },
};
