// Ein Programm von three mit dem Stand der Werte, die sich seine Netze teilen. Grundlage für calmMeshes.ts.
import type { Material, Texture } from "three/webgpu";
import { nameOf, ownBindings, readBuild, type AnyNode, type Build } from "./calmReads.ts";
import { idOf, Noted } from "./calmState.ts";

/** `Textures` von three. Der Eintrag wechselt, wenn eine Textur freigegeben und neu angelegt wird. */
export type TextureStore = { has(texture: Texture): boolean; get(texture: Texture): object };

/** Ein Programm mit dem Stand seiner gemeinsamen Werte. `version` zählt hoch, sobald einer davon anders ist. */
export class CalmProgram {
  readonly blocked: string | undefined;
  readonly keys: readonly string[];
  readonly environment: boolean;
  version = 0;
  /** Der Wert, an dem es zuletzt lag */
  because = "";
  /** Durchgang, in dem das erste Netz schon voll gerechnet hat */
  renderId = -1;
  /** Nummer dieses Durchgangs (`idOf`) */
  context = -1;
  private sampled = -1;
  private readonly properties: readonly string[];
  private readonly values: readonly AnyNode[];
  private readonly textures: readonly AnyNode[];
  private readonly noted = new Noted();
  private readonly materials = new WeakMap<Material, { renderId: number; version: number; noted: Noted }>();

  constructor(build: Build, frame: unknown) {
    const { own, keys, properties, environment, blocked } = readBuild(build, frame), all = ownBindings(build);
    this.blocked = blocked; this.environment = environment; this.keys = [...keys]; this.properties = [...properties];
    this.values = [...new Set(all.flatMap((b) => (b.uniforms ?? []).map((u) => u.nodeUniform.node)))].filter((n) => !own.has(n));
    this.textures = [...new Set(all.flatMap((b) => b.textureNode ?? []))];
  }

  /** Vergleicht die gemeinsamen Werte, einmal je Durchgang und erst, wenn das erste Netz sie fortgeschrieben hat. Gibt `version`. */
  sample(renderId: number, store: TextureStore): number {
    if (this.sampled === renderId) return this.version;
    this.sampled = renderId;
    const n = this.noted.start();
    let same = true;
    const blame = (node: AnyNode) => { if (same && n.differs) { same = false; this.because = nameOf(node); } };
    for (const node of this.values) { n.value(node.value); blame(node); }
    for (const node of this.textures) { const value = node.value as Texture; n.value(value); n.put(idOf(store.has(value) ? store.get(value) : undefined)); blame(node); }
    if (n.end()) this.version++;
    return this.version;
  }

  /** Dasselbe für die Werte, die three vom Material abliest (`color`, `roughness` …) */
  sampleMaterial(material: Material, renderId: number): number {
    let m = this.materials.get(material);
    if (!m) this.materials.set(material, (m = { renderId: -1, version: 0, noted: new Noted() }));
    if (m.renderId === renderId) return m.version;
    m.renderId = renderId;
    m.noted.start();
    // `property` darf ein Pfad sein, `normalScale.x`
    for (const p of this.properties) m.noted.value(p.split(".").reduce<unknown>((at, k) => (at as Record<string, unknown> | undefined)?.[k], material));
    if (m.noted.end()) m.version++;
    return m.version;
  }
}
