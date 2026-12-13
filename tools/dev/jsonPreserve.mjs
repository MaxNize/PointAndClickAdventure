// Formaterhaltendes Schreiben für den Schreibweg (FA-DEV-26): Das neue Dokument wird mit dem alten Dateitext
// verglichen, nur Textstellen mit geänderten Werten werden ersetzt. Alle anderen Zeichen bleiben, auch Zeilenenden,
// Dateiende und Schreibweisen wie `1.0`.
//   Geänderter Skalar:                 nur dieses Token.
//   Objekt, neue Schlüssel am Ende:    je alter Schlüssel rekursiv, neue vor `}` im Stil der Geschwister.
//   Array gleicher Länge:              je Element rekursiv.
//   Sonst (Länge, Reihenfolge, Art):   der kleinste umschließende Wert neu, im Stil des alten Werts, unveränderte
//                                      Kinder mit ihrem Originaltext.
// Liest sich das Ergebnis nicht genau als neues Dokument (Grenzfall oder Fehler) oder ist der alte Text kein gültiges
// JSON, wird die Datei ganz neu geschrieben (2 Leerzeichen), Zeilenende und Dateiende wie im alten Text.
import { scanJson } from "./jsonScan.mjs";
import { DEFAULT_STYLE, lineIndent, render, same, styleFor, styleOf, twinOf } from "./jsonStyle.mjs";

const BOM = /^﻿/;
const isObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);

/** Zeilenende des Texts: das erste gefundene, ohne Zeilenumbruch `\n`. */
export const detectEol = (text) => /\r?\n/.exec(text)?.[0] ?? "\n";

/** Alte Schlüssel in gleicher Reihenfolge vorn, neue nur dahinter, keiner entfernt. */
function appendOnly(oldV, newV) {
  const oldKeys = Object.keys(oldV);
  const newKeys = Object.keys(newV);
  return newKeys.length >= oldKeys.length && oldKeys.every((k, i) => newKeys[i] === k);
}

/** Ersetzt `node` ganz durch den neuen Wert, im Stil des alten Werts oder seiner Geschwister. */
function replaceNode(ctx, node, oldV, newV, parent) {
  const { text } = ctx.doc;
  const kind = Array.isArray(newV) ? "array" : isObject(newV) ? "object" : "scalar";
  const own = node.kind === kind ? styleOf(text, node) : undefined;
  const twin = twinOf(text, parent, newV);
  const style = own ?? styleFor(text, twin, parent && styleOf(text, parent));
  const from = own ? { src: { node, value: oldV } } : { ex: twin };
  ctx.edits.push({ start: node.start, end: node.end, text: render(ctx.doc, newV, style, lineIndent(text, node.start), from) });
}

/** Neue Schlüssel hinter dem letzten Mitglied einfügen, Trenner und Einrückung wie die Geschwister. */
function insertMembers(ctx, node, newV, keys) {
  const { text, eol } = ctx.doc;
  const last = node.members.at(-1);
  const style = styleOf(text, node);
  const indent = style.multi ? lineIndent(text, last.keyStart) : "";
  const sep = style.multi ? `,${eol}${indent}` : style.sep;
  const added = keys.map((k) => {
    const twin = twinOf(text, node, newV[k]);
    const v = render(ctx.doc, newV[k], styleFor(text, twin, style), indent, { ex: twin });
    return `${sep}${JSON.stringify(k)}${style.colon}${v}`;
  });
  ctx.edits.push({ start: last.value.end, end: last.value.end, text: added.join("") });
}

function patchObject(ctx, node, oldV, newV) {
  for (const m of node.members) patch(ctx, m.value, oldV[m.key], newV[m.key], node);
  const extra = Object.keys(newV).slice(node.members.length);
  if (extra.length > 0) insertMembers(ctx, node, newV, extra);
}

function inPlace(node, oldV, newV) {
  if (node.kind === "object") return isObject(newV) && node.members.length > 0 && appendOnly(oldV, newV);
  return node.kind === "array" && Array.isArray(newV) && newV.length === node.items.length;
}

function patch(ctx, node, oldV, newV, parent) {
  if (same(oldV, newV)) return;
  if (!inPlace(node, oldV, newV)) return replaceNode(ctx, node, oldV, newV, parent);
  if (node.kind === "object") return patchObject(ctx, node, oldV, newV);
  node.items.forEach((item, i) => patch(ctx, item, oldV[i], newV[i], node));
}

/** Textänderungen `{ start, end, text }` am alten Text, die ihn zum neuen Dokument machen. Wirft bei ungültigem JSON. */
export function collectEdits(oldText, newValue, eol) {
  const root = scanJson(oldText);
  const ctx = { doc: { text: oldText, eol }, edits: [] };
  patch(ctx, root, JSON.parse(oldText.replace(BOM, "")), newValue, undefined);
  return ctx.edits;
}

/** Wendet Textänderungen von hinten nach vorn an, damit die Stellen davor gültig bleiben. */
export function applyEdits(text, edits) {
  const sorted = [...edits].sort((a, b) => b.start - a.start);
  return sorted.reduce((t, e) => t.slice(0, e.start) + e.text + t.slice(e.end), text);
}

/** Ganze Datei neu mit 2 Leerzeichen, Zeilenende und Dateiende (Zeilenumbruch am Ende ja/nein) wie in `oldText`. */
export function rewriteJson(oldText, newValue, eol = detectEol(oldText)) {
  const body = JSON.stringify(newValue, null, DEFAULT_STYLE.unit).replaceAll("\n", eol);
  return oldText.endsWith("\n") ? body + eol : body;
}

function exact(text, newValue) {
  try {
    return same(JSON.parse(text.replace(BOM, "")), newValue);
  } catch {
    return false;
  }
}

/**
 * Neuer Dateitext für `newValue` aus dem alten Text `oldText`: Zeilen ohne geänderten Wert bleiben unverändert.
 * `edit` ersetzt die Berechnung der Änderungen, nur für Tests der Absicherung.
 */
export function preserveJson(oldText, newValue, { edit = collectEdits } = {}) {
  const eol = detectEol(oldText);
  let result;
  try {
    result = applyEdits(oldText, edit(oldText, newValue, eol));
  } catch {
    result = undefined;
  }
  return result !== undefined && exact(result, newValue) ? result : rewriteJson(oldText, newValue, eol);
}
