// Eine Figur zur Laufzeit: Clips überblenden, Blick, Griff, danach die Schwungketten. Läuft ohne Browser und unabhängig von
// der Bildrate. Angaben je Figur stehen in world3d/figuren/<id>.json. Anleitung: docs/figuren-bauen.md, „Laufzeit“.
import { AnimationMixer, LoopOnce, LoopRepeat, MathUtils, Quaternion, Vector3, type AnimationAction, type AnimationClip, type Object3D, type SkinnedMesh } from "three";
import { z } from "zod";
import { acquaintanceSchema } from "./nightLook.ts";
import { createFeet, type OnPlant } from "./feet.ts";
import { normalOf, ROLES } from "../../assets-src/kit/figur/limits.ts";
import { lookAngles, softLimit, solveTwoBone } from "./ik.ts";
import { wrapAngle } from "./follow.ts";
import { figureEffects } from "./schema.ts";
import { chainsOf } from "./figureChains.ts";
import { createFigureLiquids, type FigureLiquids } from "./figureLiquids.ts";
import type { Posture, Rest } from "./restPose.ts";
import { createSeating } from "./seating.ts";
import { createSprings, type Springs } from "./springs.ts";
import { trackFor } from "./clipTracks.ts";

const range = z.tuple([z.number().min(0), z.number().min(0)]), part = z.number().min(0).max(1);
export const figureSchema = z.strictObject({
  schemaVersion: z.literal(1), id: z.string().refine((id) => !normalOf(id), "Die Endung „-fein“ gehört der feinen Fassung einer Figur"),
  /** Danach richtet sich, wie viele Dreiecke sie haben darf (assets-src/kit/figur/limits.ts). Ohne Angabe `neben` */ role: z.enum(ROLES).optional(),
  /** Höhe mit Haar oder Mütze und größte Breite in Ruhe, in Metern. */ height: z.number().positive(), maxWidth: z.number().positive(),
  look: z.strictObject({ /** Grenzen in Grad. */ yaw: z.number(), pitch: z.number(), /** Zeit bis zum Ziel in Sekunden. */ seconds: z.number().positive(), share: z.record(z.string(), part) }),
  chains: z.array(z.strictObject({ name: z.string(), stiff: range, damping: z.number().min(0), air: z.number().min(0), weight: part, margin: z.number().min(0), bend: z.number().positive().max(90).optional(), rings: z.array(z.array(z.number().int())).optional(), seams: z.array(z.tuple([z.number().int(), z.number().int(), z.number().int()])).optional() })),
  capsules: z.array(z.strictObject({ from: z.string(), to: z.string(), radius: z.number().positive(), offset: z.tuple([z.number(), z.number(), z.number()]).optional(), only: z.string().optional() })),
  /** Mit dieser Hand greift sie: `reach`, Handfläche `anchor:griff-<seite>`. `l` liegt bei −X. */ reach: z.enum(["l", "r"]).default("r"),
  /** Seelenfarbe und wann Vita die Figur wie gut kennt (nightLook.ts) */ acquaintance: acquaintanceSchema.optional(),
  /** Länge in Sekunden von Clips, die nicht im Inhalt des Kerns stehen (tools/check/figureRules.ts) */ clips: z.record(z.string(), z.number().positive()).optional(),
  /** Mindestwert des Umrisstests je Ansicht (tools/check/silhouette.ts). */ silhouette: z.strictObject({ front: part, side: part, back: part }).optional(),
  /** So viele Sekunden zeigt der spiegelnde Boden ihren Kopf später, zum Becken hin immer weniger (lagPose.ts) */ mirrorDelay: z.number().min(0).max(0.5).optional(),
  ...figureEffects,
}).refine((f) => !f.mirrorDelay || !(f.acquaintance?.met || f.acquaintance?.known), "`mirrorDelay` geht nur bei Figuren, die man sofort kennt: Die Augenpunkte Fremder sind starr und blieben ohne Verzug");
export type FigureSpec = z.infer<typeof figureSchema>;

export type PlayOptions = { /** Überblendung in Sekunden. */ fade?: number; /** Einmal abspielen und auf dem letzten Bild bleiben. */ once?: boolean; /** Von vorn, auch wenn der Clip schon läuft. */ restart?: boolean; /** Beginn in Sekunden. */ from?: number; /** Beginnt auch dann bei `from`, wenn der Clip noch ausblendet. Sein Rest blendet daneben weiter aus. */ fresh?: boolean };
export type Playing = { clip: string; time: number };
export type CharacterRig = {
  readonly bones: ReadonlyMap<string, Object3D>;
  play(clip: string, options?: PlayOptions): void;
  /** Lauftempo in m/s. Setzt das Tempo von `walk` so, dass die Füße nicht rutschen. Unter vollem Tempo werden mit `plant` auch die Schritte kürzer. `turnLeft`: So weit dreht sich der Körper noch, in Bogenmaß. */
  setSpeed(metersPerSecond: number, turnLeft?: number): void;
  /** Blickziel in Weltmaßen, ohne Angabe geradeaus. */
  lookAt(target?: Vector3): void;
  /**
   * Spielt `reach` und führt die Greifhand (`reach` in den Angaben) zum Ort (Welt). Danach läuft der vorige Clip weiter. Liegt der Ort zu weit weg
   * oder seitlich hinter der Figur, streckt sie den Arm in seine Richtung. Ein anderer Clip bricht den Griff weich ab.
   */
  reach(target: Vector3): void;
  /** Sitzt ab dem nächsten Bild auf diesem Sitz unter ihrem Knoten, ohne Angabe steht sie (restPose.ts). Danach `settle`, damit der Stoff ruhig liegt. */
  rest(rest?: Rest, posture?: Posture): void;
  /** So viel tiefer als im Stehen ist ihr Kopf (m) */ readonly drop: number;
  readonly reaching: boolean;
  /** Laufender Clip und seine Stelle in Sekunden */
  readonly playing: Playing | undefined;
  /** Einmal je Bild, nachdem `root` an seinem Platz steht. */
  update(dt: number): void;
  /** Nach einem Ortswechsel oder dem Einblenden: Stoff hängt sofort ruhig. */
  settle(): void;
  /** Fuß setzt auf: aus `extras.steps` des Clips, mit `plant` auch bei eigenen Schritten. */
  onStep?: (foot: "l" | "r") => void;
  /** Sohle liegt nach der Luft ganz auf, nur mit `plant` (feet.ts) */
  onPlant?: OnPlant;
  readonly springs: Springs;
  readonly liquids: FigureLiquids;
  /** Fuß in der Luft, nur mit `plant` */
  readonly swinging: "l" | "r" | undefined;
  dispose(): void;
};

/** `plant`: Die Figur bewegt sich wirklich durch den Raum, aufgesetzte Füße bleiben in der Welt stehen (feet.ts). */
export type RigOptions = { plant?: boolean; /** „Bewegung verringern“, je Bild gefragt */ calm?: () => boolean };

/** Bereich, in den die Hand greift: Grad um y (nach außen positiv) und nach oben, Anteil der Armlänge */
const GRASP = { yaw: [-40, 75], pitch: [-70, 55], share: 0.94 } as const;
const RAD = Math.PI / 180, FADE = 0.18, X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0);
const bell = (t: number, [from, to]: readonly [number, number], length: number) => { const s = (v: number) => { const c = Math.min(1, Math.max(0, v)); return c * c * (3 - 2 * c); }; return s(t / from) * s((length - t) / (length - to)); };

export function createCharacterRig(root: Object3D, clips: readonly AnimationClip[], spec: FigureSpec, { plant = false, calm }: RigOptions = {}): CharacterRig {
  const bones = new Map<string, Object3D>(), named = new Map<string, Object3D>(), mixer = new AnimationMixer(root), actions = new Map<string, AnimationAction>();
  root.traverse((o) => {
    // three rechnet sonst bei jeder Drehung die Winkel (`rotation`) nach. An den Gelenken eines Rigs liest sie niemand, dort gilt nur `quaternion`
    if ((o as { isBone?: boolean }).isBone) { bones.set(o.name, o); (o.quaternion as unknown as { _onChange(callback: () => void): void })._onChange(() => {}); }
    named.set((o.userData.name as string | undefined) ?? o.name, o);
    // Die Hüllkugel gilt für die Bindehaltung. Erhobene Arme und Sprünge fielen am Bildrand sonst weg.
    if ((o as SkinnedMesh).isSkinnedMesh) o.frustumCulled = false;
  });
  const bone = (name: string) => { const b = bones.get(name); if (!b) throw new Error(`Figur ${spec.id}: kein Gelenk „${name}“`); return b; };
  const chains = chainsOf(spec, bones), springs = createSprings(chains, spec.capsules.map((c) => ({ from: bone(c.from), to: bone(c.to), radius: c.radius, only: c.only, offset: c.offset && new Vector3(...c.offset) })), root);

  const clipOf = (name: string) => { const c = clips.find((k) => k.name === name); if (!c) throw new Error(`Figur ${spec.id}: kein Clip „${name}“. Es gibt: ${clips.map((k) => k.name).join(", ")}`); return c; };
  for (const name of (spec.liquids ?? []).flatMap((l) => l.keepClips ?? [])) clipOf(name);
  const liquids = createFigureLiquids(root, spec.liquids, calm);
  const pose = [...bones.values()].map((b) => ({ b, q: b.quaternion.clone(), p: b.position.clone() }));
  const eye = named.get("anchor:blick") ?? bone("head"), palm = named.get(`anchor:griff-${spec.reach}`), arm = { upper: bone(`upperarm_${spec.reach}`), lower: bone(`forearm_${spec.reach}`), end: bone(`hand_${spec.reach}`), restPole: new Vector3(0, 0, -1) }, outward = spec.reach === "l" ? -1 : 1;
  if (palm) palm.userData.grip = true; // hier hält das Spiel, was sie nimmt (director/grab.ts)
  const seating = createSeating(root, bone, chains, springs, clips.find((c) => c.name === "idle")), feet = plant ? createFeet(root, bone) : undefined;
  if (feet) { feet.onStep = (foot) => rig.onStep?.(foot); feet.onPlant = (...planted) => rig.onPlant?.(...planted); }
  let current = "", turnLeft = 0, speed: number | undefined, before = "", target: Vector3 | undefined, grip: { at: Vector3; time: number; /** Anteil, sinkt beim Abbruch */ share: number; off?: boolean } | undefined;
  /** Gewicht je Clip: Der laufende steigt, alle anderen sinken gleich schnell. So springt auch ein abgebrochener Übergang nicht. */
  const weights = new Map<string, number>();
  let fading = FADE;
  /** Blick: Winkel und Geschwindigkeit, kritisch gedämpft und als Formel, deshalb gleich bei jeder Bildrate. */
  const gaze = [{ x: 0, v: 0 }, { x: 0, v: 0 }];
  const ease = (g: { x: number; v: number }, to: number, dt: number) => { const w = 4 / spec.look.seconds / 1.5, d = g.x - to, c = g.v + w * d, e = Math.exp(-w * dt); g.x = to + (d + c * dt) * e; g.v = (g.v - w * c * dt) * e; };
  const walkClip = clips.find((c) => c.name === "walk"), stride = (walkClip?.userData.stride as number | undefined) ?? 1;
  /** Anteil der vollen Schrittlänge beim jetzigen Tempo */
  const stretch = () => (plant && walkClip && speed !== undefined ? MathUtils.clamp(0.35 + (0.65 * speed * walkClip.duration) / stride, 0.35, 1.12) : 1);
  const pace = () => { const walk = actions.get("walk"); if (walk && walkClip && speed !== undefined) walk.setEffectiveTimeScale((speed * walkClip.duration) / stride / stretch()); };
  const shoulder = new Vector3(), aim = new Vector3();
  /** Ort, den der Arm wirklich erreicht, ohne sich zu verrenken */
  const within = (goal: Vector3): Vector3 => {
    const facing = root.getWorldQuaternion(new Quaternion()), length = (arm.lower.position.length() + arm.end.position.length() + (palm?.position.length() ?? 0)) * GRASP.share;
    arm.upper.getWorldPosition(shoulder);
    aim.copy(goal).sub(shoulder).applyQuaternion(facing.clone().invert());
    const flat = Math.hypot(aim.x, aim.z), yaw = Math.atan2(aim.x, aim.z) / RAD, pitch = Math.atan2(aim.y, flat) / RAD, far = Math.min(aim.length(), length);
    const y = MathUtils.clamp(yaw * outward, ...GRASP.yaw) * outward * RAD, p = MathUtils.clamp(pitch, ...GRASP.pitch) * RAD;
    return aim.set(Math.sin(y) * Math.cos(p), Math.sin(p), Math.cos(y) * Math.cos(p)).multiplyScalar(far).applyQuaternion(facing).add(shoulder);
  };

  /** Dreht Oberkörper und Kopf zum Blickziel */
  const gazeTo = (dt: number) => {
    const seated = seating.look, look = seated ?? spec.look, wanted = { yaw: 0, pitch: 0 };
    if (target) {
      const a = lookAngles(eye.getWorldPosition(new Vector3()), target, root.getWorldQuaternion(new Quaternion()));
      // Was hinter ihm liegt, sieht er nicht an: Kopf dreht bis zur Grenze und bleibt dort ruhig
      wanted.yaw = softLimit(seated ? wrapAngle(a.yaw - seated.aside * RAD) : a.yaw, look.yaw * RAD); wanted.pitch = softLimit(a.pitch, look.pitch * RAD);
    }
    ease(gaze[0], wanted.yaw, dt); ease(gaze[1], wanted.pitch, dt);
    if (Math.abs(gaze[0].x) + Math.abs(gaze[1].x) > 1e-5) for (const [name, share] of Object.entries(look.share)) {
      const b = bone(name), parent = b.parent!.getWorldQuaternion(new Quaternion()).premultiply(root.getWorldQuaternion(new Quaternion()).invert()), turn = new Quaternion().setFromAxisAngle(Y, gaze[0].x * share).multiply(new Quaternion().setFromAxisAngle(X, gaze[1].x * share));
      b.quaternion.premultiply(parent.clone().invert().multiply(turn).multiply(parent));
      b.updateWorldMatrix(false, true);
    }
  };

  const rig: CharacterRig = {
    bones, springs, liquids,
    get playing() { const time = actions.get(current)?.time; return time === undefined ? undefined : { clip: current, time }; },
    play(name, { fade = FADE, once = false, restart = false, from = 0, fresh } = {}) {
      if (name === current && !restart) return;
      const clip = clipOf(name);
      const action = trackFor({ mixer, actions, weights }, clip, fresh && name !== current);
      // Ist der Clip noch halb da, läuft er weiter, statt mitten im Übergang von vorn zu beginnen
      if (restart || !weights.get(name)) { action.reset(); action.time = from; }
      action.setLoop(once ? LoopOnce : LoopRepeat, once ? 1 : Infinity).play();
      action.clampWhenFinished = once;
      action.paused = false;
      if (fade > 0 && current && name !== current) { fading = fade; if (!weights.has(name)) weights.set(name, 0); }
      else { for (const [n, w] of weights) if (w && n !== name) actions.get(n)!.stop(); weights.clear(); weights.set(name, 1); }
      if (grip && name !== "reach") grip.off = true;
      current = name;
      pace();
    },
    setSpeed(v, left = 0) { speed = v; turnLeft = left; pace(); },
    lookAt(at) { target = at?.clone(); },
    reach(at) { if (current !== "reach") before = current; rig.play("reach", { once: true, restart: true, fade: 0.1 }); grip = { at: at.clone(), time: 0, share: 1 }; },
    rest(rest, posture) { seating.set(rest, posture); if (!rest) feet?.reset(); },
    get drop() { return seating.drop; }, get swinging() { return feet?.swinging; },
    get reaching() { return grip !== undefined && !grip.off; },
    update(dt) {
      // Der Mixer schreibt nur, was sich ändert. Blick und Griff vom letzten Bild müssen deshalb erst zurück.
      for (const { b, q, p } of pose) { b.quaternion.copy(q); b.position.copy(p); }
      const action = actions.get(current), t0 = action?.time ?? 0;
      let sum = 0;
      for (const [name, w] of weights) { const to = Math.max(0, Math.min(1, w + (name === current ? dt : -dt) / fading)); if (to > 0 || name === current) weights.set(name, to); else { weights.delete(name); actions.get(name)!.stop(); } sum += to; }
      for (const [name, w] of weights) actions.get(name)!.setEffectiveWeight(sum > 0 ? w / sum : 1);
      mixer.update(dt);
      for (const e of pose) { e.q.copy(e.b.quaternion); e.p.copy(e.b.position); }
      const steps = clips.find((c) => c.name === current)?.userData.steps as { t: number; foot: "l" | "r" }[] | undefined;
      if (steps && action && rig.onStep && dt > 0) for (const s of steps) if (t0 <= action.time ? s.t >= t0 && s.t < action.time : s.t >= t0 || s.t < action.time) rig.onStep(s.foot);
      root.updateWorldMatrix(true, false); // auch die Eltern: Danach verlassen sich Arme und Stoff auf fertige Weltlagen
      root.updateMatrixWorld(true);
      if (!seating.lower()) feet?.update(dt, { stretch: stretch(), weight: sum > 0 ? (weights.get("walk") ?? 0) / sum : 0, walking: current === "walk", turnLeft });

      gazeTo(dt);
      seating.upper(dt);
      if (grip) {
        const clip = clipOf("reach"), hold = (clip.userData.hold as [number, number] | undefined) ?? [clip.duration * 0.4, clip.duration * 0.6];
        grip.time += dt;
        if (grip.off) grip.share = Math.max(0, grip.share - dt / 0.25);
        const w = bell(grip.time, hold, clip.duration) * MathUtils.smoothstep(grip.share, 0, 1), offset = palm ? arm.end.worldToLocal(palm.getWorldPosition(new Vector3())) : new Vector3();
        if (w > 0) {
          const facing = root.getWorldQuaternion(new Quaternion()), goal = within(grip.at).clone(), free = [arm.upper.quaternion.clone(), arm.lower.quaternion.clone()];
          // Mehrere Durchgänge: Die Handfläche soll am Ziel liegen, und mit dem Unterarm dreht sich ihr Abstand zum Handgelenk
          for (let i = 0; i < 5; i++) solveTwoBone(arm, goal.clone().sub(offset.clone().applyQuaternion(arm.end.getWorldQuaternion(new Quaternion()))), new Vector3(0.6 * outward, -0.7, -0.3).applyQuaternion(facing));
          [arm.upper, arm.lower].forEach((o, i) => o.quaternion.slerpQuaternions(free[i], o.quaternion.clone(), w));
          arm.upper.updateWorldMatrix(false, true);
        }
        if (grip.off ? grip.share <= 0 : grip.time >= clip.duration) { const back = !grip.off; grip = undefined; if (back) rig.play(before || current, { restart: true }); }
      }
      springs.update(dt);
      liquids.update(dt, (name) => (sum > 0 ? (weights.get(name) ?? 0) / sum : 0));
    },
    settle() { seating.settle(); springs.reset(); liquids.reset(); feet?.reset(); },
    dispose() { mixer.stopAllAction(); mixer.uncacheRoot(root); },
  };
  return rig;
}
