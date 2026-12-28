// Start des Spiels: nur Räume des Prologs. Der erste fehlt mit Absicht, ihn zeigt die Eröffnung.
import corridorDark from "./bilder/korridor-dunkel.avif";
import corridorLit from "./bilder/korridor-hell.avif";
import nightDark from "./bilder/korridor-nacht-dunkel.avif";
import nightLit from "./bilder/korridor-nacht-hell.avif";
import corridorFront from "./bilder/korridor-vorn.avif";
import chamberDark from "./bilder/zimmer-dunkel.avif";
import chamberLit from "./bilder/zimmer-hell.avif";
import type { Occasion } from "./occasion.ts";

export const START: Occasion = { pictures: [{ dark: corridorDark, lit: corridorLit, front: corridorFront }, { dark: chamberDark, lit: chamberLit }, { dark: nightDark, lit: nightLit }] };
