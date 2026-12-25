// Vitrine der Gegenstände: eigene kleine Szene mit eigenem Licht, gezeichnet vom Renderer des Spiels. Jeder Gegenstand
// steht zweimal darin, mit gemeinsamen Netzen: im Fach (eine Reihe, eine Kamera, ein Durchgang) und groß zum Ansehen.
import {
  BackSide, BoxGeometry, Color, DirectionalLight, Group, HalfFloatType, HemisphereLight, LinearFilter, Mesh, MeshBasicNodeMaterial, OrthographicCamera, PerspectiveCamera, PMREMGenerator, RenderTarget,
  Scene, type Camera, type WebGPURenderer,
} from "three/webgpu";
import { lights as lightsNode } from "three/tsl";
import { createLibrary } from "../../materials/library.ts";
import type { LoadedAsset } from "../../world/assets.ts";
import { only as alone } from "../../world/warmup.ts";
import { fitScale, measureItem, TILT } from "./turntable.ts";

/** Steht nur in der Galerie unter dem Siegel, nicht in der Tasche */
const STAND = "part:halter";
const FAR = 20;

/** Lichtschein für Spiegelungen: helles Feld vorn oben, glühendes Fenster links, violetter Grund */
function environment(renderer: WebGPURenderer) {
  const scene = new Scene();
  const panel = (size: [number, number, number], at: [number, number, number], tint: number, power: number, inside = false) => {
    const mesh = new Mesh(new BoxGeometry(...size), new MeshBasicNodeMaterial({ color: new Color(tint).multiplyScalar(power), ...(inside ? { side: BackSide } : {}) }));
    mesh.position.set(...at);
    scene.add(mesh);
    return mesh;
  };
  const panels = [
    panel([10, 7, 10], [0, 0, 0], 0x5a3a40, 0.55, true),
    panel([3.4, 0.1, 2.2], [-0.8, 3, 2.4], 0xffe2b0, 5), panel([5, 2.4, 0.1], [-0.6, 1.9, 4.6], 0xffcf98, 2.4),
    // Von vorn unten: Sonst spiegeln schräge Flächen, die nach unten zeigen (Stern im Siegel), nur den dunklen Grund.
    panel([4.5, 1.2, 0.1], [0.4, -2.2, 4.6], 0xffbf80, 1.5),
    panel([0.1, 3, 2.6], [-4.7, 0.6, -0.6], 0xff9a5a, 2.6), panel([0.1, 2.4, 1], [4.7, 0.4, -2], 0x9a78c8, 1.6),
  ];
  const generator = new PMREMGenerator(renderer), target = generator.fromScene(scene, 0.02);
  generator.dispose();
  for (const p of panels) { p.geometry.dispose(); p.material.dispose(); }
  return target;
}

export type Showcase = ReturnType<typeof createShowcase>;

export function createShowcase(renderer: WebGPURenderer, count: number) {
  const scene = new Scene();
  let mirror: ReturnType<typeof environment> | undefined;
  scene.environmentIntensity = 0.85;
  const sun = (tint: number, power: number, at: [number, number, number]) => { const l = new DirectionalLight(tint, power); l.position.set(...at); return l; };
  const lights = [sun(0xffe0b4, 1.45, [-0.7, 1.1, 1.3]), sun(0xff8a45, 2.2, [-1.2, 0.5, -0.9]), sun(0x8f7ad8, 0.9, [1.3, 0.2, -0.5]), new HemisphereLight(0xffe6c8, 0x5a3348, 0.25)];
  scene.add(...lights);
  const library = createLibrary({ lights: lightsNode(lights) });
  const target = (width: number, height: number) => new RenderTarget(width, height, { type: HalfFloatType, samples: 4, minFilter: LinearFilter, magFilter: LinearFilter, generateMipmaps: false });

  // Ein Fach ist 1 breit, die Fächer stehen nebeneinander ab x = 0.
  const row = target(4, 4), rowCamera = new OrthographicCamera(0, count, 0.5, -0.5, 0.1, 10);
  rowCamera.position.z = 5;
  const large = target(4, 4), largeCamera = new PerspectiveCamera(24, 1, 0.1, 20);
  // Steht von Anfang an davor, sonst übersetzt `compile` für den ersten Gegenstand nichts, und das erste Bild hält alles an.
  largeCamera.position.set(0, -FAR, 2.45);
  const small: (Group | undefined)[] = [], big: (Group | undefined)[] = [];

  /** Hülle, die sich um die Mitte des Gegenstands dreht: außen Neigung, innen Drehung */
  const mount = (root: Group, fit: ReturnType<typeof measureItem>, scale: number) => {
    const turn = new Group(), tilt = new Group();
    root.position.sub(fit.center);
    turn.add(root);
    turn.scale.setScalar(scale);
    tilt.add(turn);
    tilt.visible = false;
    scene.add(tilt);
    return tilt;
  };

  /** Zeichnet mit dem Renderer des Spiels und lässt ihn zurück, wie er war. */
  const old = new Color();
  const draw = (to: RenderTarget, camera: Camera) => {
    const before = renderer.getRenderTarget(), alpha = renderer.getClearAlpha();
    renderer.getClearColor(old as never);
    renderer.setClearColor(0x000000, 0);
    renderer.setRenderTarget(to);
    renderer.render(scene, camera);
    renderer.setRenderTarget(before);
    renderer.setClearColor(old, alpha);
  };
  /** Übersetzt im Hintergrund, was gerade sichtbar ist. Ohne das baut three beim ersten Zeichnen alles nacheinander, und das Bild steht. */
  const compile = (to: RenderTarget, camera: Camera) => {
    const before = renderer.getRenderTarget();
    renderer.setRenderTarget(to);
    // Ziel und Sichtbarkeit liest three sofort, nur das Übersetzen selbst läuft weiter.
    const done = renderer.compileAsync(scene, camera);
    renderer.setRenderTarget(before);
    return done;
  };
  const only = (list: (Group | undefined)[], shown: (i: number) => boolean) => { for (const g of [...small, ...big]) if (g) g.visible = false; list.forEach((g, i) => { if (g) g.visible = shown(i); }); };

  return {
    row, large,
    /** Licht für Spiegelungen, vor dem ersten `add`. Übersetzt sofort, deshalb nicht schon beim Bau. */
    light() { mirror ??= environment(renderer); scene.environment = mirror.texture; },
    add(slot: number, asset: LoadedAsset) {
      const stand = asset.node(STAND), root = asset.root;
      if (stand) stand.visible = false;
      library.apply(root);
      const fit = measureItem(root), copy = root.clone();
      small[slot] = mount(root, fit, fitScale(fit));
      small[slot].position.x = slot + 0.5;
      big[slot] = mount(copy, fit, 0.5 / Math.hypot(fit.radius, fit.halfHeight));
      big[slot].position.set(0, -FAR, 0);
    },
    /** Programme eines Gegenstands, erst fürs Fach, dann fürs Ansehen. Erst danach zeichnen. Netz für Netz, weil three eine begonnene Übersetzung nicht anhält: `rest` wartet, solange nichts stocken darf. */
    async compile(slot: number, where: "row" | "large", rest: () => Promise<void>) {
      const list = where === "row" ? small : big, meshes: Mesh[] = [];
      only(list, (i) => i === slot);
      list[slot]!.traverseVisible((o) => { if ((o as Mesh).isMesh) meshes.push(o as Mesh); });
      for (const mesh of meshes) {
        await rest();
        // Inzwischen kann das Ansehen etwas anderes eingeblendet haben.
        only(list, (i) => i === slot);
        await alone(scene, [mesh], () => (where === "row" ? compile(row, rowCamera) : compile(large, largeCamera)));
      }
    },
    /** Alle Fächer aus `slots` in einem Durchgang. `cell`: Kantenlänge eines Fachs in Bildpunkten */
    drawRow(slots: ReadonlySet<number>, cell: number, angle: (slot: number) => number) {
      row.setSize(cell * count, cell);
      only(small, (i) => slots.has(i));
      for (const i of slots) { const g = small[i]; if (g) { g.rotation.x = TILT; g.children[0]!.rotation.y = angle(i); } }
      draw(row, rowCamera);
    },
    /** `zoom` 1: Der Gegenstand passt in jeder Lage ins Bild */
    drawLarge(slot: number, size: number, yaw: number, pitch: number, zoom: number) {
      const g = big[slot];
      if (!g) return;
      large.setSize(size, size);
      only(big, (i) => i === slot);
      g.rotation.x = pitch;
      g.children[0]!.rotation.y = yaw;
      largeCamera.position.set(0, -FAR, 2.45 / zoom);
      draw(large, largeCamera);
    },
    dispose() { library.dispose(); mirror?.dispose(); row.dispose(); large.dispose(); },
  };
}
