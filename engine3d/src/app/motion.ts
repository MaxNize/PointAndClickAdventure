// „Bewegung verringern“ aus den Einstellungen des Systems, an einer Stelle. `?ruhig=1` schaltet es für Bilder und Tests ein.
let list: MediaQueryList | undefined, forced: boolean | undefined;

/** Je Bild fragen, die Einstellung kann sich im laufenden Spiel ändern. */
export function calmMotion(): boolean {
  if (typeof matchMedia === "undefined" || typeof location === "undefined") return false;
  forced ??= new URLSearchParams(location.search).get("ruhig") === "1";
  list ??= matchMedia("(prefers-reduced-motion: reduce)");
  return forced || list.matches;
}
