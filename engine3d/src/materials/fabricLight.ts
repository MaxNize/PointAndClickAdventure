// Lichtantwort der neuen dunklen Figur (Netze mit Stofffamilie). Anders als night.ts rechnet sie mit der echten Stärke, Richtung und
// Farbe des Raumlichts: dunkler Stoff in diesem Licht, nur sanft an die Helligkeit des Raums gewöhnt. Was Haut, Haar, Tuch,
// Leder und Metall unterscheidet, steht in den Reglern je Netz (fabrics.ts).
import type { Node } from "three/webgpu";
import { cameraViewMatrix, If, float, luminance, mix, modelPosition, normalView, positionView, positionViewDirection, positionWorld, smoothstep, tangentView, vec3, vec4 } from "three/tsl";
import { FABRIC, LIGHT, STAGE, WEARS } from "./fabrics.ts";
import { CARRY, FIGURE, NIGHT_ON, passed, under } from "./night.ts";
import type { LitFromBehind } from "./skipLamps.ts";
import { SOUL_HOLD } from "./soul.ts";
import type { F, V3 } from "./surface.ts";

type Var = Node<"vec3"> & { assign(n: unknown): void; addAssign(n: unknown): void };
type Lights = { directSpecular: Var; indirectSpecular: Var };
type Context = { outgoingLight: Var; irradiance: V3; reflectedLight: Lights };
type Direct = { lightDirection: V3; lightColor: V3; reflectedLight: object };
type Model = LitFromBehind & { start(b: unknown): void; direct(input: Direct, b: { context: Context }): void; finish(b: { context: Context }): void };

/** `ao`: gemalte Verdeckung. `color`: Farbe der Fläche. `tint`: Haarfarbe, gleich hell wie Weiß, für Glanzband und Gegenlicht. `strand`: Haar, Verschiebung des Glanzbands je Strähne (−1 bis 1). `open`: 0 an der Wurzel, 1 an der Spitze */
export type Weave = { ao: F; color?: V3; tint?: V3; strand?: F; open?: F; /** Haar: Anteil der Lichtkante, je Strähne verschieden */ stray?: F; /** Haar: helle Strähnen, Faktor auf das Glanzband */ streak?: F };

/** Größe des Scheins um das Auge und um Leuchtendes in der Hand, in Metern. Dessen Schein endet nach `END` ganz. */
const EYE = 0.024, EYE_WIDE = 0.034, HAND = 0.075, END = 0.24, FROM = vec3(-0.5, 0.62, 0.6).normalize();
/** Raumlicht mit weniger Farbe bei gleicher Helligkeit */
export const calmed = (light: V3, share: F): V3 => mix(light, vec3(light.dot(vec3(0.2126, 0.7152, 0.0722)) as F), share) as V3;
/** Raumlicht, wie es dieser Stoff sieht. Was seinen Ton behält, behält ihn auch gegen die Bildstimmung. */
const seen = (light: V3): V3 => calmed(light, FABRIC.calm).mul(mix(vec3(1), SOUL_HOLD, FABRIC.calm)) as V3;
const square = (x: F): F => x.mul(x) as F;
/** Schein eines Lichtpunkts auf der Fläche, eng um ihn herum. `front`: wie viel davon nur zugewandte Flächen bekommen */
const glowAt = (at: V3, size: F, front: F): F => {
  const to = at.sub(positionView) as V3, d2 = to.dot(to) as F, area = square(size), fall = area.div(d2.add(area)) as F;
  return normalView.dot(to.div(d2.max(1e-6).sqrt())).mul(front).add(front.oneMinus()).clamp(0, 1).mul(square(fall)) as F;
};
/** Schein der Augen: Mit `wide` reicht er weiter und fällt dafür nur auf zugewandte Flächen. */
const eyeGlow = (at: V3): F => glowAt(at, mix(EYE, EYE_WIDE, FABRIC.wide) as F, mix(0.7, 0.92, FABRIC.wide) as F);

/** Glanz quer zur Strähne nach Kajiya und Kay: ein schmales Band vom Licht, ein breites, das durch das Haar gegangen ist. `loose`: Je Strähne sitzt es an anderer Stelle und läuft weicher aus. */
function strandGloss(light: V3, shift: F, loose: F): { sharp: F; wide: F } {
  const half = light.add(positionViewDirection).normalize() as V3, apart = loose.mul(2.4).add(1) as F, soft = loose.add(1) as F;
  const band = (move: F, power: F): F => {
    const t = tangentView.add(normalView.mul(move)).normalize().dot(half) as F;
    return smoothstep(-1, 0, t).mul(t.mul(t).oneMinus().max(1e-4).sqrt().pow(power)) as F;
  };
  return { sharp: band(shift.mul(0.06).mul(apart).add(0.09) as F, float(170).div(soft) as F), wide: band(shift.mul(0.09).mul(apart).sub(0.13) as F, float(40) as F) };
}

/** Ab dieser Helligkeit wächst der Glanz im Haar kaum noch */
const DAZZLE = 9, /** So viel ihrer eigenen Farbe gibt eine blendende Lampe dem Silber zurück, das `calm` ihr nimmt */ WARMS = 0.45, /** Unter dieser Helligkeit gilt ein Raum als dunkel */ DUSK = 0.5;
/** Anteil, der von einer Lampe dieser Helligkeit im Glanzband ankommt. Dicht an der Lampe wäre sonst das ganze Haar heller als sein hellster Ton, und Band und dunkle Strähnen liefen zu einer weißen Fläche zusammen. Nur für Haar mit klaren Bändern (`wear`). */
const tamed = (bright: F): F => mix(1, square(bright.div(DAZZLE) as F).add(1).inverseSqrt(), smoothstep(0, 0.2, FABRIC.wear)) as F;

/** Hebt das Glanzband im fast dunklen Raum, damit Silber im Mondlicht Silber bleibt und nicht schwarzgrau wird. In hellen Räumen 1. */
const silvered = (room: F): F => mix(1, float(DUSK).div(room).pow(0.8).clamp(1, 2.6), smoothstep(0, 0.2, FABRIC.wear)) as F;

/** Hängt die Antwort an ein frisches Lichtmodell, vor `skipLamps`. Gerechnet wird sie nur für Netze im neuen Stoff. */
export function answerFabric(plain: object, { ao, color = FABRIC.color, tint = FABRIC.sheen, strand, open, stray, streak }: Weave): void {
  const model = plain as Model, direct = model.direct.bind(model), finish = model.finish.bind(model), start = model.start.bind(model);
  model.litFromBehind = NIGHT_ON.greaterThan(0);
  let lit: Var, rim: Var, thru: Var, gloss: Var;
  model.start = (b) => { [lit, rim, thru, gloss] = [0, 0, 0, 0].map(() => vec3(0).toVar() as unknown as Var) as [Var, Var, Var, Var]; start(b); };
  model.direct = (input, b) => {
    direct(input, b);
    If(WEARS, () => add(input, b));
  };
  const add: Model["direct"] = (input, b) => {
    const { lightDirection: toward } = input, lightColor = seen(input.lightColor).toVar() as unknown as V3, slope = normalView.dot(toward).toVar() as unknown as F, against = positionViewDirection.dot(toward).negate().toVar() as unknown as F;
    const arrives = slope.add(FABRIC.soft).div(FABRIC.soft.add(1)).clamp(0, 1).toVar() as unknown as F;
    // Die Kante sitzt nur dort, wo dieses Licht wirklich hinfällt, und wächst, je weiter es von hinten kommt.
    rim.addAssign(lightColor.mul(smoothstep(-0.15, 0.4, slope)).mul(smoothstep(-0.35, 0.75, against)));
    thru.addAssign(lightColor.mul(against.clamp(0, 1).pow(4)).mul(smoothstep(-0.7, 0.2, slope)));
    if (strand) {
      const { sharp, wide } = strandGloss(toward, strand, FABRIC.wear), tame = tamed(luminance(lightColor) as F).toVar() as unknown as F;
      // Was die Lampe zu hell wäre, wird zu ihrer Farbe: So bleibt Silber an der Kerze Silber und wird warm statt weiß
      gloss.addAssign(mix(lightColor, input.lightColor, tame.oneMinus().mul(WARMS)).mul(tame).mul(arrives).mul(sharp.mul(0.5).add(wide.mul(tame).mul(0.035))));
    }
    // Der Glanz des Messgitters kommt auch hier an. Sein zerstreutes Licht steckt schon in `irradiance`.
    if (input.reflectedLight === b.context.reflectedLight) lit.addAssign(lightColor.mul(arrives).mul(arrives.mul(FABRIC.soft).add(FABRIC.soft.oneMinus())));
  };
  model.finish = (b) => {
    finish(b);
    If(WEARS, () => answer(b));
  };
  const answer: Model["finish"] = (b) => {
    const { outgoingLight, reflectedLight } = b.context, irradiance = seen(b.context.irradiance).toVar() as unknown as V3, { met, close } = passed(), [a, m, k] = STAGE;
    const pick = (key: "form" | "gloss" | "rim" | "soul" | "cap") => mix(mix(a![key], m![key], met), k![key], close) as F;
    const form = pick("form").toVar() as unknown as F, room = luminance(irradiance).max(1e-3).toVar() as unknown as F;
    const eye = LIGHT.exposure.mul(LIGHT.reference.div(room).pow(LIGHT.adapt)).toVar() as unknown as F;
    const graze = normalView.dot(positionViewDirection).clamp(0, 1).oneMinus().toVar() as unknown as F;
    const hollow = mix(1, square(ao), form) as F, crease = mix(1, mix(0.4, 1, ao), form) as F;

    // Fläche: zerstreutes Licht des Raums, Lampen und ein Hauch Formlicht
    const facing = normalView.dot(FROM).mul(0.5).add(0.5) as F, light = irradiance.mul(hollow).add((lit as unknown as V3).mul(crease)).add(irradiance.mul(square(facing)).mul(LIGHT.fill)).toVar() as unknown as V3;
    // Fremde haben keine Kleidung, nur Gestalt: eine Walze um die Mitte der Figur statt der Falten
    const { height } = FIGURE, out = positionWorld.sub(modelPosition).mul(vec3(1, 0, 1)), up = positionWorld.y.sub(modelPosition.y).div(height) as F;
    const round = cameraViewMatrix.mul(vec4(out.div(height.mul(0.16)).add(vec3(0, up.sub(0.72).mul(2.2), 0)), 0)).xyz.add(vec3(0, 0, 0.55)).normalize() as V3;
    const plainLight = irradiance.mul(square(round.dot(FROM).mul(0.5).add(0.5) as F).add(0.25)) as V3;
    const top = pick("cap").mul(FABRIC.bright).toVar() as unknown as F, flat = under(mix(vec3(0.34, 0.26, 0.275).mul(plainLight), color.mul(light).mul(FABRIC.metal.oneMinus()), form).mul(eye).div(Math.PI) as V3, top).toVar() as unknown as V3;
    // Mitteltöne fallen ins Dunkle, helle Stellen bleiben: So behält die Figur auch unter breitem Licht ihre Form
    const cloth = flat.mul(luminance(flat).div(top).clamp(1e-4, 1).pow(LIGHT.contrast.sub(1))) as V3;

    // Glanz: three rechnet ihn, die Familie bestimmt seine Stärke. In Vertiefungen gibt es nichts zu spiegeln.
    const mirrored = seen((reflectedLight.directSpecular as unknown as V3).add((reflectedLight.indirectSpecular as unknown as V3).mul(hollow)) as V3).mul(FABRIC.gloss) as V3;
    // Haar glänzt nur im Band quer zur Strähne. Der gewöhnliche Glanz läge flächig darauf und machte dunkles Haar blond.
    const shine = strand ? (gloss as unknown as V3).mul(tint).mul(FABRIC.gloss).mul(streak ?? 1).mul(open ? open.mul(0.6).add(0.4) : 1).mul(silvered(room)).add(mirrored.mul(0.06)) as V3 : mirrored;
    const flaum = (lit as unknown as V3).add(irradiance).mul(graze.pow(2.4)).mul(FABRIC.fuzz).mul(0.035).mul(FABRIC.sheen) as V3;
    const glossTop = LIGHT.glossCap.mul(strand ? FABRIC.bright.mul(0.4) : 1).toVar() as unknown as F, plainSheen = under(shine.add(flaum).mul(crease).mul(crease).mul(eye).mul(pick("gloss")) as V3, glossTop).toVar() as unknown as V3;
    // Viele Lampen ergäben im Haar zusammen ein flaches Grau. Mit `wear` fällt es dazwischen ins Dunkle, nur die Bänder bleiben hell.
    const sheen = strand ? plainSheen.mul(luminance(plainSheen).div(glossTop).clamp(1e-4, 1).pow(FABRIC.wear.mul(1.3))) as V3 : plainSheen;

    // Kante und durchscheinender Rand: nur aus wirklichem Gegenlicht, nie in der Tiefe unter Haar, Schirm oder Kragen
    const free = smoothstep(0.35, 0.85, ao).toVar() as unknown as F, sharp = graze.pow(FABRIC.rimSharp.mul(FIGURE.edge.w)) as F;
    const edge = under((rim as unknown as V3).mul(sharp).mul(FABRIC.rim).mul(mix(vec3(1), tint, 0.45)).add((thru as unknown as V3).mul(FABRIC.through).mul(mix(vec3(1), tint, 0.45)).mul(graze.pow(1.4))).mul(stray ?? 1).mul(free).mul(FIGURE.edge.rgb).mul(eye).mul(pick("rim")).mul(0.32) as V3, LIGHT.edgeCap);

    const soulColor = FIGURE.soul.mul(mix(vec3(1), SOUL_HOLD, FIGURE.hold)).toVar() as unknown as V3, soul = under(soulColor.mul(FIGURE.eyes.reduce((sum, at) => sum.add(eyeGlow(at)) as F, vec3(0).x as F)).mul(crease).mul(FABRIC.soul).mul(pick("soul")).mul(0.32) as V3, LIGHT.soulCap);
    const carried = under(CARRY.color.mul(glowAt(CARRY.at, float(HAND) as F, float(0.7) as F)).mul(smoothstep(END, END * 0.35, CARRY.at.distance(positionView))).mul(square(crease)).mul(LIGHT.carry).mul(pick("soul")).mul(graze.add(0.5)) as V3, LIGHT.glossCap);
    const front = met.mul(met.oneMinus()).add(close.mul(close.oneMinus())).mul(4).mul(FIGURE.waveGlow).mul(graze.pow(2).add(0.08)) as F;
    outgoingLight.assign(mix(outgoingLight, cloth.add(sheen).add(edge).add(soul).add(carried).add(soulColor.mul(front)), NIGHT_ON));
  };
}
