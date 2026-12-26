// Figur im Raum ohne Lage: Körper, Zustand, Blick. Gibt es eine GLB und Angaben in world3d/figuren, ist es ein Modell mit
// Skelett (rigFigure.ts), sonst stehen hier einfache Körper in ihren Maßen.
import { BoxGeometry, CapsuleGeometry, Color, CylinderGeometry, Group, Mesh, MeshBasicNodeMaterial, MeshStandardNodeMaterial, SphereGeometry, type BufferGeometry, type Object3D } from "three/webgpu";
import type { ActorActivity } from "@engine/core/runtime/activity.ts";
import { MathUtils, Vector3 } from "three";
import type { WorldState } from "@engine/core/state/conditions.ts";
import type { LoadedAsset } from "./assets.ts";
import type { FigureSpec as RigSpec } from "./characterRig.ts";
import type { OnPlant } from "./feet.ts";
import { clampTurn, yawTo } from "./follow.ts";
import { createGait } from "./gait.ts";
import type { LagPose } from "./lagPose.ts";
import type { Rest } from "./restPose.ts";
import { createRigFigure } from "./rigFigure.ts";

/** Bewegung der Figur in diesem Bild, wie follow.ts sie wirklich ausführt */
export type FigureMotion = { /** m/s */ speed: number; /** Winkel bis zur gewünschten Richtung, Bogenmaß */ turnLeft: number };

/** Was eine Figur gerade statt `idle` oder `talk` zeigt (`actors` in world3d) */
export type ActorClips = { idle?: string | undefined; talk?: string | undefined };

/** `on`: Die Figur zeigt den Clip gerade, `time` ist seine Stelle in Sekunden. */
export type ClipAt = { on: boolean; time: number };

export type FigureModel = {
  /** Ursprung zwischen den Füßen, blickt nach +Z */
  root: Object3D;
  /** Eigene Haltung im spiegelnden Boden, nur mit `mirrorDelay` */
  lag?: LagPose | undefined;
  /** Höhe und größte Breite in Metern */
  height: number; width: number;
  /** Höhe, über der die Sprechblase steht */
  bubble: number;
  setActivity(a: ActorActivity): void;
  /** Clips dieses Raums statt `idle` und `talk`. Fehlt einer in der GLB, bleibt es beim gewöhnlichen. */
  setClips(clips: ActorClips): void;
  /** Blickziel in der Welt, ohne Angabe geradeaus */
  lookAt(v?: Vector3): void;
  /** Rechte Hand zum Ort in der Welt. Der Graukasten greift nicht. */
  reach?(v: Vector3): void;
  /** Nach einem Ortswechsel: Haltung, Füße und Stoff stehen sofort ruhig */
  settle(): void;
  /** Sitzt ab jetzt auf diesem Sitz, ohne Angabe steht sie (FA-E-51). Danach `settle` */
  rest?(rest?: Rest): void;
  /** So viel tiefer als im Stehen ist ihr Kopf (m) */ readonly drop?: number;
  /** Neuer Spielstand, z. B. leuchtet dann der Trank auf (`swell`). `snap`: ohne Übergang */
  sync?(state: WorldState, snap: boolean): void;
  /** Aufrufen, wenn `root` an seinem Platz steht */
  update(dtSec: number, motion: FigureMotion): void;
  /** Stelle eines Clips, siehe `ActorView` */
  clipAt?(clip: string): ClipAt | undefined;
  /** Der Clip für „steht“ geht rückwärts (`extras.stride` negativ). */ readonly backwards?: boolean;
  /** Fuß setzt auf */
  onStep?: (foot: "l" | "r") => void;
  /** Sohle liegt ganz auf, mit ihrem Ort in der Welt (feet.ts). Der Graukasten meldet nichts. */
  onPlant?: OnPlant;
};

/** Maße in Metern und Strecke je Schrittzyklus */
export type FigureSpec = { height: number; width: number; neck: number; shoulder: number; shoulderHalf: number; hip: number; arm: number; stride: number; accent: number };
export const FIGURES: Record<string, FigureSpec> = {
  lio: { height: 1.7, width: 0.55, neck: 1.273, shoulder: 1.184, shoulderHalf: 0.168, hip: 0.6, arm: 0.631, stride: 1.15, accent: 0x5ad0ff },
  kolben: { height: 1.59, width: 0.6, neck: 1.184, shoulder: 1.101, shoulderHalf: 0.157, hip: 0.558, arm: 0.522, stride: 0.9, accent: 0xffc25a },
  vita: { height: 1.62, width: 0.6, neck: 1.26, shoulder: 1.226, shoulderHalf: 0.12, hip: 0.86, arm: 0.5, stride: 1.06, accent: 0x7dffb0 },
  hubert: { height: 1.97, width: 0.85, neck: 1.631, shoulder: 1.516, shoulderHalf: 0.215, hip: 0.77, arm: 0.781, stride: 1.1, accent: 0xff8a4a },
};

/** Gelenkwinkel der einfachen Figur, dazu die Höhe des Körpers in Metern */
const JOINTS = ["legL", "legR", "armLx", "armRx", "armLz", "armRz", "lean", "twist", "nod", "lift"] as const;
type Joints = Record<(typeof JOINTS)[number], number>;
const REST: Joints = { legL: 0, legR: 0, armLx: 0, armRx: 0, armLz: -0.09, armRz: 0.09, lean: 0, twist: 0, nod: 0, lift: 0 };

/** Haltung je Zustand. `t`: Sekunden seit Beginn, `phase`: Schrittzyklus. Unbekannte Namen winken, damit man sie bemerkt. */
export function poseOf(activity: ActorActivity, t: number, phase: number): Joints {
  const wave = (hz: number, shift = 0) => Math.sin(2 * Math.PI * (hz * t + shift));
  switch (activity) {
    case "idle": return { ...REST, lean: 0.012 * wave(0.25), armLx: 0.03 * wave(0.25), armRx: -0.03 * wave(0.25) };
    case "walk": {
      const s = Math.cos(2 * Math.PI * phase);
      return { ...REST, legL: -0.52 * s, legR: 0.52 * s, armLx: 0.45 * s, armRx: -0.45 * s, lean: 0.09, twist: 0.08 * s, lift: 0.025 * Math.abs(Math.sin(2 * Math.PI * phase)) };
    }
    case "talk": return { ...REST, armRx: -0.75 - 0.22 * wave(0.9), armRz: 0.25, armLx: -0.2 - 0.12 * wave(0.7, 0.3), nod: 0.09 * wave(1.6), twist: 0.05 * wave(0.45) };
    case "jubeln": return { ...REST, armLz: -2.7 + 0.18 * wave(2.2), armRz: 2.7 - 0.18 * wave(2.2), lift: 0.12 * Math.abs(wave(1.1)), nod: -0.2 };
    case "klatschen": return { ...REST, armLx: -1.2, armRx: -1.2, armLz: 0.12 + 0.16 * wave(3), armRz: -0.12 - 0.16 * wave(3) };
    case "verbeugen": { const s = Math.sin(Math.PI * Math.min(1, t / 2.2)); return { ...REST, lean: 1.05 * s, armRx: -0.5 * s, armRz: -0.45 * s, armLz: -0.6 * s }; }
    case "zeigen": return { ...REST, armRx: -0.5, armRz: 1.35, twist: 0.12 };
    case "winken": return { ...REST, armLz: -2.35 - 0.3 * wave(1.7), armRx: -0.2, nod: -0.04, lean: 0.02 };
    case "fegen": return { ...REST, armLx: -0.7, armRx: -0.9, armLz: 0.2, armRz: -0.2, twist: 0.35 * wave(0.42), lean: 0.16 };
    // Ruhe und Rede je Raum (raeume.md, „Figuren“)
    case "wippen": return { ...REST, lift: 0.05 * Math.max(0, wave(1)), lean: 0.04 * wave(1) };
    case "ohren-zu": return { ...REST, armLx: -0.5, armRx: -0.5, armLz: -2.5, armRz: 2.5, nod: 0.12, lean: 0.02 * wave(0.33) };
    case "spielen": return { ...REST, armLz: -1.5 - 0.5 * wave(0.42), armRz: 1.5 - 0.5 * wave(0.42), twist: 0.3 * wave(0.42), nod: -0.15 };
    case "notieren": return { ...REST, armLx: -1.1, armRx: -1.15 + 0.06 * wave(2.5), armRz: -0.3, nod: 0.35 };
    case "fegen-ruhig": return { ...REST, armLx: -0.6, armRx: -0.75, armLz: 0.2, armRz: -0.2, twist: 0.2 * wave(0.42), lean: 0.1 };
    default: return { ...REST, armRz: 2.3 + 0.4 * wave(2) };
  }
}

/** Dauer der Überblendung zwischen zwei Zuständen */
const BLEND_SEC = 0.18;

const flat = (v: Vector3): [number, number] => [v.x, v.z];
const MAX_HEAD = MathUtils.degToRad(70);

/** `built`: geladene GLB und Angaben der Figur, fehlt eins davon, bleibt der Graukasten. */
export function createFigure(id: string, built: { asset?: LoadedAsset | undefined; spec?: RigSpec | undefined } = {}): FigureModel {
  if (built.asset && built.spec) return createRigFigure(built.asset, built.spec);
  const spec = FIGURES[id];
  if (!spec) throw new Error(`figure.unknown: Für „${id}“ gibt es keine Maße. Bekannt: ${Object.keys(FIGURES).join(", ")}`);
  const body = new MeshStandardNodeMaterial({ color: 0x2c2125, roughness: 0.8 }), light = new MeshStandardNodeMaterial({ color: 0x54403f, roughness: 0.8 });
  const glow = new MeshBasicNodeMaterial({ color: new Color(spec.accent).multiplyScalar(1.7) });
  const mesh = (g: BufferGeometry, x: number, y: number, z: number, m: MeshStandardNodeMaterial | MeshBasicNodeMaterial = body) => {
    const o = new Mesh(g, m);
    o.position.set(x, y, z);
    o.castShadow = o.receiveShadow = m !== glow;
    return o;
  };
  const joint = (x: number, y: number, ...children: Object3D[]) => { const g = new Group(); g.position.set(x, y, 0); g.add(...children); return g; };
  const { height: H, neck, shoulder, shoulderHalf: half, hip, arm, width } = spec;
  const thick = width * 0.13, legX = half * 0.5, torso = shoulder - hip + 0.06, headR = (H - neck) / 2 / 1.1;
  const leg = (x: number) => joint(x, hip, mesh(new CapsuleGeometry(thick * 0.85, hip - thick * 1.7, 4, 10), 0, -hip / 2, 0), mesh(new BoxGeometry(thick * 1.7, 0.07, 0.24), 0, 0.035 - hip, 0.05));
  const [legL, legR] = [leg(-legX), leg(legX)];
  const limb = (x: number) => joint(x, shoulder - hip, mesh(new CapsuleGeometry(thick * 0.62, arm - thick * 1.2, 4, 10), 0, -arm / 2, 0), mesh(new SphereGeometry(thick * 0.75, 12, 8), 0, -arm + thick * 0.4, 0, light));
  const [armL, armR] = [limb(-half - thick * 0.75), limb(half + thick * 0.75)];
  // Nase und Leuchtaugen zeigen, wohin die Figur blickt.
  const head = joint(0, neck - hip, mesh(new SphereGeometry(headR, 22, 16).scale(0.92, 1.1, 0.95), 0, headR * 1.1, 0), mesh(new BoxGeometry(headR * 1.25, headR * 0.3, 0.03), 0, headR * 1.2, headR * 0.9, glow), mesh(new BoxGeometry(0.05, 0.06, 0.1), 0, headR * 0.85, headR * 0.98, light));
  const chest = joint(0, hip, mesh(new CylinderGeometry(half * 1.02, width * 0.4, torso, 18).scale(1, 1, 0.72), 0, torso / 2 - 0.02, 0), armL, armR, head);
  extras(id, { chest, head, armL, mesh, glow, light, neck: neck - hip, headR, half, arm, hip });
  const root = new Group(), figure = joint(0, 0, legL, legR, chest);
  root.add(figure);

  let seat: Rest | undefined, drop = 0, activity: ActorActivity = "idle", since = 0, look: Vector3 | undefined, clips: ActorClips = {};
  const gait = createGait(spec.stride);
  const now: Joints = { ...REST };
  const model: FigureModel = {
    root, height: H, width, bubble: H,
    setActivity(a) { if (a !== activity) { activity = a; since = 0; } },
    setClips(next) { clips = next; },
    lookAt(v) { look = v?.clone(); },
    settle() { gait.reset(); },
    get drop() { return drop; },
    rest(next) { seat = next; drop = next ? hip - next.height - thick : 0; figure.rotation.y = MathUtils.degToRad(next?.turn ?? 0); },
    update(dt, { speed }) {
      if (activity === "walk") gait.advance(speed * dt, (foot) => model.onStep?.(foot)); else gait.reset();
      const headYaw = look ? clampTurn(yawTo(...flat(root.getWorldDirection(new Vector3()))), yawTo(...flat(look.clone().sub(root.getWorldPosition(new Vector3())))), MAX_HEAD) : 0;
      since += dt;
      const target = poseOf((activity === "idle" ? clips.idle : activity === "talk" ? clips.talk : undefined) ?? activity, since, gait.phase), k = 1 - Math.exp((-3 * dt) / BLEND_SEC);
      for (const j of JOINTS) now[j] += (target[j] - now[j]) * k;
      const bent = seat ? -Math.PI / 2 : 0;
      legL.rotation.x = now.legL + bent; legR.rotation.x = now.legR + bent;
      armL.rotation.set(now.armLx, 0, now.armLz); armR.rotation.set(now.armRx, 0, now.armRz);
      chest.rotation.set(now.lean, now.twist, 0);
      head.rotation.set(now.nod, MathUtils.lerp(head.rotation.y, headYaw - now.twist, 1 - Math.exp(-6 * dt)), 0);
      figure.position.y = now.lift - drop;
    },
  };
  return model;
}

type Extras = {
  chest: Group; head: Group; armL: Group; glow: MeshBasicNodeMaterial; light: MeshStandardNodeMaterial; neck: number; headR: number; half: number; arm: number; hip: number;
  mesh(g: BufferGeometry, x: number, y: number, z: number, m?: MeshStandardNodeMaterial | MeshBasicNodeMaterial): Mesh;
};

/** Ein bis zwei Merkmale je Figur, damit man sie auch als grauen Körper auseinanderhält. */
function extras(id: string, { chest, head, armL, mesh, light, neck, headR, half, arm, hip }: Extras) {
  const red = new MeshStandardNodeMaterial({ color: 0xb8453a, roughness: 0.8 });
  if (id === "lio") {
    chest.add(mesh(new CylinderGeometry(half * 0.75, half * 0.9, 0.1, 16), 0, neck - 0.02, 0, red), mesh(new BoxGeometry(0.09, 0.4, 0.03), half * 0.45, neck - 0.24, 0.12, red));
  } else if (id === "kolben") {
    head.add(mesh(new SphereGeometry(headR * 0.42, 14, 10), 0, headR * 2.05, -headR * 0.35));
    chest.add(mesh(new CylinderGeometry(0.12, 0.29, 0.42, 18), 0, -0.05, 0));
    armL.add(mesh(new BoxGeometry(0.24, 0.32, 0.02), 0, -arm + 0.02, 0.09, light));
  } else if (id === "hubert") {
    head.add(mesh(new CylinderGeometry(headR * 0.95, headR * 1.02, headR * 0.45, 18), 0, headR * 1.95, 0, light), mesh(new BoxGeometry(headR * 1.5, 0.03, headR * 1.1), 0, headR * 1.75, headR * 0.6, light), mesh(new BoxGeometry(headR * 1.1, headR * 0.28, 0.05), 0, headR * 0.6, headR * 0.92, light));
    // Besen in der linken Hand, Borsten am Boden
    armL.add(mesh(new CylinderGeometry(0.016, 0.016, 1.45, 8), 0, -arm + 0.1, 0.12, light), mesh(new BoxGeometry(0.34, 0.16, 0.09), 0, -(hip + 1.516 - 0.77) + 0.09, 0.12, light));
  }
}
