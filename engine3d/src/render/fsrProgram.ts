// Das Sammelprogramm von `@pmndrs/upscaler` mittelt den Verlauf falsch, sobald er voll ist: Jedes neue Bild zählt dann gleich viel, egal wie weit sein
// Messpunkt vom Bildpunkt entfernt liegt. Im Stand kommt so nie mehr Zeichnung heraus als in der Innenauflösung, und weil der Verlauf kürzer ist als die
// Folge der Versätze, fehlen dünne Striche mal hier, mal dort. Hier wird das Programm vor dem Übersetzen geändert (bewegte Umrisse: fsrEdges.ts), alles andere am Paket bleibt.
// Passt eine Stelle nicht mehr (anderer Stand des Pakets), läuft das unveränderte Programm, und fsrProgram.test.ts schlägt an.

import { EDGE_EDITS } from "./fsrEdges.ts";

/** Länge des Verlaufs im Stand, in Bildern. Etwas mehr als eine Runde der Versätze (25 bei 0,57), sonst schwankt das Bild mit ihr. */
const STILL_FRAMES = 32;
/** Wie schnell das Gewicht mit dem Abstand in Bildpunkten der Ausgabe fällt. Höher ist schärfer, aber es zählen weniger Bilder. */
const STEEP = 5;

/** Ab so vielen Bildern Verlauf beginnt das Neue, ab dem zweiten Wert gilt es ganz. Vorher zählt jedes Bild, sonst wären frei gewordene Stellen kurz gezackt. */
const SETTLED = [8, 20];

const EDITS: [was: string, now: string][] = [
  // Der kurze Verlauf (`quick`) liegt in den Kanälen, die das Paket nur mit `lockThinFeatures` braucht. Dort steht, was es selbst zeigen würde.
  ["textureStore(locksOut, gid.xy, rn16(vec4f(0.0, 0.0, 0.0, currentAlpha)));", "textureStore(locksOut, gid.xy, rn16(vec4f(current, currentAlpha)));"],
  ["textureStore(locksOut, gid.xy, rn16(vec4f(lockLife, lockedLuma, shadingChange, resultAlpha)));", `let quickHeld = yCoCgToRgb(clipToAABB(mean, sqrt(variance) * CLIP_GAMMA * (1.0 + STILL_CLAMP_RELAX * still) + stroke, rgbToYCoCg(lockPrev.rgb)));
    let quick = select(result, mix(quickHeld, current, 1.0 / C.maxAccumulation), settled > 0.0);
    textureStore(locksOut, gid.xy, rn16(vec4f(quick, resultAlpha)));`],
  // `still`: 1, wo sich nichts bewegt, nichts frei wurde und kein Licht wechselt. Nur dort wächst der Verlauf über den des Pakets hinaus. `settled`:
  // Er ist so lang, dass nur noch die nächsten Messpunkte zählen dürfen. In Bewegung bleibt beides 0, dort sammelt FSR wie bisher.
  ["let stillRelax = STILL_CLAMP_RELAX *", `let still = (1.0 - smoothstep(STILL_MOTION_LO, STILL_MOTION_HI, motionTexels)) * (1.0 - disocclusion) * (1.0 - shadingChange) * (1.0 - reactivity);
    var settled = still * smoothstep(${SETTLED[0]}.0, ${SETTLED[1]}.0, sampleCount);
    var stroke = 0.0;
    if (still > 0.0 && sampleCount > C.maxAccumulation - 0.5) {
        // Wechselt nur die Farbe (Licht, Glut, Verwandlung), hinge der lange Verlauf nach. Deshalb läuft der kurze des Pakets mit. Weichen beide im Mittel der
        // Umgebung voneinander ab (DRIFT) oder der kurze vom neuen Bild (NOW), gilt der kurze. Reine Schärfe ändert das Mittel nicht. Was zu viel ist, hängt am
        // Kontrast im langen Verlauf samt der Mitte: Nur dort steht ein dünner Strich (Schrift) sicher, den kurzen Verlauf trifft er mal und mal nicht.
        const DRIFT_FLOOR : f32 = 0.02;
        const DRIFT_SPREAD : f32 = 0.3;
        const NOW_FLOOR : f32 = 0.06;
        const NOW_SPREAD : f32 = 1.0;
        const NOW_RANGE : f32 = 0.25;
        const DRIFT_FULL : f32 = 2.0;
        // So viele Bilder Verlauf bleiben nach einem Wechsel. Weniger als beim Paket (8), das holt die Zeit bis zum Erkennen wieder auf.
        const DRIFT_KEEP : f32 = 4.0;
        var slowSum = vec3f(0.0); var quickSum = vec3f(0.0); var low = vec3f(1.0e5); var high = vec3f(-1.0e5); var youngest = 1.0e5;
        // Zwei Ringe zu vier Punkten. Der innere liest die Mitte mit, sonst setzen sich Nachbarn abwechselnd zurück und das Bild bekommt ein Webmuster.
        for (var i = 0; i < 8; i++) {
            let at = prevUV + (vec2f(vec2i(i & 1, (i >> 1) & 1)) * 2.0 - 1.0) * select(0.5, 1.5, i < 4) * C.displaySizeInv;
            let slowTap = textureSampleLevel(historyIn, linearSampler, at, 0.0);
            slowSum += slowTap.rgb;
            if (i < 4) { low = min(low, slowTap.rgb); high = max(high, slowTap.rgb); youngest = min(youngest, slowTap.a * C.maxAccumulation); }
            quickSum += textureSampleLevel(locksIn, linearSampler, at, 0.0).rgb;
        }
        let slowLow = slowSum * 0.125; let quickLow = quickSum * 0.125; let range = max(high, history.rgb) - min(low, history.rgb);
        let bright = max(max(slowLow.r, max(slowLow.g, slowLow.b)), max(quickLow.r, max(quickLow.g, quickLow.b))) + 1.0e-4;
        let off = abs(quickLow - slowLow) / (DRIFT_FLOOR * bright + DRIFT_SPREAD * range);
        let offNow = abs(rgbToYCoCg(quickLow) - mean) / (NOW_FLOOR * bright + NOW_SPREAD * max(sqrt(variance.x), NOW_RANGE * max(range.r, max(range.g, range.b))));
        let changed = smoothstep(1.0, DRIFT_FULL, max(max(off.r, max(off.g, off.b)), max(offNow.x, max(offNow.y, offNow.z))));
        // Ein einzelner Punkt mit alter Farbe zählt oben zum Kontrast und löst selbst nie aus. Haben seine Nachbarn gerade neu begonnen, hält er sich an sie.
        let held = clamp(history.rgb, min(low, lockPrev.rgb), max(high, lockPrev.rgb));
        history = vec4f(mix(mix(held, history.rgb, smoothstep(${SETTLED[0]}.0, ${SETTLED[1]}.0, youngest)), lockPrev.rgb, changed), history.a);
        sampleCount = mix(sampleCount, min(sampleCount, DRIFT_KEEP), changed);
        settled *= 1.0 - changed;
        // Trifft kein Messpunkt einen dünnen Strich, schnitte die Begrenzung ihn sofort aus dem kurzen Verlauf, und das sähe wie ein Wechsel aus. Nicht neben
        // frisch begonnenen Nachbarn: Dort hielte der Spielraum die alte Farbe fest.
        const STROKE : f32 = 0.5;
        stroke = STROKE * settled * smoothstep(${SETTLED[0]}.0, ${SETTLED[1]}.0, youngest) * max(range.r, max(range.g, range.b));
    }
    // Trifft gerade kein Messpunkt den Strich, ist die Umgebung einfarbig und der erlaubte Bereich fast null. Das schnitte den Strich wieder weg.
    let stillRelax = STILL_CLAMP_RELAX * exp2(20.0 * settled) *`],
  ["let newCount = min(sampleCount + 1.0, C.maxAccumulation);", `let ratio = C.displaySize * C.renderSizeInv;
    let away = (srcPos - vec2f(baseTexel)) * ratio;
    // Im Mittel über alle Versätze 1, damit die Zählung weiter Bilder zählt
    let weight = max(exp(-${STEEP}.0 * dot(away, away)), 0.02) / min(1.0, PI / (${STEEP}.0 * ratio.x * ratio.y));
    let maxCount = mix(C.maxAccumulation, ${STILL_FRAMES}.0, still);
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
