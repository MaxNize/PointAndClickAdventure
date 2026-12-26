// Umrisse bewegter Figuren im Sammelprogramm von `@pmndrs/upscaler`, eingesetzt von fsrProgram.ts. Ohne das hier sind sie treppig, im Stand glatt:
// - Die Begrenzung auf die Nachbarn schneidet den geglätteten Rand aus dem Verlauf. Ihre Grenze ist je Bildpunkt der Innenauflösung eine andere.
//   Schon ein einziges Bild Bewegung macht aus einem glatten Umriss einen stufigen. Nur mit dem Verlauf, ohne Begrenzung, bliebe er glatt.
// - Hinter der Figur gibt es keinen Verlauf. Dort steht das neue Bild allein, mit den Stufen der Innenauflösung.
// - Was an Wellen bleibt, kommt aus wenigen Bildern Verlauf (8), im Stand sind es 32.
// Alles hier gilt nur in Bewegung oder ohne Verlauf. Ruhige Bildteile rechnen wie zuvor.

/** Ab so vielen Bildpunkten der Innenauflösung Bewegung je Bild beginnt die weitere Grenze, ab dem zweiten Wert gilt sie ganz */
const MOVES = [0.3, 1];
/** So viele Meter Tiefe zwischen Nachbarn machen einen Umriss, ganz sicher ab dem zweiten Wert */
const RIM = [0.04, 0.08];
/** Abstand der Griffe längs der Kante im Verlauf, in Bildpunkten der Ausgabe. Das Ergebnis geht ins nächste Bild ein, deshalb genügen vier. */
const REACH = 2;
/** So viele Bilder Verlauf braucht es, bis das neue Bild nicht mehr selbst geglättet wird */
const BARE = [1, 5];

/** Richtung längs der Kante aus dem Tensor (x², y², xy) der Helligkeitsstufen, in z, wie eindeutig sie ist (0 bis 1) */
const HELPERS = `fn alongEdge(tensor : vec3f) -> vec3f {
    let spread = vec2f(tensor.x - tensor.y, 2.0 * tensor.z);
    let turn = 0.5 * atan2(spread.y, spread.x);
    return vec3f(-sin(turn), cos(turn), length(spread) / max(tensor.x + tensor.y, 1.0e-12));
}
// Stufen in x und y zwischen vier Nachbarn
fn stepsOf(a : f32, b : f32, c : f32, d : f32) -> vec3f {
    let g = vec2f(b + d - a - c, c + d - a - b);
    return vec3f(g * g, g.x * g.y);
}
`;

/** Verlauf am bewegten Umriss längs der Kante glätten. Quer dazu bleibt er scharf, an Ecken und in Mustern ohne klare Richtung unverändert. */
const SMOOTH_HISTORY = `let speed = length(motion * C.renderSize);
    let rim = depthStep * smoothstep(0.5, 1.5, speed) * (1.0 - reactivity);
    if (rim > 0.0) {
        var tones : array<f32, 9>;
        for (var i = 0; i < 9; i++) {
            tones[i] = luma(textureSampleLevel(historyIn, linearSampler, prevUV + (vec2f(vec2i(i % 3, i / 3)) - 1.0) * ${REACH}.0 * C.displaySizeInv, 0.0).rgb);
        }
        var tensor = vec3f(0.0);
        for (var i = 0; i < 4; i++) { let k = (i >> 1) * 3 + (i & 1); tensor += stepsOf(tones[k], tones[k + 1], tones[k + 3], tones[k + 4]); }
        let edge = alongEdge(tensor);
        let way = edge.xy * ${REACH}.0 * C.displaySizeInv;
        var sum = history.rgb * 0.3;
        for (var i = 0; i < 4; i++) {
            let side = f32(i - 2 + (i >> 1)); // -2, -1, 1, 2
            sum += textureSampleLevel(historyIn, linearSampler, prevUV + side * way, 0.0).rgb * select(0.11, 0.24, abs(side) < 1.5);
        }
        history = vec4f(mix(history.rgb, sum, rim * smoothstep(0.5, 0.85, edge.z)), history.a);
    }`;

/** Am bewegten Umriss darf der Verlauf alles sein, was es unter den Nachbarn gibt, nicht nur, was nah am Mittel liegt */
const WIDER_BOX = `let outline = depthStep * smoothstep(${MOVES[0]}, ${MOVES[1]}.0, speed) * (1.0 - disocclusion) * (1.0 - reactivity) * clamp(sampleCount * 0.5, 0.0, 1.0);
    let clippedYcc = mix(clipToAABB(mean, extents, historyYcc), clamp(historyYcc, boxMin, boxMax), outline);`;

/** Ohne Verlauf das neue Bild längs der Kante glätten */
const SMOOTH_NEW = `let bare = max(1.0 - smoothstep(${BARE[0]}.0, ${BARE[1]}.0, sampleCount), max(disocclusion, reactivity)) * (1.0 - still);
    if (bare > 0.0) {
        let corner = vec2i(floor(srcPos)) - 1;
        var tones : array<f32, 16>; var brightest = 0.0;
        for (var i = 0; i < 16; i++) {
            tones[i] = luma(tonemapInvertible(textureLoad(inputColor, clamp(corner + vec2i(i & 3, i >> 2), vec2i(0), maxCoord), 0).rgb * exposure));
            brightest = max(brightest, tones[i]);
        }
        var tensor = vec3f(0.0);
        for (var i = 0; i < 9; i++) {
            let cell = vec2i(i % 3, i / 3); let k = cell.y * 4 + cell.x;
            let away = vec2f(cell + corner) + 0.5 - srcPos;
            tensor += stepsOf(tones[k], tones[k + 1], tones[k + 4], tones[k + 5]) * exp(-0.5 * dot(away, away));
        }
        let edge = alongEdge(tensor);
        let clear = smoothstep(0.3, 0.7, edge.z) * smoothstep(0.1, 0.3, sqrt(tensor.x + tensor.y) / (brightest + 1.0e-4));
        var sum = vec3f(0.0); var total = 0.0;
        for (var i = -2; i <= 2; i++) {
            let at = srcPos + edge.xy * f32(i); let first = vec2i(floor(at)); let part = at - floor(at);
            let weight = exp(-0.3 * f32(i * i));
            for (var j = 0; j < 4; j++) {
                let o = vec2i(j & 1, j >> 1); let share = mix(1.0 - part, part, vec2f(o));
                sum += tonemapInvertible(textureLoad(inputColor, clamp(first + o, vec2i(0), maxCoord), 0).rgb * exposure) * (share.x * share.y * weight);
            }
            total += weight;
        }
        current = mix(current, sum / total, bare * clear);
    }`;

const before = (line: string, code: string): [was: string, now: string] => [line, `${code}\n    ${line}`];

export const EDGE_EDITS: [was: string, now: string][] = [
  // Auch fsrProgram.ts liest `depthStep`: Im Stand zählen an Umrissen mehr Messpunkte.
  before("var colorSum = vec3f(0.0);", `let depthStep = smoothstep(${RIM[0]}, ${RIM[1]}, textureLoad(dilatedMotion, renderCoord, 0).z);`),
  ["fn clipToAABB(", `${HELPERS}\nfn clipToAABB(`],
  before("//* History Exposure Delta (FSR3's DeltaPreExposure)", SMOOTH_HISTORY),
  ["let clippedYcc = clipToAABB(mean, extents, historyYcc);", WIDER_BOX],
  before("let result = mix(rectifiedHistory, current, alpha);", SMOOTH_NEW),
];
