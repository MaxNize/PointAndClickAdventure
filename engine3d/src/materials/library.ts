// Materialbibliothek. Eine Bibliothek je Raum: Alle Materialien darin teilen sich die Lichter des Raums.
// `apply` ersetzt die Platzhalter einer geladenen GLB (`mat:<name>`) durch die echten Oberflächen.
import type { DirectionalLight, Light, LightsNode, Material, Mesh, NodeMaterial, Object3D } from "three/webgpu";
import { Color, DoubleSide, MeshBasicNodeMaterial } from "three/webgpu";
import { float, luminance, mrt, normalView, packNormalToRGB, vec3, vec4 } from "three/tsl";
import { changing } from "./change.ts";
import { staysAsIs } from "./changeState.ts";
import { FigureMaterial } from "./figureMaterial.ts";
import { evenOut } from "./fabrics.ts";
import { isKept, keep } from "./kept.ts";
import { glowOf, lookOf } from "./looks.ts";
import { liquidMaterial, type LiquidShape } from "./liquid.ts";
import { mirrorMask } from "./mirror.ts";
import { FIGURE_COLORS, FIGURE_GLOW, isMaterialName, MATERIAL_NAMES, MATERIAL_PREFIX, MATERIALS, SHARD, type GlowName, type MaterialName } from "./names.ts";
import { isFlat, withoutLookups } from "./patterns.ts";
import type { HallLook } from "./recipes-halls.ts";
import { refract } from "./glass.ts";
import { checkFacets } from "./facets.ts";
import { RoomMaterial, VelvetMaterial } from "./roomMaterial.ts";
import { screened } from "./screened.ts";
import { isRaised, raised, settle, type SnowyName } from "./settled.ts";
import { onSheen } from "./switches.ts";
import { blend, cavity, createParams, edgeGlow, hex, readSurface, type F, type Params, type V3 } from "./surface.ts";

export type { MaterialName } from "./names.ts";
export type { Params } from "./surface.ts";

export type Library = {
  get(name: MaterialName): NodeMaterial;
  /** Regler eines Materials, wirken sofort auf alle Objekte der Bibliothek. */
  params(name: MaterialName): Params;
  /** Flüssigkeit statt `leuchten-<farbe>`: Schlieren, heller Rand, zweite Farbe, bei `schnitt` Füllstand (liquid.ts, src/world/liquids.ts). */
  liquid(name: GlowName, shape: LiquidShape): NodeMaterial;
  /** Fassung von `name`, die sich verwandelt (change.ts). Nur für vorgemerkte Netze (src/world/changes.ts), alle anderen behalten `get(name)`. */
  changing(name: MaterialName): NodeMaterial;
  /** Fassung von `name`, auf der Schnee liegt (settled.ts), wie viel sagt `userData.snow` am Netz. Ein eigenes Programm, das nur entsteht, wo sie ein Netz trägt. */
  settled(name: SnowyName): NodeMaterial;
  /** Fassung zum Ausblenden (screened.ts). Für eigene Materialien immer dieselbe, für fremde jedes Mal eine neue. */
  screened(material: Material): NodeMaterial;
  /** Ersetzt Platzhalter, setzt Schatten nach `extras.castShadow`, nimmt für Flüssigkeiten (`userData.liquid`, src/world/liquids.ts) `liquid`. Klickkörper (`hotspot:`) bleiben unberührt. */
  apply(root: Object3D): void;
  dispose(): void;
};

/** Flüssigkeit braucht ein Leuchten mit fester Farbe. */
const canFlow = (name: MaterialName) => name.startsWith("leuchten-") && name !== FIGURE_GLOW;
/** Bricht beim Laden ab, statt später falsch zu zeichnen. */
const checkShard = (name: MaterialName, mesh: Mesh): void => { if (name === SHARD) checkFacets(mesh); };

/** Materialien ohne warme Lichtkante: Figuren (Artstyle), Glas, alles Leuchtende. */
const PLAIN = /^(figur|glas|leuchten|schnitt|wasser|himmel|bild)/;
/** Weiches Licht ohne Schatten hellt nur auf, im Raum steht dort nichts. Eine blanke Scheibe spiegelte es trotzdem als grellen Fleck. */
const isFill = (light: Light) => (light as DirectionalLight).isDirectionalLight === true && !light.castShadow;

/** So viel Glanz gibt altes Glas zurück. Ganz spiegelte die streifende Sonne auf der Frontscheibe als greller Strich durch das Bild. */
const OLD_GLINT = 0.1;
const quiet = (name: MaterialName, m: NodeMaterial): void => { if (name === "glas-alt") Object.assign(m, { ignores: isFill, lampAnswer: (color: V3) => color.mul(OLD_GLINT) as V3 }); };
/** Glut leuchtet selbst und fängt keinen Schatten. Die Sonne spiegelte sich darin durch Wand und Kessel hindurch als weißer Fleck, deshalb antwortet sie Lampen kaum. */
const EMBER_GLINT = 0.04;
const ember = (name: MaterialName, m: NodeMaterial): void => { if (name === "leuchten-glut") Object.assign(m, { lampAnswer: (color: V3) => color.mul(EMBER_GLINT) as V3 }); };

/** Werfen und fangen keinen Schatten. */
const SHADOWLESS = /^(glas|leuchten|schnitt|wasser|himmel|bild)/;

/** Im Gesicht liegt kein Schlagschatten, sonst zeichnen Pony und Mütze harte Kanten hinein. */
const UNSHADED = /^figur-(gesicht|glanz)$/;
/** Liegender Schnee wirft keinen, fängt aber jeden: Sonst fehlten auf ihm die Schatten von Tor und Figuren. */
const receives = (name: MaterialName) => name === "wasser-schnee" || (!SHADOWLESS.test(name) && !UNSHADED.test(name));
/** Farbig wie bei Vita: eigene Antwort auf das Licht (figureMaterial.ts) */
const FIGURE = new Set<string>(FIGURE_COLORS);

/** Material einer Figur mit ihren Antworten im Dunkeln: neuer Stoff und die bisherige */
function figureMaterial(name: MaterialName, params: { dark: object }, { weave, ao }: HallLook, own: F): RoomMaterial | FigureMaterial | undefined {
  const m = FIGURE.has(name) ? Object.assign(new FigureMaterial(), { darkNode: params.dark as F }) : name === "figur" || name === "figur-hell" ? new RoomMaterial() : undefined;
  return m && Object.assign(m, { nightAo: ao ?? own }, weave ? { weave } : {});
}

/** Messschalter `muster=aus`: nur Grundton, Rauheit und Metall. Glas, Leuchtendes und Unbeleuchtetes behalten ihr Rezept ohne Rauschen. */
function flatten(look: HallLook, name: MaterialName, ao: F): HallLook {
  if (look.unlit || look.opacity || look.emissive) return look;
  const { color, rough, metal } = MATERIALS[name];
  return { color: hex(color).mul(cavity(look.ao ?? ao)) as V3, rough: float(rough) as F, metal: float(metal) as F, ...(look.ao ? { ao: look.ao } : {}), ...(look.both ? { both: true } : {}), ...(look.ownTone ? { ownTone: true } : {}) };
}

export function createLibrary({ lights }: { lights?: LightsNode } = {}): Library {
  const made = new Map<MaterialName, { material: NodeMaterial; params: ReturnType<typeof createParams> }>(), liquids = new Map<string, NodeMaterial>(), changed = new Map<MaterialName, NodeMaterial>(), snowed = new Map<SnowyName, NodeMaterial>(), faded = new Map<Material, NodeMaterial>();

  function make(name: MaterialName, params = createParams(PLAIN.test(name) ? 0 : 0.1), changes = false, old?: NodeMaterial) {
    if (name === "schnitt") {
      const cut = new MeshBasicNodeMaterial({ color: new Color(MATERIALS.schnitt.color) });
      cut.name = name;
      return { material: cut as NodeMaterial, params };
    }
    const s = readSurface(params);
    const build = () => lookOf(name, s, params);
    const look = isFlat(name) ? flatten(withoutLookups(build), name, s.ao) : build();
    if (look.unlit) {
      const flat = new MeshBasicNodeMaterial();
      flat.name = name;
      flat.colorNode = look.color.mul(params.tint as unknown as V3).mul(params.brightness);
      // Ziel `occlusion` legt die Bildkette an. Gibt es das Ziel nicht, lässt three den Eintrag weg.
      if (look.occlusion) flat.mrtNode = mrt({ occlusion: look.occlusion });
      return { material: flat as NodeMaterial, params };
    }
    const m = figureMaterial(name, params, look, s.ao) ?? (name === "samt" ? (old as VelvetMaterial | undefined) ?? new VelvetMaterial() : new RoomMaterial());
    m.name = changes ? `${name}-wandel` : name;
    m.colorNode = (look.ownTone ? look.color : look.color.mul(s.tone)).mul(params.tint as unknown as V3);
    m.roughnessNode = look.rough.mul(params.roughness).clamp(0.04, 1);
    m.metalnessNode = look.metal ?? null;
    m.metalness = 0;
    m.aoNode = look.ao ?? s.ao;
    if (look.normal) m.normalNode = look.normal;
    const glow = PLAIN.test(name) || look.sheen ? undefined : edgeGlow(params, s.ao);
    m.emissiveNode = look.emissive ? (glow ? look.emissive.add(glow) : look.emissive) : glow ?? null;
    if (m instanceof VelvetMaterial) { m.sheenNode = look.sheen?.color ?? null; m.sheenRoughnessNode = look.sheen?.rough ?? null; }
    if (changes) {
      const build = () => changing({ color: m.colorNode as V3, rough: m.roughnessNode as F, metal: look.metal ?? (float(0) as F), normal: look.normal ?? (normalView as V3), emissive: m.emissiveNode as V3 | null, ao: look.ao ?? s.ao, tone: s.tone });
      const next = isFlat(name) ? withoutLookups(build) : build();
      Object.assign(m, { colorNode: next.color, roughnessNode: next.rough, metalnessNode: next.metal, normalNode: next.normal, emissiveNode: next.emissive });
      // Farbiges in der Spiegelung (blaues Fenster) färbte das Gold fleckig grün, frisch verwandelt soll es rein sein.
      // Dasselbe gilt für die Farbe der Lampen: Unter Mondlicht und violettem Grundlicht sähe Gold aus wie Blei.
      if (m instanceof RoomMaterial) { m.mirrorTone = (n) => blend(n, vec3(luminance(n)) as V3, next.pure); m.lampAnswer = (n) => blend(n as V3, vec3(luminance(n)) as V3, next.pure.mul(1.25) as F); }
      if (m instanceof VelvetMaterial && m.sheenNode) m.sheenNode = (m.sheenNode as V3).mul(next.share.oneMinus());
      if (look.mirror) look.mirror = look.mirror.mul(next.share.oneMinus()) as F;
    }
    if (look.both) m.side = DoubleSide;
    if (look.opacity) { m.transparent = true; m.opacityNode = look.opacity; m.side = DoubleSide; m.depthWrite = false; m.forceSinglePass = true; }
    if (look.glass) { refract(m as RoomMaterial, look.glass, name.startsWith("glas")); quiet(name, m); }
    ember(name, m);
    const mask = mirrorMask(name, { rough: m.roughnessNode as F, metal: (m.metalnessNode as F | null) ?? (float(0) as F), oil: look.mirror, wear: s.wear });
    if (mask) m.mrtNode = mrt({ normal: vec4(packNormalToRGB(normalView), mask) });
    if (lights) m.lightsNode = lights;
    return { material: m as NodeMaterial, params };
  }
  const entry = (name: MaterialName) => {
    let e = made.get(name);
    if (!e) { made.set(name, (e = make(name))); keep(e.material); }
    return e;
  };

  /** Schalter „Samt“: dieselben Materialien mit neuem Programm, die Netze behalten sie. */
  const stop = onSheen(() => {
    const e = made.get("samt"), next = changed.get("samt");
    if (e) make("samt", e.params, false, e.material).material.needsUpdate = true;
    if (next) make("samt", entry("samt").params as ReturnType<typeof createParams>, true, next).material.needsUpdate = true;
  });

  const library: Library = {
    get: (name) => entry(name).material,
    params: (name) => entry(name).params,
    liquid(name, shape) {
      const key = `${name} ${shape}`;
      let m = liquids.get(key);
      if (!m) {
        const build = () => liquidMaterial(name, shape, glowOf());
        m = (isFlat(name) ? withoutLookups(build) : build()) as NodeMaterial;
        if (lights) m.lightsNode = lights;
        liquids.set(key, keep(m));
      }
      return m;
    },
    changing(name) {
      if (staysAsIs(name) || FIGURE.has(name)) throw new Error(`change.stays: „${name}“ verwandelt sich nicht`);
      let m = changed.get(name);
      if (!m) changed.set(name, (m = keep(make(name, entry(name).params as ReturnType<typeof createParams>, true).material)));
      return m;
    },
    settled(name) {
      let m = snowed.get(name);
      if (!m) {
        const { material, params } = entry(name), { bakedNode, allBaked } = material as RoomMaterial, own = Object.assign(make(name, params).material as RoomMaterial, { bakedNode, allBaked }); // Wen das Licht schon kennt, den fragt es nicht noch einmal (features/light).
        snowed.set(name, (m = keep(Object.assign(own, { name: `${name}-schnee`, top: (model: object) => settle(model, own.nightAo as F, name), ...(isRaised(name) ? { positionNode: raised(name) } : {}) }))));
      }
      return m;
    },
    screened(material) {
      if (!isKept(material)) return screened(material);
      const known = faded.get(material) ?? keep(screened(material));
      faded.set(material, known);
      return known;
    },
    apply(root) {
      root.traverse((o) => {
        const mesh = o as Mesh;
        if (!mesh.isMesh || Array.isArray(mesh.material) || !mesh.material.name.startsWith(MATERIAL_PREFIX)) return;
        const name = mesh.material.name.slice(MATERIAL_PREFIX.length);
        if (!isMaterialName(name)) throw new Error(`Unbekanntes Material „${name}“ in der GLB. Bekannt: ${MATERIAL_NAMES.join(", ")}`);
        checkShard(name, mesh);
        const shape = mesh.userData.liquid as LiquidShape | undefined;
        if (shape && !canFlow(name)) throw new Error(`liquid.not-glowing: Die Flüssigkeit „${mesh.name}“ trägt „${name}“, sie braucht „leuchten-…“`);
        mesh.material = shape ? library.liquid(name as GlowName, shape) : entry(name).material;
        evenOut(mesh.geometry, name);
        mesh.castShadow = mesh.userData.castShadow !== false && !SHADOWLESS.test(name);
        mesh.receiveShadow = receives(name);
      });
    },
    dispose() { stop(); for (const { material } of made.values()) material.dispose(); for (const m of [...liquids.values(), ...changed.values(), ...snowed.values(), ...faded.values()]) m.dispose(); for (const all of [made, liquids, changed, snowed, faded]) all.clear(); },
  };
  return library;
}
