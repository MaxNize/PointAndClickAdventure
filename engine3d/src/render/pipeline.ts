// Bildkette mit Umbau im Betrieb. Vorn steht der Hauptpass (Farbe, Normale, Bewegung), dahinter die Kette aus chain.ts.
// Wechselt ein Effekt, entsteht eine neue Kette am selben Hauptpass. Er behält seinen `mrt()`-Knoten, denn daran hängen in
// three die Programme aller Materialien. Nur wenn die Ziele des Hauptpasses andere werden (Mittel ohne Normalen), bekommt
// er eine neue Fassung, und die Materialien werden im Hintergrund übersetzt.
// Eine neue Kette zeichnet zuerst ein Probebild ins Leere. Erst wenn das ohne Fehler steht, löst sie die alte ab.
import { BlendMode, HalfFloatType, MaterialBlending, Matrix4, RenderPipeline, RenderTarget, RGBAFormat, UnsignedByteType } from "three/webgpu";
import type { DirectionalLight, Light, MRTNode, Node, Object3D, PassNode, PerspectiveCamera, Scene, TextureNode, WebGPURenderer } from "three/webgpu";
import { float, packNormalToRGB, mix, mrt, normalView, output, pass, texture, vec2, vec4, velocity } from "three/tsl";
import { fineness } from "../materials/filter.ts";
import { mirrorCode } from "./mirror.ts";
import { usableFilter } from "./antialias.ts";
import { buildChain, chainKey, needsNormals, type Chain } from "./chain.ts";
import { createControls, type Controls } from "./controls.ts";
import { createCutWatch } from "./cut.ts";
import { createGrade, type Grade, type Grading } from "./grade.ts";
import { createTargetHolder } from "./holdTargets.ts";
import type { Quality } from "./quality.ts";
import type { ContactSource } from "./contact.ts";
import { sortOpaque } from "./drawOrder.ts";
import type { FloorEffects, FloorSource } from "./floorMirror.ts";
import { drawnOverlay } from "./overlayNode.ts";
import { shadowBox, type ShaftSource } from "./shafts.ts";
import { moveVelocityToVertices } from "./velocity.ts";
import { watchPrograms } from "./watchPrograms.ts";

/** Als `mrtNode` an ein Material gehängt: Diese Fläche spiegelt wie Öl, wenn die Stufe es kann. */
export const reflectiveMrt = () => mrt({ normal: vec4(packNormalToRGB(normalView), mirrorCode(float(0.95), float(0))) });

export type PipelineOptions = {
  renderer: WebGPURenderer;
  scene: Scene;
  camera: PerspectiveCamera;
  quality: Quality;
  /** Licht für die Lichtbahnen, so weit seine Schattenkarte reicht. Es muss Schatten werfen. Das Spiel setzt es je Raum über `setShafts`. */
  sun?: DirectionalLight;
  /** Ohne zeitliche Glättung, nur zum Messen und Vergleichen. */
  noTemporal?: boolean;
  /** Nur zum Prüfen: „velocity“ zeigt die Bewegungsvektoren, „still“ setzt sie auf null (so sähen Schlieren aus). */
  debug?: "velocity" | "still";
  /** `false`: ganz ohne Bildstimmung, nur zum Messen. Neutral ist auch mit ihr bildgleich. */
  grade?: Grade | false;
  /** Darf das Bild jetzt kurz stocken? Während Fahrten und Zwischensequenzen nicht, dann wartet der Umbau. Vorgabe: immer. */
  calm?: () => boolean;
  /** Nur für Tests */
  build?: typeof buildChain;
};

export type PipelineHooks = {
  /**
   * Legt ein Bild über das fertige Bild, z. B. Schlieren oder Blende. Gibt eine Funktion zum Entfernen zurück. Mit `graded`
   * (Vorgabe) gehört es zur Szene und bekommt die Bildstimmung. Ohne liegt es darüber, wie Saum und Nahansicht.
   * `draw` zeichnet, was `node` liest, einmal je Bild und erst nach dem Hauptpass. Wer `sceneDepth` liest, muss hier zeichnen.
   * Vorher steht dort die Tiefe des vorigen Bildes oder die des Aufwärmens (warmPass.ts), das Teile fremder Räume in dasselbe
   * Ziel zeichnet: Dann verdeckt nichts mehr, und Wasser scheint durch Figuren.
   */
  addOverlay(node: Node<"vec4">, options?: { draw?: () => void; graded?: boolean }): () => void;
  /** Bildstimmung ab dem nächsten Bild. Nur Werte, kein neues Programm. Setzt features/mood. */
  setGrading(grading: Grading): void;
  /** Teilchen mit eigenem Durchgang, die auch im Spiegelbild des Bodens stehen sollen. In jedem Bild neu gefragt. */
  setFloorEffects(effects: (() => Omit<FloorEffects, "depth">) | undefined): void;
};

export type Pipeline = PipelineHooks & {
  render(): void;
  /**
   * Stellt auf andere Güte um. Innenauflösung und Probenzahl gelten ab dem nächsten Bild, andere Teile nach dem Umbau.
   * `true`, sobald sie gilt. `false`, wenn der Umbau scheitert (`gfx.switch-failed`, die alte Kette bleibt) oder ein
   * neuerer Wunsch ihn überholt.
   */
  apply(quality: Quality): Promise<boolean>;
  /** Welches Licht im Dunst steht. Nur Werte, kein neues Programm. `undefined`: keine Lichtbahnen, keine Kosten. */
  setShafts(source: ShaftSource | undefined): void;
  /** Welches Licht Kontaktschatten wirft. Nur Werte. `undefined`: keine, ohne Kosten. */
  setContact(source: ContactSource | undefined): void;
  /** Welcher Boden den Raum spiegelt. Nur Werte. `undefined`: keiner, ohne Kosten. */
  setFloor(source: FloorSource | undefined): void;
  /** Kantenfilter bereit. Vorher zeigt `render` das ungeglättete Bild, deshalb wartet das Laden darauf. */
  readonly smoothed: boolean;
  dispose(): void;
  /** Tiefe der Szene in Innenauflösung, für Masken über dem fertigen Bild (highlight.ts). In `draw` von `addOverlay` ist sie die des laufenden Bildes, sonst die des vorigen. Derselbe Knoten über jeden Umbau hinweg. */
  readonly sceneDepth: TextureNode;
  readonly scenePass: PassNode;
  readonly controls: Controls;
};

type Version = { quality: Quality; full: boolean; scenePass: PassNode; chain: Chain; post: RenderPipeline };
type Pending = Version & { rehearsals: number; state: "wartet" | "prüft" | "steht"; done: (ok: boolean) => void };

/** So viele Bilder, bis alle Programme stehen: Beim Übersetzen des ersten fordern die Effekte von three ihre Materialien noch einmal neu an. */
const WARM_FRAMES = 2;

/** Zeigt für `run` alles, was gerade nicht im Bild ist, damit auch dessen Programme entstehen. Lampen bleiben, wie sie sind. */
function withEverything<T>(scene: Scene, run: () => T): T {
  const hidden: Object3D[] = [], culled: Object3D[] = [];
  scene.traverse((o) => {
    if (!o.visible && !(o as Light).isLight) hidden.push(o);
    if (o.frustumCulled) culled.push(o);
  });
  for (const o of hidden) o.visible = true;
  for (const o of culled) o.frustumCulled = false;
  try { return run(); } finally { for (const o of hidden) o.visible = false; for (const o of culled) o.frustumCulled = true; }
}

export function createPipeline({ renderer, scene, camera, quality: start, sun, noTemporal = false, debug, grade = createGrade(), calm = () => true, build = buildChain }: PipelineOptions): Pipeline {
  const controls = createControls(sun), overlays: { node: Node<"vec4">; graded: boolean }[] = [], order = sortOpaque(renderer, camera), jumped = createCutWatch(camera), hold = createTargetHolder();
  const usable = (q: Quality): Quality => {
    const antialias = usableFilter(renderer, q.antialias);
    return { ...q, antialias, ...(antialias === "traa" && { renderScale: 1 }) }; // TRAA kann nicht hochskalieren
  };
  let shafts: ShaftSource | undefined = sun && shadowBox(sun), contact: ContactSource | undefined = shafts && { ...shafts, glow: shafts.lamp };

  let floor: FloorSource | undefined, floorEffects: (() => Omit<FloorEffects, "depth">) | undefined;
  if (!noTemporal) moveVelocityToVertices();
  // Je Satz von Zielen genau ein Knoten: three merkt sich die Programme unter seiner Nummer.
  const nodes = new Map<boolean, MRTNode | null>();
  const mrtFor = (full: boolean) => {
    if (!nodes.has(full)) {
      const targets: Record<string, Node> = { output };
      if (full) targets.normal = vec4(packNormalToRGB(normalView), 0); // Alpha: spiegelt
      if (!noTemporal) targets.velocity = vec4(debug === "still" ? vec2(0) : velocity, 0, 1);
      const node = Object.keys(targets).length > 1 ? mrt(targets) : null;
      // Wie die Farbe gemischt: Staub (dust.ts) lässt so die Bewegung hinter ihm stehen. Sonst überschreibt er sie, und auf gehenden Figuren stehen Punkte.
      node?.setBlendMode("velocity", new BlendMode(MaterialBlending));
      // Durchsichtiges lässt so die Normale der Fläche dahinter stehen (Deckkraft 0). Auch die Tiefe ist ihre: Sonst rechnet die Verdeckung mit zwei verschiedenen Flächen.
      node?.setBlendMode("normal", new BlendMode(MaterialBlending));
      nodes.set(full, node);
    }
    return nodes.get(full)!;
  };
  const createPass = (full: boolean): PassNode => {
    const scenePass = hold(pass(scene, camera, { samples: 0 })), targets = mrtFor(full);
    if (targets) scenePass.setMRT(targets);
    if (full) scenePass.getTexture("normal").type = UnsignedByteType;
    if (!noTemporal) {
      const moves = scenePass.getTexture("velocity");
      moves.type = HalfFloatType;
      moves.format = RGBAFormat; // zwei Werte genügten, aber die Mischung unten braucht die Deckkraft
    }
    return scenePass;
  };
  // Die Kantenglättung verschiebt die Projektion für die Dauer der ganzen Bildkette. Überlagerungen glättet sie nicht, sie würden damit zittern.
  const plain = new Matrix4(), shifted = new Matrix4();
  const steady = (run: () => void) => () => {
    const { projectionMatrix: now, projectionMatrixInverse: inverse } = camera;
    shifted.copy(now);
    now.copy(plain); inverse.copy(plain).invert();
    try { run(); } finally { now.copy(shifted); inverse.copy(shifted).invert(); }
  };
  const compose = ({ chain, post }: Version) => {
    const stack = (below: Node<"vec4">, graded: boolean) => overlays.filter((o) => o.graded === graded).reduce<Node<"vec4">>((under, { node }) => vec4(mix(under.rgb, node.rgb, node.a), 1), below);
    const scene = stack(chain.output, true);
    post.outputNode = stack(grade ? grade.node(scene) : scene, false);
    post.needsUpdate = true;
  };
  const wantsFull = (q: Quality) => q.normals || needsNormals(q);
  const create = (quality: Quality, scenePass: PassNode, full: boolean): Version => {
    const version = { quality, full, scenePass, chain: build({ scenePass, camera, controls, quality, shafts: () => shafts, contact: () => contact, floor: () => floor, floorEffects: () => floorEffects && { ...floorEffects(), depth: sceneDepth }, noTemporal, debug }), post: new RenderPipeline(renderer) };
    compose(version);
    return version;
  };
  const tune = (version: Version, quality: Quality) => { version.quality = quality; version.scenePass.setResolutionScale(quality.renderScale); version.chain.tune(quality); };
  const free = (version: Version, keep: PassNode) => { version.chain.dispose(); version.post.dispose(); if (version.scenePass !== keep) version.scenePass.dispose(); };

  let active = create(usable(start), createPass(wantsFull(start)), wantsFull(start)), smoothed = false;
  tune(active, active.quality);
  let next: Pending | undefined;
  // Ein eigener Knoten nur auf die Textur. Der Knoten des Passes zieht den ganzen Hauptpass mit: Wer ihn vor der Bildkette
  // benutzt (Saum, Effekte), zeichnet die Szene dann ohne den Versatz der Kantenglättung, und alle Kanten werden treppig.
  const sceneDepth = texture(active.scenePass.getTexture("depth")) as TextureNode;

  const drop = (version: Pending, reason?: unknown) => {
    if (next === version) next = undefined;
    free(version, active.scenePass);
    if (reason) console.error(`gfx.switch-failed: Die Bildkette ließ sich nicht umbauen, die alte bleibt. ${reason instanceof Error ? reason.message : String(reason)}`);
    version.done(false);
  };
  const draw = ({ chain, post, quality }: Version, warm = false) => {
    fineness.value = noTemporal ? 1 : quality.renderScale; // ohne Verlauf setzt nichts die feinen Muster zusammen, sie flimmerten nur
    plain.copy(camera.projectionMatrix); chain.beforeRender(warm); post.render();
  };
  /** Mit voller Tiefenschärfe und Lichtbahnen, damit auch deren Programme schon beim Laden entstehen und nicht beim ersten Gespräch. */
  const drawAll = (version: Version) => {
    const { blur } = controls, wanted = blur.value;
    blur.value = 1;
    try { draw(version, true); } finally { blur.value = wanted; }
  };
  let drawn = 0;
  /** Ins Leere gezeichnet: Alle Programme entstehen, zu sehen ist nichts. Der Hauptpass dieses Bildes steht schon und läuft nicht noch einmal. */
  const rehearse = (version: Pending) => {
    version.state = "prüft";
    const nowhere = new RenderTarget(4, 4, { depthBuffer: false }), before = renderer.getRenderTarget(), errors = watchPrograms(renderer);
    try {
      renderer.setRenderTarget(nowhere);
      drawAll(version);
    } catch (e) {
      void errors.stop();
      return drop(version, e);
    } finally { renderer.setRenderTarget(before); nowhere.dispose(); }
    void errors.stop().then((found) => { if (next !== version) return; if (found.length) drop(version, found[0]); else {
      // Auch der Kantenfilter muss stehen, sonst käme nach dem Umbau kurz das ungeglättete Bild.
      try { version.state = ++version.rehearsals < WARM_FRAMES || !version.chain.ready() ? "wartet" : "steht"; } catch (e) { drop(version, e); }
    } });
  };

  /** Scheitert der Kantenfilter schon beim Laden, tritt der andere an seine Stelle. */
  const checkFilter = () => {
    try { smoothed = active.chain.ready(); } catch (e) {
      if (next) return;
      console.error(`gfx.filter-failed: Der Kantenfilter ließ sich nicht übersetzen, ein anderer übernimmt. ${e instanceof Error ? e.message : String(e)}`);
      void pipeline.apply(active.quality);
    }
  };

  const pipeline: Pipeline = {
    controls, sceneDepth,
    get smoothed() { return smoothed; },
    get scenePass() { return active.scenePass; },
    render() {
      order.begin();
      if (next?.state === "steht") {
        const old = active, ready = next;
        next = undefined;
        active = ready;
        sceneDepth.value = ready.scenePass.getTexture("depth");
        free(old, ready.scenePass);
        ready.done(true);
      }
      if (jumped()) { active.chain.cut(); next?.chain.cut(); }
      if (drawn++ < WARM_FRAMES) drawAll(active); else draw(active);
      if (!smoothed) checkFilter();
      if (next?.state === "wartet" && calm()) rehearse(next);
    },
    async apply(wanted) {
      const quality = usable(wanted);
      if (next) drop(next);
      const full = wantsFull(quality), same = full === active.full;
      if (same && chainKey(quality) === chainKey(active.quality)) { tune(active, quality); return true; }
      const scenePass = same ? active.scenePass : createPass(full);
      let version: Version;
      try { version = create(quality, scenePass, full); } catch (e) {
        if (!same) scenePass.dispose();
        console.error(`gfx.switch-failed: Die Bildkette ließ sich nicht aufbauen, die alte bleibt. ${e instanceof Error ? e.message : String(e)}`);
        return false;
      }
      version.chain.tune(quality);
      scenePass.setResolutionScale(quality.renderScale);
      // Teilen sich beide Ketten den Hauptpass, gilt die Innenauflösung sofort auch für die alte.
      if (same) active.chain.tune({ ...active.quality, renderScale: quality.renderScale });
      return new Promise<boolean>((done) => {
        const wish: Pending = { ...version, rehearsals: 0, state: "prüft", done };
        next = wish;
        if (same) { wish.state = "wartet"; return; }
        // Neue Ziele heißt neue Programme für jedes Material. Das läuft nebenher, die alte Kette zeichnet weiter.
        withEverything(scene, () => scenePass.compileAsync(renderer)).then(() => { if (next === wish) wish.state = "wartet"; }, (e: unknown) => { if (next === wish) drop(wish, e); });
      });
    },
    setShafts(source) { shafts = source; },
    setContact(source) { contact = source; },
    setFloor(source) { floor = source; },
    setFloorEffects(effects) { floorEffects = effects; },
    setGrading(grading) { if (grade) grade.set(grading); },
    addOverlay(image, { draw: paint, graded = true } = {}) {
      const layer = { node: paint ? drawnOverlay(image, steady(paint)) : image, graded };
      const refresh = () => { compose(active); if (next) compose(next); };
      overlays.push(layer);
      refresh();
      return () => { overlays.splice(overlays.indexOf(layer), 1); refresh(); };
    },
    dispose() {
      if (next) drop(next);
      free(active, active.scenePass);
      active.scenePass.dispose();
    },
  };
  return pipeline;
}
