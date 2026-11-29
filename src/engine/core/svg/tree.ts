// SVG als einfacher Baum für die Prüfungen des Validators (NF-V-01). Ein Parser für Node und Browser, damit
// `npm run validate` und das Spiel gleich urteilen. Die Darstellung bettet weiterhin mit DOMParser ein.
import { SaxesParser } from "saxes";

/** Element mit Namen wie in der Datei (`linearGradient`), Attributen mit Präfix (`xlink:href`) und Startzeile. */
export type SvgNode = { name: string; attrs: Record<string, string>; children: SvgNode[]; line: number };

/** Liefert zu einem Zeichen-Offset die Zeilennummer (ab 1). Zeilenanfänge einmal sammeln, dann binär suchen. */
function lineIndex(text: string): (offset: number) => number {
  const starts = [0];
  for (let i = text.indexOf("\n"); i >= 0; i = text.indexOf("\n", i + 1)) starts.push(i + 1);
  return (offset) => {
    let lo = 0;
    let hi = starts.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (starts[mid]! <= offset) lo = mid;
      else hi = mid - 1;
    }
    return lo + 1;
  };
}

export type ParsedSvg ={ root: SvgNode; error?: undefined } | { root?: undefined; error: string };

export function parseSvgTree(text: string): ParsedSvg {
  const parser = new SaxesParser();
  const stack: SvgNode[] = [];
  let root: SvgNode | undefined;
  // Zeile des `<`, mit dem der Tag beginnt. `parser.line` stünde nach dem Tag-Namen oder am Tag-Ende, bei mehrzeiligen
  // Tags also zu spät. `parser.position` zählt wie JavaScript in UTF-16-Einheiten.
  const lineAt = lineIndex(text);
  let line = 1;
  parser.on("opentagstart", () => void (line = lineAt(text.lastIndexOf("<", parser.position - 1))));
  parser.on("opentag", (tag) => {
    const node: SvgNode = { name: tag.name, attrs: { ...tag.attributes } as Record<string, string>, children: [], line };
    const parent = stack.at(-1);
    if (parent) parent.children.push(node);
    else root = node;
    stack.push(node);
  });
  parser.on("closetag", () => void stack.pop());
  try {
    parser.write(text).close();
  } catch (e) {
    return { error: `Zeile ${String((e as Error).message).replace(/^(\d+):\d+: /, "$1: ")}` };
  }
  if (!root) return { error: "kein Wurzelelement" };
  if (root.name !== "svg") return { error: `Wurzelelement ist <${root.name}>, nicht <svg>` };
  return { root };
}

/** Besucht jedes Element mit seinen Vorfahren (nächster zuletzt). */
export function walk(node: SvgNode, visit: (node: SvgNode, ancestors: readonly SvgNode[]) => void, ancestors: SvgNode[] = []) {
  visit(node, ancestors);
  for (const child of node.children) walk(child, visit, [...ancestors, node]);
}
