// Wer Schatten wirft und fängt, nach dem Namen des Materials (library.ts).
import type { MaterialName } from "./names.ts";

/** Werfen und fangen keinen Schatten. */
const SHADOWLESS = /^(glas|leuchten|schnitt|wasser|himmel|bild)/;

/** Im Gesicht liegt kein Schlagschatten, sonst zeichnen Pony und Mütze harte Kanten hinein. */
const UNSHADED = /^figur-(gesicht|glanz)$/;
/** Liegender Schnee wirft keinen, fängt aber jeden: Sonst fehlten auf ihm die Schatten von Tor und Figuren. */
export const receives = (name: MaterialName) => name === "wasser-schnee" || (!SHADOWLESS.test(name) && !UNSHADED.test(name));
export const castsShadow = (name: MaterialName): boolean => !SHADOWLESS.test(name);
