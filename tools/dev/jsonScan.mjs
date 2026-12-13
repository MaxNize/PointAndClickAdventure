// Textspannen eines JSON-Dokuments für den formaterhaltenden Schreibweg (FA-DEV-26, tools/dev/jsonPreserve.mjs).
// Der Text ist vorher mit JSON.parse geprüft. Der Scanner liefert nur, wo jeder Wert steht, die Werte selbst liest
// JSON.parse. Knoten: `{ kind: "scalar" | "array" | "object", start, end }` mit `items` (Array) oder `members`
// (Objekt, je `{ key, keyStart, keyEnd, value }`). `end` zeigt hinter das letzte Zeichen.

const WS = /[ \t\r\n]*/y;
const STRING = /"(?:[^"\\]|\\.)*"/y;
const LITERAL = /-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|true|false|null/y;

/** Fehler des Scanners. Der Schreibweg fängt ihn ab und schreibt die Datei dann ganz neu. */
export class JsonScanError extends Error {
  constructor(code, message) {
    super(`${code}: ${message}`);
    this.code = code;
  }
}

function skipWs(text, i) {
  WS.lastIndex = i;
  WS.test(text);
  return WS.lastIndex;
}

function token(re, text, i) {
  re.lastIndex = i;
  if (!re.test(text)) throw new JsonScanError("dev.preserve-failed", `unerwartetes Zeichen an Stelle ${i}`);
  return re.lastIndex;
}

/** Nach einem Element: Komma überspringen, Position des nächsten Elements oder der schließenden Klammer. */
function next(text, end, close) {
  let i = skipWs(text, end);
  if (text[i] === ",") i = skipWs(text, i + 1);
  else if (text[i] !== close) throw new JsonScanError("dev.preserve-failed", `„,“ oder „${close}“ fehlt an Stelle ${i}`);
  return i;
}

function array(text, start) {
  const items = [];
  let i = skipWs(text, start + 1);
  while (text[i] !== "]") {
    const node = value(text, i);
    items.push(node);
    i = next(text, node.end, "]");
  }
  return { kind: "array", start, end: i + 1, items };
}

function member(text, keyStart, seen) {
  const keyEnd = token(STRING, text, keyStart);
  const key = JSON.parse(text.slice(keyStart, keyEnd));
  // Doppelte Schlüssel: JSON.parse nimmt den letzten, die Zuordnung Text ↔ Wert wäre mehrdeutig.
  if (seen.has(key)) throw new JsonScanError("dev.duplicate-key", `Schlüssel „${key}“ steht doppelt`);
  seen.add(key);
  const colon = skipWs(text, keyEnd);
  if (text[colon] !== ":") throw new JsonScanError("dev.preserve-failed", `„:“ fehlt an Stelle ${colon}`);
  return { key, keyStart, keyEnd, value: value(text, skipWs(text, colon + 1)) };
}

function object(text, start) {
  const members = [];
  const seen = new Set();
  let i = skipWs(text, start + 1);
  while (text[i] !== "}") {
    const m = member(text, i, seen);
    members.push(m);
    i = next(text, m.value.end, "}");
  }
  return { kind: "object", start, end: i + 1, members };
}

function value(text, i) {
  if (text[i] === "{") return object(text, i);
  if (text[i] === "[") return array(text, i);
  return { kind: "scalar", start: i, end: token(text[i] === '"' ? STRING : LITERAL, text, i) };
}

/** Knotenbaum des Wurzelwerts. Ein BOM am Anfang gehört nicht zum Wert. */
export function scanJson(text) {
  return value(text, skipWs(text, text.charCodeAt(0) === 0xfeff ? 1 : 0));
}
