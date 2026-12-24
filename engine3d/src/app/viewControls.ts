// Stellt vor jedem Bild ein, was die Szene an der Bildkette ändert: Belichtung, Schärfe und Verschluss.
import type { Controls } from "../render/controls.ts";
import { shutterShare } from "../render/motionBlur.ts";
import type { ViewState } from "../world/context.ts";
import { calmMotion } from "./motion.ts";

/** `dtSec`: Zeit seit dem vorigen Bild, daraus folgt der Weg bei offenem Verschluss */
export function setViewControls(controls: Controls, view: ViewState, dtSec: number): void {
  controls.exposure.value = view.exposure * view.light;
  controls.focusDistance.value = view.focusDistance;
  controls.blur.value = view.blur;
  controls.shutter.value = shutterShare(dtSec, calmMotion());
}
