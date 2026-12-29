// Material für alles, was im Raum steht: nimmt gebackenes Licht an (render/baked). Als Aufsatz auf eine Materialklasse,
// damit auch MeshPhysicalNodeMaterial (Samt) ihn nutzen kann.
import { EnvironmentNode, MeshPhysicalNodeMaterial, MeshStandardNodeMaterial, type Light, type Material, type Node, type NodeMaterial } from "three/webgpu";
import { diffuseContribution, float, luminance, metalness, normalView, positionViewDirection, roughness, sheen, sheenRoughness, uniform, vec3 } from "three/tsl";
import type { BakedLight } from "../render/baked/sample.ts";
import { answerFabric, type Weave } from "./fabricLight.ts";
import { WEARS_NOT } from "./fabrics.ts";
import { answerDark } from "./night.ts";
import { beamNode, shapeNode } from "../render/baked/shape.ts";
import { skipLamps } from "./skipLamps.ts";

export type RoomLit = {
  /** Gebackenes Licht aus render/baked/sample.ts, `null` = nur Licht in Echtzeit */
  bakedNode: BakedLight | null;
  /** Alle Objekte dieses Materials haben es: Der Shader liest das zerstreute Licht der Spiegelung gar nicht erst. */
  allBaked: boolean;
};
// Was three 0.188 an Lichtmodell und Kontext übergibt (nodes/functions/PhysicalLightingModel.js), die Typen kennen es nicht.
type Tone = (radiance: Node<"vec3">) => Node<"vec3">;
type Var = Node<"vec3"> & { assign(n: unknown): void; addAssign(n: unknown): void; mulAssign(n: unknown): void };
type Lights = { directDiffuse: Var; directSpecular: Var; indirectDiffuse: Var };
type Model = { indirectDiffuse(builder: Builder): void; direct(input: { lightDirection: Node; lightColor: Node; lightNode?: { light: Light }; reflectedLight: Partial<Lights> }, builder: Builder): void; totalScatteringDielectric: Node<"vec3">; sheen: boolean; sheenSpecularIndirect: Var | null };
type Builder = { context: { irradiance: Var; ambientOcclusion: Node<"float">; reflectedLight: Lights } };
type LightingModel = ReturnType<NodeMaterial["setupLightingModel"]>;
type Setup = { setupLightingModel(builder: unknown): Model; setupEnvironment(builder: unknown): (Node & { envNode?: Node }) | null };

/** So viel wirft der Flor aus dem ganzen Halbraum zurück, wie `IBLSheenBRDF` in three (PhysicalLightingModel.js, dort nicht zugänglich). */
const sheenAlbedo = (): Node<"float"> => {
  const r = sheenRoughness as unknown as Node<"float">, inverse = r.add(0.1).reciprocal();
  const a = float(-1.9362).add(r.mul(1.0678)).add(r.mul(r).mul(0.4573)).sub(inverse.mul(0.8469)), b = float(-0.6014).add(r.mul(0.5538)).sub(r.mul(r).mul(0.467)).sub(inverse.mul(0.1255));
  return a.mul(normalView.dot(positionViewDirection).clamp(0, 1)).add(b).exp().clamp(0, 1) as Node<"float">;
};

/** Ab dieser Bestrahlungsstärke aus der gespiegelten Richtung zählt die Spiegelung ganz. */
export const FULL_MIRROR = uniform(1.5);
/**
 * So viel spiegelt Metall mindestens, wo das gebackene Licht 1 ist. Von einem Punkt aus aufgenommen fehlt der Aufnahme, was um
 * ein Metall herum leuchtet: Die Sterne an der Kuppel fielen nachts ins Dunkel. Mit der Bestrahlungsstärke wächst es kaum
 * (`-0.75`: vierte Wurzel), sonst glühte der Leuchter, bevor man die Sterne sieht. `along` im Quadrat: Ein Grat zeigt, woher das Licht kommt.
 */
const LEAST_MIRROR = 0.04;
const leastMirror = (color: Node<"vec3">, bright: Node<"float">, along: Node<"float">) => color.mul(bright.max(1e-3).pow(-0.75)).mul(along.mul(along)).mul(LEAST_MIRROR) as Node<"vec3">;
/** Spiegelung ohne ihr zerstreutes Licht, das im gebackenen steckt. Spart einen Texturzugriff je Bildpunkt. */
class MirrorOnlyNode extends EnvironmentNode {
  readonly bakedNode: BakedLight;
  readonly tone: Tone;
  constructor(envNode: Node, bakedNode: BakedLight, tone: Tone = (n) => n) { super(envNode as never); this.bakedNode = bakedNode; this.tone = tone; }
  override setup(builder: Parameters<EnvironmentNode["setup"]>[0]): ReturnType<EnvironmentNode["setup"]> {
    const context = builder.context as unknown as { irradiance: unknown; radiance: Var }, { irradiance, radiance } = context, { tone, bakedNode: { color, direction } } = this;
    context.irradiance = { addAssign() {} };
    // Die Aufnahme zeigt die Mitte des Raums. In einer dunklen Ecke gibt es nichts so Helles zu spiegeln: Dort zählt nur so
    // viel, wie dem gebackenen Licht nach aus der gespiegelten Richtung kommt.
    const length = direction.length().toVar(), toward = positionViewDirection.negate().reflect(normalView) as unknown as Node<"vec3">;
    const bright = luminance(color).toVar() as Node<"float">, along = shapeNode(length as Node<"float">, toward.dot(direction.div(length.max(1e-3))) as Node<"float">).toVar() as Node<"float">;
    const seen = bright.mul(along).div(FULL_MIRROR).clamp(0, 1) as Node<"float">;
    // Metall lebt von der Spiegelung allein, es behält sie ganz.
    const kept = metalness.mix(seen, 1).toVar();
    const least = leastMirror(color, bright, along).mul(metalness).toVar();
    context.radiance = { addAssign(n: Node<"vec3">) { radiance.addAssign(tone(n.max(least) as Node<"vec3">).mul(kept)); } } as unknown as Var;
    super.setup(builder);
    context.irradiance = irradiance; context.radiance = radiance;
    return undefined as never;
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- TypeScript verlangt für Aufsätze genau diese Form
export function withBakedLight<C extends new (...args: any[]) => NodeMaterial>(Base: C) {
  return class extends Base implements RoomLit {
    readonly isRoomMaterial = true;
    bakedNode: BakedLight | null = null;
    allBaked = false;
    /** Letzter Schritt vor dem zerstreuten Licht, samt gebackenem. Für die farbige Figur (figureMaterial.ts). */
    answer?: (irradiance: Node<"vec3">) => Node<"vec3">;
    /** Dasselbe für die Farbe jeder Lampe */
    lampAnswer?: (color: Node<"vec3">) => Node<"vec3">;

    /** Lampen, die dieses Material nicht kennt. Steht beim Übersetzen fest, von ihrer Rechnung bleibt nur eine leere Abfrage. */
    ignores?: (light: Light) => boolean;

    /** Rauheit, wie das Lichtmodell sie bekommt. three schlägt sonst die Krümmung zwischen zwei Bildpunkten auf, das zerlegt dünne Glasränder (glass.ts). */
    ownRough: Node<"float"> | null = null;

    /** Nur Figuren: gemalte Verdeckung für die dunkle Lichtantwort mit Stufen (night.ts) */
    nightAo: Node<"float"> | null = null;
    /** Neuer Figurenstoff (fabricLight.ts). Er gilt für Netze mit Stofffamilie, `nightAo` für alle anderen. */
    weave: Weave | null = null;
    /** Letzte Schicht über der fertigen Lichtantwort: liegender Schnee (settled.ts) */
    top: ((model: object) => void) | null = null;

    /** Färbt die Spiegelung des Raums um (library.ts: `changing`). Nur mit gebackenem Licht. */
    mirrorTone?: Tone;
    /** Auch die Kopie zum Ausblenden (features/director/fade.ts) braucht sie. */
    override copy(source: Material): this { super.copy(source as never); const { mirrorTone, lampAnswer, ignores, ownRough } = source as this; this.ownRough = ownRough; if (ignores) this.ignores = ignores; if (mirrorTone) this.mirrorTone = mirrorTone; if ((mirrorTone || ignores) && lampAnswer) this.lampAnswer = lampAnswer; return this; }

    setupVariants(builder?: unknown): void {
      (super.setupVariants as (b?: unknown) => void).call(this, builder);
      if (this.ownRough) (roughness as unknown as Var).assign(this.ownRough);
    }

    /** Eigene Methode, damit Prüfung und Messung sie austauschen können (e2e/lamps.ts, tools/bench/hauptpass.mjs). */
    limitLamps(model: LightingModel): void { skipLamps(model); }

    setupEnvironment(builder: unknown) {
      const node = (super.setupEnvironment as unknown as Setup["setupEnvironment"]).call(this, builder);
      return (node?.envNode && this.bakedNode && this.allBaked ? new MirrorOnlyNode(node.envNode, this.bakedNode, this.mirrorTone) : node) as never;
    }

    setupLightingModel(builder?: unknown): LightingModel {
      const model = (super.setupLightingModel as unknown as Setup["setupLightingModel"]).call(this, builder), { bakedNode, answer, lampAnswer, ignores } = this;
      if (answer) {
        const plain = model.indirectDiffuse.bind(model);
        model.indirectDiffuse = (b) => { b.context.irradiance.assign(answer(b.context.irradiance)); plain(b); };
      }
      if (lampAnswer) {
        const plain = model.direct.bind(model);
        model.direct = (input, b) => { plain({ ...input, lightColor: lampAnswer(input.lightColor as Node<"vec3">) }, b); };
      }
      if (ignores) {
        const plain = model.direct.bind(model);
        model.direct = (input, b) => { if (!input.lightNode || !ignores(input.lightNode.light)) plain(input, b); };
      }
      if (this.nightAo) answerDark(model, this.nightAo, this.weave ? WEARS_NOT : undefined);
      if (this.weave) answerFabric(model, this.weave);
      this.top?.(model);
      this.limitLamps(model as unknown as LightingModel); // zuletzt: Was `lampAnswer` und `answerDark` rechnen, gehört mit in den Zweig
      if (!bakedNode) return model as unknown as LightingModel;
      const realtime = model.indirectDiffuse.bind(model), { probe, weight } = bakedNode;
      model.indirectDiffuse = (b) => {
        const color = bakedNode.color.mul(weight).toVar(), toward = bakedNode.direction.toVar(), length = toward.length().toVar(), along = toward.div(length.max(1e-3)).toVar();
        const light = color.mul(shapeNode(length as Node<"float">, normalView.dot(along) as Node<"float">)).toVar();
        // Grundlicht und zerstreutes Licht der Spiegelung stecken im gebackenen schon drin. Messpunkte gehen denselben Weg wie
        // sie, denn dort gilt die Verdeckung der Vertexfarbe noch.
        b.context.irradiance.mulAssign(weight.oneMinus());
        b.context.irradiance.addAssign(light.mul(probe));
        realtime(b);
        // Ohne aoNode: Die Verdeckung ist mitgerechnet, und three rechnet AO mit der Farbe zusammen, sie ließe sich nicht herauskürzen.
        b.context.reflectedLight.indirectDiffuse.addAssign(light.mul(probe.oneMinus()).mul(diffuseContribution as unknown as Node<"vec3">).mul(1 / Math.PI).mul(model.totalScatteringDielectric.oneMinus()));
        if (model.sheen && model.sheenSpecularIndirect) {
          // Schimmer des Flors im gebackenen Licht. Was er zurückwirft, fehlt der Farbe darunter (etwa, wie in three).
          const back = sheenAlbedo().toVar(), tint = sheen as unknown as Node<"vec3">;
          model.sheenSpecularIndirect.addAssign(light.mul(probe.oneMinus()).mul(tint).mul(back).mul(1 / Math.PI));
          b.context.reflectedLight.indirectDiffuse.mulAssign(tint.r.max(tint.g).max(tint.b).mul(back).oneMinus());
        }
        // Glanz der gebackenen Lampen: eine Lampe in der Hauptrichtung. Ihr zerstreutes Licht steht schon oben, hier fällt es weg.
        model.direct({ lightDirection: along, lightColor: color.mul(beamNode(length as Node<"float">)), reflectedLight: { directDiffuse: vec3(0).toVar() as unknown as Var, directSpecular: b.context.reflectedLight.directSpecular } }, b);
      };
      return model as unknown as LightingModel;
    }
  };
}

export class RoomMaterial extends withBakedLight(MeshStandardNodeMaterial) {
  static get type() { return "RoomMaterial"; }
}
/** Samt: dazu `sheenNode` und `sheenRoughnessNode` von three. Sind sie leer, rechnet es wie `RoomMaterial`. */
export class VelvetMaterial extends withBakedLight(MeshPhysicalNodeMaterial) {
  static get type() { return "VelvetMaterial"; }
}
export const isRoomMaterial = (m: Material): m is NodeMaterial & RoomLit => (m as Material & { isRoomMaterial?: true }).isRoomMaterial === true;
