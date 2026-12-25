// Dunkle Figuren in drei Stufen: fremd (0), angesprochen (1), gut bekannt (2). Der Stoff antwortet auf das Verhältnis des
// Lichts statt auf seine Stärke, wie ein Auge, das sich gewöhnt: In jedem Raum bleibt die Form lesbar und die Figur dunkel.
// Alle Stufen stecken in denselben Programmen. Je Netz gibt es nur, was die Figur gerade ist (`userData.figure`), wie die
// Stufen aussehen, steht in world3d/figurenlook/stufen.json und liegt hier in gemeinsamen Reglern.
import type { Camera, Object3D } from "three";
import { Color, Vector3, Vector4, type Node } from "three/webgpu";
import { cameraViewMatrix, If, luminance, mix, modelPosition, normalView, positionView, positionViewDirection, positionWorld, smoothstep, uniform, vec3, vec4 } from "three/tsl";
import type { LitFromBehind } from "./skipLamps.ts";
import type { F, V3 } from "./surface.ts";

export const STAGES = ["fremd", "angesprochen", "bekannt"] as const;
export type StageName = (typeof STAGES)[number];
const NUMBERS = ["smooth", "half", "curve", "hue", "fill", "rim", "rimSharp", "rimCap", "soul", "soulCap"] as const, COLORS = ["black", "cap"] as const;
export type StageLook = Record<(typeof NUMBERS)[number], number> & Record<(typeof COLORS)[number], string>;
/** Die Welle des Wandels läuft von den Augen über die Figur. */
export type WaveLook = { /** Breite des Übergangs, Anteil der Figurenhöhe */ soft: number; /** Licht an ihrer Vorderkante */ glow: number };

/** Was eine Figur gerade ist. Hängt als dasselbe Objekt an allen ihren Netzen. */
export type FigureNight = {
  /** 0 fremd, 1 angesprochen, 2 gut bekannt, dazwischen läuft der Wandel */ known: number;
  soul: Color; /** Augen in der Welt */ eyes: readonly [Vector3, Vector3]; /** Höhe in Metern */ height: number;
  /** Lichtsaum gegen den der Stufe: rgb mal seine Farbe, w mal seine Schärfe. Fehlt es, bleibt er unverändert. */ edge?: Vector4;
  /** Eigene Seelenfarbe: Sie behält ihren Ton gegen die Bildstimmung (soul.ts) */ hold?: boolean;
  /** Leuchtendes, das sie trägt */ carry?: { at: Vector3; color: Color };
};

type Frame = { object: Object3D | null; camera?: Camera | null };
const figureOf = (o: Object3D | null) => o?.userData.figure as FigureNight | undefined;
const knownOf = uniform(2).onObjectUpdate(({ object }: Frame) => figureOf(object)?.known ?? 2) as unknown as F;
const heightOf = uniform(1.7).onObjectUpdate(({ object }: Frame) => figureOf(object)?.height ?? 1.7) as unknown as F;
/** Rückwurf des Teils, trennt helle von dunklen Stoffen */
const toneOf = uniform(0.2).onObjectUpdate(({ object }: Frame) => (object?.userData.tone as number | undefined) ?? 0.2) as unknown as F;
const PLAIN = new Vector4(1, 1, 1, 1);
const edgeOf = uniform(PLAIN).onObjectUpdate(({ object }: Frame) => figureOf(object)?.edge ?? PLAIN) as unknown as Node<"vec4">;
const NONE = new Color(0), FAR = new Vector3(0, -999, 0);
const soulOf = uniform(new Color(0)).onObjectUpdate(({ object }: Frame) => figureOf(object)?.soul ?? NONE) as unknown as V3;
const eyes = [0, 1].map((i) => uniform(new Vector3()).onObjectUpdate(({ object, camera }: Frame, self: { value: Vector3 }) => {
  const at = figureOf(object)?.eyes[i];
  return at && camera ? self.value.copy(at).applyMatrix4(camera.matrixWorldInverse) : self.value.copy(FAR);
}) as unknown as V3);

/** 0: Lichtantwort wie immer (farbig), 1: dunkel mit Stufen. Gilt für alle Figuren. */
export const NIGHT_ON = uniform(0);
const wave = { soft: uniform(0.3), glow: uniform(0) };
const made = STAGES.map(() => ({
  ...(Object.fromEntries(NUMBERS.map((k) => [k, uniform(0)])) as unknown as Record<(typeof NUMBERS)[number], { value: number }>),
  ...(Object.fromEntries(COLORS.map((k) => [k, uniform(new Color(0))])) as unknown as Record<(typeof COLORS)[number], { value: Color }>),
}));

/** Stellt den Look aller Figuren ein, jederzeit und ohne neues Programm. */
export function setNightLook(stages: Record<StageName, StageLook>, to: WaveLook): void {
  STAGES.forEach((name, i) => {
    for (const k of NUMBERS) made[i]![k].value = stages[name][k];
    for (const k of COLORS) made[i]![k].value.set(stages[name][k]);
  });
  wave.soft.value = to.soft; wave.glow.value = to.glow;
}

/** Leuchtendes in der Hand (Kolben): Ort in der Welt und Farbe. Nur der neue Stoff liest es. */
const lampOf = (o: Object3D | null) => figureOf(o)?.carry;
export const CARRY = {
  color: uniform(new Color(0)).onObjectUpdate(({ object }: Frame) => lampOf(object)?.color ?? NONE) as unknown as V3,
  at: uniform(new Vector3()).onObjectUpdate(({ object, camera }: Frame, self: { value: Vector3 }) => { const lamp = lampOf(object); return lamp && camera ? self.value.copy(lamp.at).applyMatrix4(camera.matrixWorldInverse) : self.value.copy(FAR); }) as unknown as V3,
};
const holdOf = uniform(0).onObjectUpdate(({ object }: Frame) => (figureOf(object)?.hold ? 1 : 0)) as unknown as F;
/** Was der neue Stoff (fabricLight.ts) von der Figur braucht */
export const FIGURE = { hold: holdOf, height: heightOf, soul: soulOf, eyes, edge: edgeOf, waveGlow: wave.glow as unknown as F };
/** Welle des Wandels: je Bildpunkt ein eigener Stand, zuerst an den Augen, zuletzt an den Füßen */
export function passed(): { met: F; close: F } {
  const middle = eyes[0]!.add(eyes[1]!).mul(0.5) as V3, soft = wave.soft as unknown as F, far = positionView.distance(middle).div(heightOf.mul(1.1)).clamp(0, 1) as F;
  const at = (t: F) => smoothstep(0, 1, t.mul(soft.add(1)).sub(far).div(soft)).toVar() as unknown as F;
  return { met: at(knownOf.clamp(0, 1) as F), close: at(knownOf.sub(1).clamp(0, 1) as F) };
}

/** Größe des Lichtpunkts in Metern: hält die Stelle direkt am Auge weich. */
const SIZE = 0.05;
type Var = Node<"vec3"> & { assign(n: unknown): void; addAssign(n: unknown): void };
type Context = { outgoingLight: Var; irradiance: V3; reflectedLight: object };
type Direct = { lightDirection: V3; lightColor: V3; reflectedLight: object };
type Model = LitFromBehind & { start(b: unknown): void; direct(input: Direct, b: { context: Context }): void; finish(b: { context: Context }): void };

/** Weiche Obergrenze der Helligkeit, der Farbton bleibt. */
export const under = (light: V3, cap: F): V3 => light.mul(cap.div(luminance(light).add(cap).max(1e-4))) as V3;
/** Formlicht von links oben vor der Figur, im Blickraum. Es gibt es nicht als Lampe, ohne es wäre das Gesicht im Gegenlicht leer. */
const FROM = vec3(-0.6, 0.58, 0.55).normalize();

/** Hängt die Antwort an ein frisches Lichtmodell, vor `skipLamps`. `ao`: gemalte Verdeckung. `only`: nur für diese Netze, die anderen antworten in fabricLight.ts. */
export function answerDark(plain: object, ao: F, only?: Node<"bool">): void {
  const run = (rest: () => void) => { if (only) If(only, rest); else rest(); };
  const model = plain as Model, direct = model.direct.bind(model), finish = model.finish.bind(model), start = model.start.bind(model);
  // Die Lichtkante und die Gewöhnung an die Helligkeit leben auch von Lampen im Rücken der Fläche.
  model.litFromBehind = NIGHT_ON.greaterThan(0);
  let lit: Var, level: Var, rim: Var;
  model.start = (b) => { [lit, level, rim] = [0, 0, 0].map(() => vec3(0).toVar() as unknown as Var) as [Var, Var, Var]; start(b); };
  model.direct = (input, b) => {
    direct(input, b);
    run(() => add(input, b));
  };
  const add: Model["direct"] = (input, b) => {
    const { lightDirection, lightColor } = input, behind = smoothstep(-0.25, 0.55, lightDirection.dot(positionViewDirection).negate()) as F;
    rim.addAssign(lightColor.mul(behind).mul(normalView.dot(lightDirection).mul(0.65).add(0.35).clamp(0, 1)));
    // Der Glanz des Messgitters kommt auch hier an. Sein zerstreutes Licht steckt schon in `irradiance`.
    if (input.reflectedLight !== b.context.reflectedLight) return;
    lit.addAssign(lightColor.mul(normalView.dot(lightDirection).clamp(0, 1)));
    level.addAssign(lightColor.mul(0.35));
  };
  model.finish = (b) => {
    finish(b);
    run(() => respond(b));
  };
  const respond: Model["finish"] = (b) => {
    const { outgoingLight, irradiance } = b.context;
    // Welle: je Bildpunkt ein eigener Stand, zuerst an den Augen, zuletzt an den Füßen
    const middle = eyes[0]!.add(eyes[1]!).mul(0.5) as V3, soft = wave.soft as unknown as F, far = positionView.distance(middle).div(heightOf.mul(1.1)).clamp(0, 1) as F;
    const passed = (t: F) => smoothstep(0, 1, t.mul(soft.add(1)).sub(far).div(soft)).toVar() as unknown as F;
    const met = passed(knownOf.clamp(0, 1) as F), close = passed(knownOf.sub(1).clamp(0, 1) as F), [a, m, k] = made;
    const pick = (key: (typeof NUMBERS)[number]) => mix(mix(a![key] as unknown as F, m![key] as unknown as F, met), k![key] as unknown as F, close) as F;
    const color = (key: (typeof COLORS)[number]) => mix(mix(a![key] as unknown as V3, m![key] as unknown as V3, met), k![key] as unknown as V3, close) as V3;

    // Glatt: Statt der Falten gilt eine Walze um die Mitte der Figur. So bekommt die Gestalt Körper, ohne dass man Kleidung sieht.
    const smooth = pick("smooth").toVar() as unknown as F, out = positionWorld.sub(modelPosition).mul(vec3(1, 0, 1)), up = positionWorld.y.sub(modelPosition.y).div(heightOf) as F;
    const round = cameraViewMatrix.mul(vec4(out.div(heightOf.mul(0.16)).add(vec3(0, up.sub(0.72).mul(2.2), 0)), 0)).xyz.add(vec3(0, 0, 0.55)).normalize() as V3;
    const facing = mix(normalView.dot(FROM), round.dot(FROM), smooth).mul(0.5).add(0.5) as F, folds = mix(mix(0.35, 1, ao), 1, smooth) as F;
    const room = irradiance.add(lit) as V3, around = luminance(irradiance.add(level)).max(1e-3).toVar() as unknown as F;
    const relative = mix(luminance(room).div(around), 0.8, smooth) as F, tone = mix(0.2, toneOf, close) as F;
    const x = relative.mul(facing.mul(facing).add(0.35)).add(pick("fill").mul(facing.pow(3))).mul(tone).mul(folds).div(pick("half")).max(1e-4).pow(pick("curve")) as F;
    const shade = x.div(x.add(1)).toVar() as unknown as F, hue = mix(vec3(1), room.div(luminance(room).max(1e-4)), pick("hue").mul(shade)) as V3;
    const cloth = mix(color("black"), color("cap"), shade).mul(hue) as V3;

    const graze = normalView.dot(positionViewDirection).clamp(0, 1).oneMinus().toVar() as unknown as F;
    // Erst die Obergrenze, dann der Verlauf: Unter einer starken Lampe wird die Kante heller, aber nie breiter
    const edge = under((rim as unknown as V3).mul(pick("rim")) as V3, pick("rimCap")).mul(edgeOf.rgb).mul(graze.pow(pick("rimSharp").mul(edgeOf.w))).mul(folds) as V3;
    let near = vec3(0).x as F;
    for (const at of eyes) {
      const to = at.sub(positionView) as V3, d2 = to.dot(to) as F;
      near = near.add(normalView.dot(to.div(d2.max(1e-6).sqrt())).mul(0.75).add(0.25).clamp(0, 1).mul(SIZE * SIZE).div(d2.add(SIZE * SIZE))) as F;
    }
    const soul = under(soulOf.mul(near).mul(pick("soul")).mul(folds) as V3, pick("soulCap"));
    // Vorderkante der Welle: am Rand der Figur am hellsten, auf der Fläche nur ein Hauch
    const front = met.mul(met.oneMinus()).add(close.mul(close.oneMinus())).mul(4).mul(wave.glow as unknown as F).mul(graze.pow(2).add(0.08)) as F;
    outgoingLight.assign(mix(outgoingLight, cloth.add(edge).add(soul).add(soulOf.mul(front)), NIGHT_ON));
  };
}
