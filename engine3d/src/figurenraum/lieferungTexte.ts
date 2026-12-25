// Meldungen zu einer Lieferung in der Sprache von Creative: was ist zu ändern? Schlüssel sind die Fehlercodes der Prüfung
// (docs/vertrag/fehlercodes.md und fehlercodes-betrieb.md). Kommt eine Regel dazu, gehört hier ein Satz dazu.

export type Message = { code: string; text: string };
/** Nur zu wissen. Manche haben bewusst keinen Code, denn an der Lieferung ist nichts falsch. */
export type Hint = { code?: string; text: string };

const DEVELOPER = "Gib der Entwicklung mit dieser Meldung Bescheid.";
export const ADVICE: Readonly<Record<string, string>> = {
  "figure.source-missing": "In der Lieferung fehlt etwas. Zu jeder Figur gehören vier Dateien in einem Ordner oder einer ZIP-Datei: <id>.glb, figur.json, materialien.json und steckbrief.json. Eine feine Fassung <id>-fein.glb ist freiwillig.",
  "figure.source-invalid": "Eine Datei der Lieferung stimmt nicht. Berichtige die genannte Stelle und zieh die Lieferung noch einmal herein.",
  "figure.own-asset": "Diese Figur ist im Spiel eigens gebaut und lässt sich nicht einfach ersetzen. Ansehen kannst du deine Fassung trotzdem. Sprich vor der Übergabe mit der Entwicklung.",
  "figure.role-unknown": "Modell und materialien.json passen nicht zusammen. Gib jedem Material in beiden denselben Namen. Was leuchtet, braucht in materialien.json eine Farbe unter „leucht“.",
  "figure.part-twice": "Ein Material hängt an zwei Netzen. Füge im 3D-Programm alles mit diesem Material zu einem Netz zusammen.",
  "figure.skin-mismatch": "Das Skelett passt nicht. Alle Teile müssen am selben Skelett hängen, und exportiert wird in der Ruhehaltung. Fehlt ein Gelenk, ergänze es. Heißt es wie ein Stoff (rock_0_0), berichtige den Namen unter „chains“ in figur.json.",
  "figure.override-unused": "Im Spiel gibt es zu dieser Figur noch eine Anpassung, die zu deiner Lieferung nicht mehr passt. Hast du ein Teil oder eine Bewegung umbenannt, nimm wieder den alten Namen. War es Absicht, sag der Entwicklung Bescheid. Gezeigt wird deine Fassung ohne die Anpassung.",
  "figure.clip-missing": "Eine Bewegung fehlt im Modell. Jede Figur braucht idle, walk und talk, dazu alles, was im Steckbrief steht. Exportiere sie mit oder streiche sie aus dem Steckbrief.",
  "figure.clip-length": "Eine Bewegung ist anders lang als im Steckbrief. Gleiche die Sekunden im Steckbrief an oder kürze die Bewegung.",
  "figure.clip-twice": "figur.json nennt unter „clips“ eine Bewegung, die schon im Modell steckt. Streiche sie dort.",
  "figure.clip-times": "In einer Bewegung springen die Schlüsselbilder zurück. Backe die Bewegung im 3D-Programm neu und exportiere sie noch einmal.",
  "figure.smile-tracks": "Für lächelnde Augen fehlt ein Gelenk oder seine Bewegung. Eine Lieferung braucht smile_l und smile_r nicht. Lass beide weg, das Spiel ergänzt sie.",
  "figure.cloth": "Ein Körperteil geht durch den Stoff, oder Haar steckt im Körper. Mach den Stoff dort weiter oder die Bewegung kleiner.",
  "figure.cloth-rule": `Diese Art Stoff kennt das Spiel noch nicht. Bekannt sind rock, schoss, schuerze, umhang, stola_l, stola_r, hair und bart. Passt einer davon, nenne die Kette so. ${DEVELOPER}`,
  "figure.cloth-accept": `Eine Ausnahme für den Stoff, die im Spiel zu dieser Figur steht, ist zu groß. ${DEVELOPER}`,
  "figure.gait-walk": "Der Gang (walk) fehlt, oder ihm fehlt die Schrittlänge. Trag beim Export unter „stride“ ein, wie viele Meter ein ganzer Schrittzyklus schafft.",
  "figure.gait-sole": "In der Ruhehaltung steht ein Fuß nicht auf dem Boden. Stell die Figur dort mit beiden Sohlen auf Höhe 0 und exportiere sie noch einmal. An der Bewegung walk liegt es nicht.",
  "figure.gait-reach": `Beim Gehen müsste das Bein länger sein, als es ist. Mach die Schritte kürzer. ${DEVELOPER}`,
  "figure.gait-slip": "Der Fuß rutscht beim Gehen. Halte ihn vom Aufsetzen bis zum Abheben fest am Boden, oder gleiche die Schrittlänge „stride“ an.",
  "figure.gait-accept": `Eine Ausnahme für den Gang, die im Spiel zu dieser Figur steht, ist zu groß. ${DEVELOPER}`,
  "figure.extend-lost": `Im Spiel bekommt diese Figur noch eigene Bewegungen und Teile dazu, und die vertragen sich nicht mit deiner Lieferung. Meist heißt etwas Neues bei dir genauso wie dort. Hast du es mit Absicht ergänzt, bleibt es, und die Entwicklung räumt ihre Fassung weg. Gezeigt wird deine Fassung ohne die Ergänzungen aus dem Spiel. ${DEVELOPER}`,
  "figure.stage-bone": `Das Spiel baut für diese Figur eigene Bewegungen auf deinem Skelett, und dafür fehlt jetzt ein Gelenk. Hast du es umbenannt oder weggelassen, nimm wieder den alten Namen. Gezeigt wird deine Fassung ohne diese Bewegungen. War es Absicht: ${DEVELOPER}`,
  "figure.stage-reach": `Das Spiel baut für diese Figur eigene Bewegungen, und darin kommt jetzt eine Hand oder ein Fuß nicht mehr bis an die richtige Stelle. Meist sind Arme, Beine oder der Gegenstand in der Hand anders lang als vorher. Gezeigt wird deine Fassung ohne diese Bewegungen. War die Änderung Absicht: ${DEVELOPER}`,
  "figure.hand-busy": "In der rechten Hand steckt schon etwas, aber mit ihr greift die Figur. Trag in figur.json \"reach\": \"l\" ein und lass sie in der Bewegung reach mit links greifen.",
  "figure.anchor-missing": `Ein Ansatzpunkt für Hand, Blick oder Sprechblase fehlt. Prüfe die Gelenke eye_l, eye_r, middle_l_0 und middle_r_0. ${DEVELOPER}`,
  "figure.triangles": "Das Modell hat zu viele Dreiecke. Vereinfache es dort, wo man es kaum sieht. Ist die Figur wichtiger als eingetragen, sprich mit der Entwicklung.",
  "figure.fine-mismatch": "Die feine Fassung passt nicht zur normalen. Beide brauchen dasselbe Skelett, dieselben Materialnamen und dieselbe Größe, nur die Zahl der Dreiecke ist anders. Am einfachsten exportierst du beide aus derselben Datei.",
  "figure.fine-missing": "Nur zur Info, an deiner Lieferung ist nichts falsch: Von dieser Figur gibt es eine Fassung. Sie steht im Spiel in beiden Einstellungen, Normal und Fein. Wenn du magst, leg für schnelle Rechner eine zweite mit mehr Einzelheiten daneben.",
  "figure.meshes": "Die Figur besteht aus zu vielen verschiedenen Materialien. Fasse ähnliche zusammen.",
  "figure.prop-sink": "In einer Bewegung steckt ein Teil im Boden, meist etwas in der Hand. Heb es dort an.",
  "figure.prop-lift": `Der Gegenstand in der Hand steckt zu tief im Boden, um ihn im Spiel anzuheben. Heb ihn in der Bewegung selbst an. ${DEVELOPER}`,
  "figure.source-changed": `Eine Datei im Spiel passt nicht mehr zu ihrer Herkunft. An deiner Lieferung liegt es nicht. ${DEVELOPER}`,
  "delivery.name-mismatch": "Der Ordner oder die ZIP-Datei heißt anders als die Figur im Steckbrief. Benenne beides gleich.",
  "delivery.path-forbidden": "Die ZIP-Datei enthält Pfade, die aus ihrem Ordner herausführen. Pack die Figur neu ein.",
  "delivery.too-large": "Die Lieferung ist zu groß. Nimm weniger Figuren auf einmal und lass Arbeitsdateien weg.",
  "delivery.busy": "Es läuft noch eine Prüfung. Warte, bis sie fertig ist, und versuch es dann noch einmal.",
  "delivery.unreadable": `Das Modell lässt sich nicht lesen. Exportiere es noch einmal als GLB. Hilft das nicht: ${DEVELOPER}`,
  "delivery.check-failed": `Die Prüfung ist abgebrochen. Versuch es noch einmal. Hilft das nicht: ${DEVELOPER}`,
  "delivery.server-gone": "Der Figurenraum läuft nicht mehr. Sieh im Fenster nach, in dem du ihn gestartet hast, und starte ihn neu.",
  "delivery.gone": "Diese Lieferung liegt nicht mehr bereit. Zieh sie noch einmal herein.",
  "delivery.origin-forbidden": "Der Figurenraum nimmt nur Dateien von seiner eigenen Seite an. Öffne ihn über die Adresse, die beim Start erscheint.",
  "delivery.request-invalid": "Beim Hochladen ging etwas verloren. Zieh die Lieferung noch einmal herein.",
};

/** Regeln, die bisher nur Text melden. Sie laufen alle unter `delivery.rule`. */
const RULE = "delivery.rule", BY_TEXT: readonly (readonly [RegExp, string])[] = [
  [/draco|meshopt|ktx2/i, "Das Modell ist komprimiert. Exportiere die GLB ohne Kompression."],
  [/^Gelenke fehlen/, "Dem Skelett fehlen Pflichtgelenke. Ergänze sie oder benenne deine Gelenke so."],
  [/Gelenke, erlaubt sind/, "Das Skelett hat zu viele Gelenke. Nimm weniger, etwa für Stoff und Haar."],
  [/Fuß rutscht/, ADVICE["figure.gait-slip"]!],
  [/walk ohne extras\.stride/, ADVICE["figure.gait-walk"]!],
  [/nennt extras\.stride|extras\.stride ist keine Zahl/, "Eine Bewegung trägt eine falsche Schrittlänge „stride“. idle und talk laufen im Stand und haben keine, sonst ist es eine Zahl in Metern. Berichtige sie beim Export."],
  [/Sohle steckt|Keine Sohle/, "Die Füße stehen nicht richtig auf dem Boden. In Ruhe und in jeder Bewegung ist die Sohle auf Höhe 0."],
  [/breit in Ruhe/, `Die Figur ist in Ruhe breiter, als das Spiel für sie vorsieht. „maxWidth“ in deiner figur.json ändert daran nichts, die Zahl steht im Spiel. ${DEVELOPER}`],
  [/durch den Rock|im Rock|durch die Schleppe/, ADVICE["figure.cloth"]!],
  [/^Clip „.*“ (fehlt|dauert)/, "Eine Bewegung fehlt oder ist anders lang als unter „clips“ in figur.json. Gleiche beides an."],
  [/kein Gelenk „|Kette .* gibt es nicht/, "figur.json nennt unter „chains“ oder „capsules“ ein Gelenk, das das Skelett nicht hat. Berichtige den Namen."],
];

/** `figure.override-unused` meldet auch, dass eine hingenommene Schwäche weg ist. Dann ist die Figur besser geworden und mit der Anpassung gebaut. */
const NO_LONGER_NEEDED = /der Eintrag kann weg$/, BETTER = "Gute Nachricht: An dieser Stelle ist die Figur jetzt in Ordnung, die Ausnahme, die im Spiel dafür steht, braucht sie nicht mehr. An deiner Lieferung ist dafür nichts zu tun. Sag der Entwicklung Bescheid, sie streicht die Ausnahme. Bis dahin bleibt die Ampel rot.";

/** Der Wortlaut dieser Meldung richtet sich an `npm run figur` und nennt Schalter für das Terminal. */
const FINE_GONE = /fehlt die feine Fassung (\S+\.glb)\./;
const fineGone = (file: string) => `Diese Figur hat im Spiel schon eine feine Fassung, und in deiner Lieferung fehlt sie. Leg ${file} mit in den Ordner, am besten frisch exportiert aus derselben Datei wie die normale. Soll es keine feine Fassung mehr geben, sag der Entwicklung Bescheid, sie entfernt sie. Bis dahin ist nichts verloren: Der Figurenraum löscht nie etwas.`;

/** Rat zu einer Meldung. Beim unlesbaren Modell sagt der Text oft mehr als der Code. */
function adviceFor(code: string, detail: string): string | undefined {
  if (code === "figure.override-unused" && NO_LONGER_NEEDED.test(detail)) return BETTER;
  const byCode = ADVICE[code], byText = BY_TEXT.find(([pattern]) => pattern.test(detail))?.[1];
  return code === "delivery.unreadable" ? byText ?? byCode : byCode ?? byText;
}

/** Das Schema spricht Englisch. Am häufigsten fehlt einfach eine Angabe. */
const plainWords = (detail: string) => detail.replace(/Invalid input: expected \w+, received undefined/g, "fehlt");

function advised(code: string, rest: string): string {
  const advice = adviceFor(code, rest);
  return advice && rest ? `${advice} Genauer: ${rest}` : advice ?? rest;
}

/** Meldung der Prüfung (`<code>: <text>`, nur Code oder nur Text) → Rat und Einzelheiten. Unbekanntes bleibt, wie es kam. */
export function messageFor(raw: string): Message {
  const [, code = "", detail = ""] = /^([a-z]+\.[a-z][a-z-]*)(?:: ([^]*))?$/.exec(raw) ?? [], rest = plainWords(code ? detail : raw), gone = FINE_GONE.exec(rest)?.[1];
  return { code: code || RULE, text: gone ? fineGone(gone) : advised(code, rest) || raw };
}

/** Hinweis der Prüfung. Ohne Code ist er schon ein ganzer Satz und steht da, wie er kam. */
export function hintFor(raw: string): Hint {
  if (!/^[a-z]+\.[a-z][a-z-]*: /.test(raw)) return { text: /[.!?]$/.test(raw) ? raw : `${raw}.` };
  // Dass die normale in beiden Einstellungen gilt, sagt schon der Rat
  return messageFor(raw.replace(/^(figure\.fine-missing: ).*Freiwillig: /, "$1"));
}
