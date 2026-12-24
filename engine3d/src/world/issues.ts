// Funde an world3d-Dateien, so geschrieben, dass sie ohne Nachschlagen behebbar sind: Datei, Schlüssel, Erwartung, Code.
import type { z } from "zod";

/** `open`: Hier liefert ein anderes Paket noch zu. Zählt bis CHECK_STRICT=1 als Warnung. */
export type Issue = { level: "error" | "open"; code: string; file: string; path?: string; message: string };

export const formatIssue = (i: Issue) => `${i.file}${i.path ? ` › ${i.path}` : ""}: ${i.message} (${i.code})`;

const TYPES: Record<string, string> = {
  number: "Zahl", string: "Text", array: "Liste", tuple: "Liste", object: "Objekt", record: "Objekt", boolean: "true oder false",
};

const show = (v: unknown) => {
  const text = JSON.stringify(v) ?? "nichts";
  return text.length > 60 ? `${text.slice(0, 57)}…` : text;
};

const valueAt = (root: unknown, path: readonly PropertyKey[]) =>
  path.reduce<unknown>((v, k) => (v !== null && typeof v === "object" ? (v as Record<PropertyKey, unknown>)[k] : undefined), root);

/** a.b[2].c */
export const showPath = (path: readonly PropertyKey[]) =>
  path.map((k, i) => (typeof k === "number" ? `[${k}]` : `${i ? "." : ""}${String(k)}`)).join("");

const oneOf = (values: readonly unknown[]) => values.map((v) => (typeof v === "string" ? `„${v}“` : String(v))).join(", ");

function expectation(issue: z.core.$ZodIssue, found: string): string {
  switch (issue.code) {
    case "invalid_type": return `erwartet ${TYPES[issue.expected] ?? issue.expected}, gefunden ${found}`;
    case "invalid_value": return `erwartet ${issue.values.length > 1 ? "eins von " : ""}${oneOf(issue.values)}, gefunden ${found}`;
    case "too_small": return issue.origin === "array" ? `braucht mindestens ${issue.minimum} Einträge` : `erwartet ${issue.inclusive ? "mindestens" : "mehr als"} ${issue.minimum}, gefunden ${found}`;
    case "too_big": return issue.origin === "array" ? `erlaubt höchstens ${issue.maximum} Einträge` : `erwartet höchstens ${issue.maximum}, gefunden ${found}`;
    case "invalid_key": return `Name ist ungültig: ${issue.issues[0]?.message ?? "ID-Format"}`;
    // Eigene Texte (strict, refine, regex) sind schon deutsch.
    default: return issue.code === "invalid_format" ? `${issue.message}, gefunden ${found}` : issue.message;
  }
}

/** Macht aus einem Zod-Fund einen Satz mit Fundstelle. `root` ist der geprüfte Wert. */
export function fromZod(issue: z.core.$ZodIssue, root: unknown, file: string): Issue {
  let path: PropertyKey[] = [...issue.path];
  let message: string;
  if (issue.code === "invalid_union" && "discriminator" in issue && typeof issue.discriminator === "string") {
    // Zod nennt die Stelle des Unterscheidungsfelds, die erlaubten Werte stehen in `options`.
    if (path.at(-1) !== issue.discriminator) path = [...path, issue.discriminator];
    const options = "options" in issue && Array.isArray(issue.options) ? ` eins von ${oneOf(issue.options)}` : " bekannter Wert";
    message = `erwartet${options}, gefunden ${show(valueAt(root, path))}`;
  } else {
    const found = valueAt(root, path);
    message = found === undefined && issue.code !== "invalid_key" ? `fehlt, ${expectation(issue, "nichts").replace(/, gefunden nichts$/, "")}` : expectation(issue, show(found));
  }
  return { level: "error", code: "room3d.invalid", file, path: showPath(path), message };
}

/** „Meintest du …?“ für Tippfehler: der ähnlichste Name mit höchstens einem Drittel falscher Zeichen, sonst die Auswahl. */
export function suggest(name: string, known: Iterable<string>): string {
  const all = [...known];
  const best = all.map((k) => ({ k, d: distance(name, k) })).sort((a, b) => a.d - b.d)[0];
  if (best && best.d <= Math.max(1, Math.floor(name.length / 3))) return `Meintest du „${best.k}“?`;
  return all.length ? `Es gibt: ${all.join(", ")}` : "Es gibt noch keinen";
}

function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(next[j - 1]! + 1, row[j]! + 1, row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length]!;
}
