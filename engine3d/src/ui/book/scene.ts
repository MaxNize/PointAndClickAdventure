// Kleine Szene für das Buch vor der Kamera: eigenes Licht mit Schatten und ein eigenes Bild mit vierfacher Kantenglättung. Sie hängt
// an keinem Raum, deshalb bekommt der Hauptpass kein neues Programm. Zu belegt sie fast keinen Speicher.
import { Color, DirectionalLight, HalfFloatType, HemisphereLight, LinearFilter, type Matrix4, PerspectiveCamera, RenderTarget, Scene, type Node, type WebGPURenderer } from "three/webgpu";
import { color, Fn, If, lights as lightsNode, mix, screenUV, smoothstep, texture, uniform, vec2, vec4 } from "three/tsl";
import { createLibrary } from "../../materials/library.ts";
import type { LoadedAsset } from "../../world/assets.ts";
import { environment } from "../items/environment.ts";
import { createBody } from "./body.ts";
import type { Stand } from "./motion.ts";
import { cameraFor, PLACE, stand } from "./view.ts";

const SHADOW = 2048;
const ROOM = new Color(0xff8f62), READ = new Color(0xfff0dc);

function lamps() {
  const sun = (tint: number, power: number, at: [number, number, number]) => { const l = new DirectionalLight(tint, power); l.position.set(...at).add(PLACE); l.target.position.copy(PLACE); return l; };
  const key = sun(0xfff0dc, 2.7, [-0.34, 0.5, 0.62]), { shadow } = key;
  key.castShadow = true;
  Object.assign(shadow.camera, { left: -0.36, right: 0.36, top: 0.3, bottom: -0.3, near: 0.2, far: 1.8 });
  shadow.mapSize.set(SHADOW, SHADOW); shadow.bias = -0.0004; shadow.normalBias = 0.0012; shadow.radius = 4;
  return [key, sun(0xff9a5a, 0.55, [0.8, 0.25, 0.1]), sun(0x8f7ad8, 0.5, [0.2, -0.7, 0.5]), new HemisphereLight(0xfff1e0, 0x5a4648, 1.0)] as const;
}

/** Das eigene Bild und seine Schicht über dem Raum. Sie hängt von Anfang an in der Bildkette: Käme sie später dazu, hielte deren neues Programm das Spiel an. */
export function createPicture() {
  const target = new RenderTarget(4, 4, { type: HalfFloatType, samples: 4, minFilter: LinearFilter, magFilter: LinearFilter, generateMipmaps: false });
  const shown = uniform(0), dim = uniform(0), image = texture(target.texture);
  return {
    target, shown, dim,
    /** Schicht über dem fertigen Bild. Der Raum dahinter wird dunkel, wie hinter der Doppelseite. */
    overlay: Fn(() => {
      const out = vec4(0).toVar();
      If(dim.add(shown).greaterThan(0.002), () => {
        const far = screenUV.sub(vec2(0.5, 0.46)).length(), cover = mix(0.66, 0.9, smoothstep(0.1, 0.75, far)).mul(dim), ground = mix(color(0x180b06), color(0x060303), smoothstep(0, 0.7, far));
        const item = (image.sample(screenUV) as unknown as { level(l: number): Node<"vec4"> }).level(0).mul(shown), alpha = item.a.add(cover.mul(item.a.oneMinus())).max(1e-4);
        out.assign(vec4(item.rgb.add(ground.mul(cover).mul(item.a.oneMinus())).div(alpha), alpha));
      });
      return out;
    })() as unknown as Node<"vec4">,
  };
}
export function createBookScene(renderer: WebGPURenderer, asset: LoadedAsset, { target, shown, dim }: ReturnType<typeof createPicture>) {
  const scene = new Scene(), camera = cameraFor(new PerspectiveCamera(), 16 / 9), lights = lamps(), mirror = environment(renderer), library = createLibrary({ lights: lightsNode([...lights]) });
  // Guttas Beschläge sind Kupfer. In den Räumen macht das rote Licht sie dazu, hier das Material.
  library.params("messing").tint.value.setRGB(0.8, 0.42, 0.29); library.params("leder").tint.value.setRGB(0.95, 0.66, 0.56);
  library.apply(asset.root);
  const body = createBody(asset);
  scene.environment = mirror.texture; scene.environmentIntensity = 0.42;
  for (const l of lights) scene.add(l, ...("target" in l ? [l.target] : []));
  scene.add(body.root);
  const old = new Color();

  /** Führt etwas mit dem eigenen Ziel aus und lässt den Renderer zurück, wie er war. */
  const into = <T>(run: () => T): T => {
    const before = renderer.getRenderTarget(), alpha = renderer.getClearAlpha();
    renderer.getClearColor(old as never); renderer.setClearColor(0x000000, 0); renderer.setRenderTarget(target);
    try { return run(); } finally { renderer.setRenderTarget(before); renderer.setClearColor(old, alpha); }
  };
  return {
    body, camera, shown, dim,
    /** Stellt das Buch zwischen seinen Ausgangspunkt und den Platz vor der Kamera, beides aus Sicht der Kamera. */
    place(from: Matrix4, at: Stand, register: boolean) {
      const { near } = at;
      stand(body.root, from, at, register);
      // In den Händen steht es noch im Licht des Raums, erst vor der Kamera wird es zum Lesen hell.
      lights[0].color.lerpColors(ROOM, READ, near); lights[0].intensity = 1.5 + 1.2 * near; lights[3].intensity = 0.3 + 0.7 * near; scene.environmentIntensity = 0.2 + 0.22 * near;
    },
    /** Stellt Bild und Kamera auf diese Größe. Wahr, wenn sich etwas geändert hat. */
    fit(width: number, height: number): boolean {
      if (target.width === width && target.height === height) return false;
      target.setSize(width, height); cameraFor(camera, width / height);
      return true;
    },
    draw() {
      into(() => renderer.render(scene, camera));
    },
    /** Übersetzt alles im Hintergrund. */
    async compile() { await into(() => renderer.compileAsync(scene, camera)); },
    /** Ein kleines Bild: Erst danach stehen auch die Programme des Schattens. */
    probe() { this.fit(64, 36); this.draw(); },
    /** Gibt das große Bild frei. */
    rest() { shown.value = dim.value = 0; if (target.width > 64) target.setSize(4, 4); },
    dispose() { library.dispose(); mirror.dispose(); target.dispose(); },
  };
}
export type BookScene = ReturnType<typeof createBookScene>;
