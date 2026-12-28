// Das Sammelprogramm von `@pmndrs/upscaler` mittelt den Verlauf falsch, sobald er voll ist: Jedes neue Bild zählt dann gleich viel, egal wie weit sein
// Messpunkt vom Bildpunkt entfernt liegt. Im Stand kommt so nie mehr Zeichnung heraus als in der Innenauflösung, und weil der Verlauf kürzer ist als die
// Folge der Versätze, fehlen dünne Striche mal hier, mal dort. Hier wird das Programm vor dem Übersetzen geändert (bewegte Umrisse: fsrEdges.ts), alles andere am Paket bleibt.
// Passt eine Stelle nicht mehr (anderer Stand des Pakets), läuft das unveränderte Programm, und fsrProgram.test.ts schlägt an.

import { EDGE_EDITS } from "./fsrEdges.ts";

/** Länge des Verlaufs im Stand, in Bildern. Etwas mehr als eine Runde der Versätze (25 bei 0,57), sonst schwankt das Bild mit ihr. */
export const STILL_FRAMES = 32;
/** Wie schnell das Gewicht mit dem Abstand in Bildpunkten der Ausgabe fällt. Höher ist schärfer, aber es zählen weniger Messpunkte. */
export const STEEP = 5;
/**
 * Dasselbe an Umrissen (Tiefensprung) bei starkem Hochrechnen. Mit `STEEP` treffen dort zu wenige Messpunkte die Kante, und weil sie zu jedem Bildpunkt anders
 * liegen, sieht jeder zweite mehr von ihr als sein Nachbar: Dünne Fenstersprossen vor hellem Himmel wären gepunktet. Schrift und Muster auf Flächen bleiben scharf.
 */
export const STEEP_RIM = 2.5;

/**
 * Was der Verlauf im Stand tut, solange Licht blendet: `lang` wie sonst, dann hinkt das Bild der Helligkeit nach. `kurz` hält nur so viele Bilder wie in Bewegung.
 * `folgt` bleibt lang und scharf, rückt aber je Bild auf die mittlere Helligkeit des kurzen Verlaufs. Zum Vergleich in der Adresse: `verlauf=`.
 */
export const HISTORY = ["lang", "kurz", "folgt"] as const;
export type History = (typeof HISTORY)[number];
/** Der Bruchteil von `maxAccumulation` sagt dem Programm, was gilt. Ein eigener Wert hieße ein Puffer mehr, und das Paket liest seine Werte vor jedem Bild neu. */
export const MARK: Record<History, number> = { lang: 0, kurz: 0.25, folgt: 0.5 };

/**
 * Gewicht je Punkt im inneren und im äußeren Ring, wenn der lange Verlauf dem kurzen folgt. Innen wiegt dreimal so viel: Bei gleichem Gewicht kippt das Mittel für
 * Muster von drei Bildpunkten ins Negative, und die Korrektur verstärkt sie von Bild zu Bild, bis das Bild voller Streifen steht (fsrStill.test.ts).
 */
export const FOLLOW = { inner: 0.1875, outer: 0.0625 };

/** Ab so vielen Bildern Verlauf beginnt das Neue, ab dem zweiten Wert gilt es ganz. Vorher zählt jedes Bild, sonst wären frei gewordene Stellen kurz gezackt. */
const SETTLED = [8, 20];

const EDITS: [was: string, now: string][] = [
  // Im Stand zählt jeder Messpunkt für sich nach seinem Abstand (`near`). Das hochgerechnete Bild des Pakets mischt die Nachbarn nach Bildpunkten der
  // Innenauflösung hinein und verschiebt so jede Kante ein wenig, je nach Lage des Bildpunkts anders.
  ["var weightSum = 0.0;", `var weightSum = 0.0;
    let ratio = C.displaySize * C.renderSizeInv;
    let offX = (srcPos.x - vec3f(vec3i(baseTexel.x) + vec3i(-1, 0, 1))) * ratio.x;
    let offY = (srcPos.y - vec3f(vec3i(baseTexel.y) + vec3i(-1, 0, 1))) * ratio.y;
    let steep = mix(${STEEP}.0, ${STEEP_RIM}, depthStep * clamp((ratio.x - 1.0) * 2.0, 0.0, 1.0));
    let nearX = exp(-steep * offX * offX); let nearY = exp(-steep * offY * offY);
    var near = vec4f(0.0);`],
  ["colorSum += c * w;", "colorSum += c * w;\n            near += vec4f(c, 1.0) * (nearX[x + 1] * nearY[y + 1]);"],
  // Der kurze Verlauf (`quick`) liegt in den Kanälen, die das Paket nur mit `lockThinFeatures` braucht. Dort steht, was es selbst zeigen würde.
  ["textureStore(locksOut, gid.xy, rn16(vec4f(0.0, 0.0, 0.0, currentAlpha)));", "textureStore(locksOut, gid.xy, rn16(vec4f(current, currentAlpha)));"],
  ["textureStore(locksOut, gid.xy, rn16(vec4f(lockLife, lockedLuma, shadingChange, resultAlpha)));", `let quickHeld = yCoCgToRgb(clipToAABB(mean, sqrt(variance) * CLIP_GAMMA * (1.0 + STILL_CLAMP_RELAX * still) + stroke, rgbToYCoCg(lockPrev.rgb)));
    let quick = select(result, mix(quickHeld, upsampled, 1.0 / C.maxAccumulation), settled > 0.0);
    textureStore(locksOut, gid.xy, rn16(vec4f(quick, resultAlpha)));`],
  // `still`: 1, wo sich nichts bewegt, nichts frei wurde und kein Licht wechselt. Nur dort wächst der Verlauf über den des Pakets hinaus. `settled`:
  // Er ist so lang, dass nur noch die nächsten Messpunkte zählen dürfen. In Bewegung bleibt beides 0, dort sammelt FSR wie bisher.
  ["let stillRelax = STILL_CLAMP_RELAX *", `let still = (1.0 - smoothstep(STILL_MOTION_LO, STILL_MOTION_HI, motionTexels)) * (1.0 - disocclusion) * (1.0 - shadingChange) * (1.0 - reactivity);
    var settled = still * smoothstep(${SETTLED[0]}.0, ${SETTLED[1]}.0, sampleCount);
    var stroke = 0.0;
    // Blendet gerade Licht (MARK)? Sonst sind beide 0, und alles rechnet wie ohne sie.
    let mark = fract(C.maxAccumulation);
    let lit = step(0.4, mark); let short = step(0.1, mark) - lit;
    if (still > 0.0 && sampleCount > C.maxAccumulation - 0.5) {
        // Wechselt nur die Farbe (Licht, Glut, Verwandlung), hinge der lange Verlauf nach. Deshalb läuft der kurze des Pakets mit. Weichen beide im Mittel der
        // Umgebung voneinander ab (DRIFT) oder der kurze vom neuen Bild (NOW), gilt der kurze. Reine Schärfe ändert das Mittel nicht. Was zu viel ist, hängt am
        // Kontrast im langen Verlauf samt der Mitte: Nur dort steht ein dünner Strich (Schrift) sicher, den kurzen Verlauf trifft er mal und mal nicht.
        const DRIFT_FLOOR : f32 = 0.02;
        const DRIFT_SPREAD : f32 = 0.3;
        const NOW_FLOOR : f32 = 0.06;
        const NOW_SPREAD : f32 = 1.0;
        // Ein heller Strich am Umriss, den gerade kein Messpunkt trifft, weicht um die Hälfte des Kontrasts ab. Sonst begänne er immer wieder neu und bekäme Löcher.
        let nowRange = mix(0.25, 0.5, depthStep);
        const DRIFT_FULL : f32 = 2.0;
        // So viele Bilder Verlauf bleiben nach einem Wechsel. Weniger als beim Paket (8), das holt die Zeit bis zum Erkennen wieder auf.
        const DRIFT_KEEP : f32 = 4.0;
        var slowSum = vec3f(0.0); var quickSum = vec3f(0.0); var lag = vec3f(0.0); var low = vec3f(1.0e5); var high = vec3f(-1.0e5); var youngest = 1.0e5;
        // Zwei Ringe zu vier Punkten. Der innere liest die Mitte mit, sonst setzen sich Nachbarn abwechselnd zurück und das Bild bekommt ein Webmuster.
        for (var i = 0; i < 8; i++) {
            let at = prevUV + (vec2f(vec2i(i & 1, (i >> 1) & 1)) * 2.0 - 1.0) * select(0.5, 1.5, i < 4) * C.displaySizeInv;
            let slowTap = textureSampleLevel(historyIn, linearSampler, at, 0.0);
            slowSum += slowTap.rgb;
            if (i < 4) { low = min(low, slowTap.rgb); high = max(high, slowTap.rgb); youngest = min(youngest, slowTap.a * C.maxAccumulation); }
            let quickTap = textureSampleLevel(locksIn, linearSampler, at, 0.0).rgb;
            quickSum += quickTap;
            lag += (quickTap - slowTap.rgb) * select(${FOLLOW.inner}, ${FOLLOW.outer}, i < 4);
        }
        let slowLow = slowSum * 0.125; let quickLow = quickSum * 0.125; let range = max(high, history.rgb) - min(low, history.rgb);
        let bright = max(max(slowLow.r, max(slowLow.g, slowLow.b)), max(quickLow.r, max(quickLow.g, quickLow.b))) + 1.0e-4;
        let off = abs(quickLow - slowLow) / (DRIFT_FLOOR * bright + DRIFT_SPREAD * range);
        let offNow = abs(rgbToYCoCg(quickLow) - mean) / (NOW_FLOOR * bright + NOW_SPREAD * max(sqrt(variance.x), nowRange * max(range.r, max(range.g, range.b))));
        let changed = smoothstep(1.0, DRIFT_FULL, max(max(off.r, max(off.g, off.b)), max(offNow.x, max(offNow.y, offNow.z))));
        // Ein einzelner Punkt mit alter Farbe zählt oben zum Kontrast und löst selbst nie aus. Haben seine Nachbarn gerade neu begonnen, hält er sich an sie.
        let held = clamp(history.rgb, min(low, lockPrev.rgb), max(high, lockPrev.rgb));
        history = vec4f(mix(mix(held, history.rgb, smoothstep(${SETTLED[0]}.0, ${SETTLED[1]}.0, youngest)), lockPrev.rgb, changed), history.a);
        history = vec4f(history.rgb + lag * lit * (1.0 - changed), history.a);
        sampleCount = mix(sampleCount, min(sampleCount, DRIFT_KEEP), changed);
        settled *= 1.0 - changed;
        // Trifft kein Messpunkt einen dünnen Strich, schnitte die Begrenzung ihn sofort aus dem kurzen Verlauf, und das sähe wie ein Wechsel aus. Nicht neben
        // frisch begonnenen Nachbarn: Dort hielte der Spielraum die alte Farbe fest.
        const STROKE : f32 = 0.5;
        stroke = STROKE * settled * smoothstep(${SETTLED[0]}.0, ${SETTLED[1]}.0, youngest) * max(range.r, max(range.g, range.b));
    }
    // Trifft gerade kein Messpunkt den Strich, ist die Umgebung einfarbig und der erlaubte Bereich fast null. Das schnitte den Strich wieder weg.
    let stillRelax = STILL_CLAMP_RELAX * exp2(20.0 * settled) *`],
  ["let newCount = min(sampleCount + 1.0, C.maxAccumulation);", `let upsampled = current;
    current = mix(current, near.rgb / max(near.a, 1.0e-6), settled);
    // Im Mittel über alle Versätze 1, damit die Zählung weiter Bilder zählt
    let weight = max(near.a, 0.02) / min(1.0, PI / (steep * ratio.x * ratio.y));
    let maxCount = mix(C.maxAccumulation, ${STILL_FRAMES}.0, still * (1.0 - short));
    let newCount = min(sampleCount + mix(1.0, weight, settled), maxCount);`],
  ["let baseAlpha = clamp(confidence / newCount, 1.0 / C.maxAccumulation, 1.0);", "let baseAlpha = mix(clamp(confidence / newCount, 1.0 / C.maxAccumulation, 1.0), clamp(weight / max(newCount, 1.0e-3), 0.0, 1.0), settled);"],
  ["1.0 / (C.maxAccumulation * 2.0));", "(1.0 - settled) / (maxCount * 2.0));"],
  ["let alphaRelax = stillRelax / max(STILL_CLAMP_RELAX, 1.0e-6);", "let alphaRelax = min(1.0, stillRelax / STILL_CLAMP_RELAX);"],
];

/** Das geänderte Programm, `undefined`, wenn eine Stelle fehlt oder mehrfach vorkommt. */
export function sharpenStill(code: string): string | undefined {
  for (const [was, now] of [...EDITS, ...EDGE_EDITS]) {
    if (code.split(was).length !== 2) return undefined;
    code = code.replace(was, now);
  }
  return code;
}

const done = new WeakSet<GPUDevice>();
/** Vor dem ersten `fsr` aufrufen. Das Paket übersetzt je Grafikeinheit nur einmal, danach nimmt jede Kette dasselbe Programm. */
export function improveFsr(device: GPUDevice): void {
  if (done.has(device)) return;
  done.add(device);
  const make = device.createShaderModule.bind(device);
  device.createShaderModule = (descriptor) => {
    if (descriptor.label !== "upscale-accumulate") return make(descriptor);
    const code = sharpenStill(descriptor.code);
    if (!code) console.error("gfx.filter-changed: Das Programm von @pmndrs/upscaler hat sich geändert, im Stand fehlt feine Zeichnung, bewegte Umrisse sind treppig (fsrProgram.ts).");
    return make({ ...descriptor, code: code ?? descriptor.code });
  };
}
