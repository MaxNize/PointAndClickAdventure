// Regler der Bildkette, die sich im Betrieb ohne neue Programme ändern lassen. Sie gehören keiner Fassung der Kette und
// überstehen deshalb jeden Umbau.
import { Color, type DirectionalLight } from "three/webgpu";
import { uniform } from "three/tsl";

export const createControls = (sun?: DirectionalLight) => ({
  exposure: uniform(1), focusDistance: uniform(9), /** Stärke der Tiefenschärfe. 0 zeichnet keinen ihrer Durchgänge. */
  blur: uniform(0), bloomStrength: uniform(0.22), aoStrength: uniform(0.9), /** Kontaktschatten, setzt src/app/contactLight.ts */ contactStrength: uniform(0.92), godrayStrength: uniform(0.55),
  /** Farbe des Dunsts, Vorgabe Sonnenfarbe. Röter als die Sonne, sonst wirkt er über Violett oliv. */
  godrayColor: uniform(sun ? sun.color.clone() : new Color(1, 1, 1)),
  vignette: uniform(0.35),
  /** Bewegungsunschärfe: Verschlusszeit geteilt durch die Zeit seit dem vorigen Bild (`shutterShare`). 0 schaltet sie ab, ohne neues Programm. */
  shutter: uniform(0),
});
export type Controls = ReturnType<typeof createControls>;
