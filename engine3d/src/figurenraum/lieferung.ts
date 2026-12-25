// Eine eigene Lieferung im Figurenraum ansehen: schickt Ordner oder ZIP an den Entwicklungsserver (tools/figurenraum/service.ts),
// der sie prüft und baut, und macht aus der Antwort Ampel und Meldungen, die ohne Technikwissen helfen.
import type { FigureSpec } from "../world/characterRig.ts";
import { belongs, MAX_BYTES, pathOf } from "./lieferungDateien.ts";
import { hintFor, messageFor, type Hint, type Message } from "./lieferungTexte.ts";

export { droppedFiles } from "./lieferungDateien.ts";

export type Delivery = {
  id: string; name: string;
  verdict: "gruen" | "gelb" | "rot";
  messages: Message[];
  /** Nur zu wissen, die Ampel bleibt davon, wie sie ist */
  hints: Hint[];
  /** Fehlt bei Rot, wenn nichts zu zeigen ist. */
  figure?: { glb: string; /** Feine Fassung, wenn eine dabei und zu gebrauchen ist */ fine?: string; spec: FigureSpec };
};

/** Eine Figur in der Antwort des Servers. Meldungen im Original: `<code>: <text>` oder nur Text. */
export type Checked = { id: string; name: string; light: "grün" | "gelb" | "rot"; errors: string[]; warnings: string[]; /** Fehlt in Ergebnissen aus der Zeit davor */ hints?: string[]; spec?: FigureSpec; glb?: string; fine?: string };
export type Answer = { figures: Checked[] } | { error: string };

const SERVICE = "/__figurenraum/lieferung", VERDICT = { grün: "gruen", gelb: "gelb", rot: "rot" } as const;

const trouble = (error: string): Delivery[] => [{ id: "", name: "Lieferung", verdict: "rot", messages: [messageFor(error)], hints: [] }];
/** Was an beiden Fassungen gleich ist, etwa an ihren gemeinsamen Bewegungen, steht nur einmal da: Zu ändern ist es auch nur einmal, in der normalen. */
const once = (raw: readonly string[]) => raw.filter((m) => { const plain = m.replace(/^([a-z.-]+: )?feine Fassung: /, "$1"); return plain === m || !raw.includes(plain); });
const deliveryOf = ({ id, name, light, errors, warnings, hints = [], spec, glb, fine }: Checked): Delivery => ({
  id, name: name || "Lieferung", verdict: VERDICT[light], messages: once([...errors, ...warnings]).map(messageFor), hints: hints.map(hintFor),
  ...(spec && glb ? { figure: { glb, ...(fine && { fine }), spec } } : {}),
});

/** Fragt den Server. Auch wenn er schweigt oder ablehnt, kommt eine Meldung zurück, nie eine Ausnahme. */
async function ask(url: string, init?: RequestInit): Promise<Delivery[]> {
  try {
    const answer = await (await fetch(url, init)).json() as Answer;
    return "error" in answer ? trouble(answer.error) : answer.figures.map(deliveryOf);
  } catch { return trouble("delivery.server-gone"); }
}

/** Prüft alle Figuren in den Dateien. Dauert je Figur einige Sekunden. Anderes, etwa Vorschaubilder, bleibt auf dem Rechner liegen. */
export async function checkDelivery(files: readonly File[]): Promise<Delivery[]> {
  const wanted = files.filter((f) => belongs(pathOf(f))), size = wanted.reduce((sum, f) => sum + f.size, 0), body = new FormData();
  if (!wanted.length) return trouble("figure.source-missing: Keine Figur gefunden");
  if (size > MAX_BYTES * 0.99) return trouble(`delivery.too-large: ${Math.round(size / 1024 / 1024)} MB`);
  body.append("namen", JSON.stringify(wanted.map(pathOf)));
  for (const file of wanted) body.append("datei", file, "datei");
  return ask(SERVICE, { method: "POST", headers: { "X-Figurenraum": "1" }, body });
}

/** Holt eine schon geprüfte Lieferung noch einmal, etwa nach dem Neuladen. `glb`: Adresse aus `figure.glb`. Leer, wenn es sie nicht mehr gibt. */
export async function recallDelivery(glb: string): Promise<Delivery[]> {
  const key = /^\/__figurenraum\/glb\/([0-9a-f]{16})\//.exec(glb)?.[1], found = key ? await ask(`${SERVICE}/${key}`) : [];
  return found.filter((d) => d.figure?.glb === glb);
}
