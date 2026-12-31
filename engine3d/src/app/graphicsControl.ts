// Wendet die Grafikeinstellungen im laufenden Spiel an: Bildkette, Ausgabe, Schattenkarten, Filterung der Oberflächen. Den Bildtakt liest die
// Bildschleife (startGame.ts) selbst, die Teilchen baut features/effects.
import type { Camera, DirectionalLight, Light, Object3D } from "three/webgpu";
import type { Runtime } from "@engine/core/runtime/runtime.ts";
import { anisotropy, coarseness } from "../materials/filter.ts";
import { occlusion, refraction, setSheen } from "../materials/switches.ts";
import type { Antialias } from "../render/antialias.ts";
import type { Pipeline } from "../render/pipeline.ts";
import { COARSENESS, SHADOWS } from "../render/quality.ts";
import type { Transit } from "../world/transit.ts";
import { qualityOf, type GraphicsSettings } from "./graphics.ts";
import type { GraphicsStore } from "./graphicsStore.ts";

/** So lange (ms) nach einem Schnitt der Kamera wartet der Umbau, sonst fällt das Stocken in den Schnitt. */
const AFTER_CUT = 500;

/** Darf das Bild kurz stocken? Nicht während einer Fahrt, einer Zwischensequenz oder gleich nach einem Schnitt. */
export function createCalm({ runtime, transit, camera, now = () => performance.now() }: { runtime: Pick<Runtime, "state">; transit: Pick<Transit, "active">; camera: Pick<Camera, "userData">; now?: () => number }): () => boolean {
  let shot: unknown, since = -Infinity;
  return () => {
    if (camera.userData.shot !== shot) { shot = camera.userData.shot; since = now(); }
    return !transit.active && !runtime.state.cutscenes.length && now() - since >= AFTER_CUT;
  };
}

/** Kantenlänge der Schattenkarten im Verhältnis zu der, mit der die Lampen gebaut sind. Nur ein Wert, kein neues Programm. Gilt für die Lampen, die gerade stehen. */
export function createShadowSizes(lamps: Object3D): (shadows: GraphicsSettings["shadows"]) => void {
  // Schwach gehalten: Lampen gehen mit ihrem Raum, manche kommen als dasselbe Objekt wieder.
  const full = new WeakMap<DirectionalLight, number>();
  return (shadows) => lamps.traverse((o) => {
    const light = o as DirectionalLight;
    if (!(o as Light).isLight || !light.castShadow) return;
    const size = full.get(light) ?? light.shadow.mapSize.width;
    full.set(light, size);
    light.shadow.mapSize.setScalar((size * SHADOWS[shadows].size) / SHADOWS.hoch.size);
  });
}

/** Stand der letzten Änderung. `gescheitert`: Die alte Kette zeichnet weiter. Passt zu `useSyncExternalStore`. */
export type Rebuild = { readonly state: "fertig" | "umbau" | "gescheitert"; subscribe(listener: () => void): () => void };

/** Erst aufrufen, wenn die Lampen der Räume vom Start stehen. `newLamps`: Ein Raum kam dazu, seine Lampen nehmen die eingestellte Stufe an. Nach `features.enter` und vor dem nächsten Bild aufrufen. */
export function applyGraphics({ graphics, pipeline, lamps, resize, antialias, newPass }: { graphics: GraphicsStore; pipeline: Pick<Pipeline, "apply" | "scenePass">; /** Der Hauptpass ist ein anderer, der alte schon frei: Aufbauten für ihn sind wertlos (keepPrograms.ts, `clear`). */ newPass?(): void; /** Alles, worunter Lampen stehen (`stage.lamps`) */ lamps: Object3D; resize(): void; antialias?: Antialias | "aus" | undefined }): Rebuild & { newLamps(): void } {
  const setShadows = createShadowSizes(lamps);
  const listeners = new Set<() => void>();
  let state: Rebuild["state"] = "fertig", turn = 0;
  const report = (next: Rebuild["state"]) => { if (next !== state) { state = next; for (const l of [...listeners]) l(); } };
  let now = graphics.values, pass = pipeline.scenePass;
  const setMaterials = () => { anisotropy.value = now.anisotropy; coarseness.value = COARSENESS[now.surface]; refraction.value = now.glass ? 1 : 0; occlusion.on = now.indirect !== "aus"; setSheen(now.sheen); };
  setShadows(now.shadows);
  setMaterials();
  graphics.subscribe(() => {
    const before = now;
    now = graphics.values;
    if (now.output !== before.output) resize();
    if (now.shadows !== before.shadows) setShadows(now.shadows);
    setMaterials();
    const mine = ++turn;
    report("umbau");
    // Ein neuerer Wunsch überholt diesen, dann zählt nur dessen Ergebnis.
    void pipeline.apply(qualityOf(now, antialias)).then((ok) => { if (pass !== pipeline.scenePass) { pass = pipeline.scenePass; newPass?.(); } if (mine === turn) report(ok ? "fertig" : "gescheitert"); });
  });
  return { newLamps: () => setShadows(now.shadows), get state() { return state; }, subscribe(listener) { listeners.add(listener); return () => void listeners.delete(listener); } };
}
