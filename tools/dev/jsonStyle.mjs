// Schreibstil eines JSON-Texts ablesen und neue Werte im Stil der Umgebung schreiben (FA-DEV-26). Stil eines Arrays
// oder Objekts: `multi` (mehrzeilig), `unit` (Einrückung je Ebene), einzeilig `pad` (Leerzeichen innen an den
// Klammern) und `sep` (Trenner), bei Objekten `colon`. Knoten kommen aus tools/dev/jsonScan.mjs.

/** Stil, wenn es kein Vorbild gibt: wie JSON.stringify(wert, null, 2). */
export const DEFAULT_STYLE = Object.freeze({ multi: true, unit: "  ", pad: "", sep: ", ", colon: ": " });

/** Gleich in Wert und Schlüsselreihenfolge. `1.0` im Text und `1` gelten als gleich. */
export const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const kindOf = (v) => (Array.isArray(v) ? "array" : v !== null && typeof v === "object" ? "object" : "scalar");

/** Kindknoten eines Arrays oder Objekts. */
export const children = (node) => (node.kind === "object" ? node.members.map((m) => m.value) : node.items);

/** Leerzeichen am Anfang der Zeile, in der `pos` steht. */
export function lineIndent(text, pos) {
  const lineStart = text.lastIndexOf("\n", pos - 1) + 1;
  return /^[ \t]*/.exec(text.slice(lineStart, pos))[0];
}

function between(text, node, from, to) {
  const start = node.kind === "object" ? node.members[to].keyStart : node.items[to].start;
  return text.slice(from, start);
}

function unitOf(text, node) {
  const base = lineIndent(text, node.start);
  const inner = lineIndent(text, node.kind === "object" ? node.members[0].keyStart : node.items[0].start);
  return inner.startsWith(base) && inner.length > base.length ? inner.slice(base.length) : DEFAULT_STYLE.unit;
}

/** Stil eines Array- oder Objektknotens mit mindestens einem Kind, sonst undefined. */
export function styleOf(text, node) {
  const kids = node.kind === "scalar" ? [] : children(node);
  if (kids.length === 0) return undefined;
  const multi = text.slice(node.start, node.end).includes("\n");
  const pad = !multi && text[node.start + 1] === " " ? " " : "";
  const sep = !multi && kids.length > 1 ? between(text, node, kids[0].end, 1) : DEFAULT_STYLE.sep;
  const m = node.members?.[0];
  const colon = m ? text.slice(m.keyEnd, m.value.start) : DEFAULT_STYLE.colon;
  return { multi, unit: multi ? unitOf(text, node) : DEFAULT_STYLE.unit, pad, sep, colon };
}

/**
 * Stil für den neuen Wert `value` unter `parent`: das erste Geschwister gleicher Art (Array oder Objekt) mit Kindern,
 * sonst der Stil des Elternknotens (`parentStyle`).
 */
export function styleFor(text, parent, parentStyle, value) {
  const kind = kindOf(value);
  const twin = parent && parent.kind !== "scalar" ? children(parent).find((c) => c.kind === kind && styleOf(text, c)) : undefined;
  return twin ? styleOf(text, twin) : parentStyle ?? DEFAULT_STYLE;
}

/** Altes Kind `key` aus `src` (`{ node, value }`), sonst undefined. */
function oldChild(src, key) {
  if (!src) return undefined;
  if (src.node.kind === "array") return key < src.node.items.length ? { node: src.node.items[key], value: src.value[key] } : undefined;
  const m = src.node.members.find((x) => x.key === key);
  return m ? { node: m.value, value: src.value[key] } : undefined;
}

function renderChild(doc, src, key, v, style, indent) {
  const old = oldChild(src, key);
  if (old && same(old.value, v)) return doc.text.slice(old.node.start, old.node.end);
  const fit = old && old.node.kind === kindOf(v) ? old : undefined;
  const childStyle = (fit && styleOf(doc.text, fit.node)) ?? styleFor(doc.text, src?.node, style, v);
  return render(doc, v, childStyle, indent, fit);
}

/**
 * Schreibt `value` in eine Zeile mit der Einrückung `indent` im Stil `style`. `doc` ist `{ text, eol }` des alten
 * Texts. `src` (`{ node, value }`, alter Wert an derselben Stelle): unveränderte Kinder behalten ihren Originaltext,
 * neue nehmen den Stil eines Geschwisters gleicher Art.
 */
export function render(doc, value, style, indent, src) {
  const kind = kindOf(value);
  if (kind === "scalar") return JSON.stringify(value);
  const keys = kind === "array" ? value.map((_, i) => i) : Object.keys(value);
  const [open, close] = kind === "array" ? ["[", "]"] : ["{", "}"];
  if (keys.length === 0) return open + close;
  const inner = style.multi ? indent + style.unit : indent;
  const parts = keys.map((k) => {
    const head = kind === "object" ? JSON.stringify(k) + style.colon : "";
    return head + renderChild(doc, src, k, value[k], style, inner);
  });
  if (!style.multi) return open + style.pad + parts.join(style.sep) + style.pad + close;
  return open + doc.eol + inner + parts.join(`,${doc.eol}${inner}`) + doc.eol + indent + close;
}
