// Liest eine Seite der Doppelseite so ab, wie der Browser sie gesetzt hat: Orte, Umbruch, Schrift und Farben. Nichts davon steht
// hier ein zweites Mal, `layout.ts` und `recipeBook.css` gelten für beide Fassungen. Nur das Gefäß kommt aus dem 3D-Modell.
import type { Object3D } from "three/webgpu";
import { byHand, inOrder, type Loose, type Mark, type P } from "./marks.ts";
import { drawVessel } from "./vessel.ts";

/** Reihenfolge der Feder: Anteil an der ganzen Schreibzeit. Was fehlt, steht sofort da. */
const WHEN: Record<string, readonly [number, number]> = {
  "recipe-star": [0, 0.05], "recipe-page__name": [0.02, 0.2], "recipe-picture": [0.12, 0.74], "recipe-page__summary": [0.3, 0.52], "recipe-page__ingredients": [0.52, 0.76],
  "recipe-page__craft": [0.7, 0.82], "recipe-page__held": [0.78, 0.86], "recipe-page__note": [0.82, 1],
};
type Reader = { /** Bildpunkt im Fenster → Maß der Seite */ at(x: number, y: number): P; unit: number };

/** Wörter eines Textes mit ihrem Ort. Trennt der Browser ein Wort, steht der Strich nur auf dem Schirm und nicht im Text. */
function words(el: Element, { at, unit }: Reader, turn: number, about: P): Loose[] {
  const out: Loose[] = [], walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), range = document.createRange(), pen = document.createElement("canvas").getContext("2d")!;
  for (let node = walk.nextNode(); node; node = walk.nextNode()) {
    const style = getComputedStyle(node.parentElement!), font = `${style.fontStyle} ${style.fontWeight} SIZEpx ${style.fontFamily}`, size = parseFloat(style.fontSize), text = node.textContent!;
    pen.font = font.replace("SIZE", String(size));
    const rise = pen.measureText("H").fontBoundingBoxAscent;
    const put = (from: number, to: number, hyphen: boolean) => {
      range.setStart(node!, from); range.setEnd(node!, to);
      const box = range.getClientRects()[0];
      if (!box?.width) return;
      const [x, y] = at(box.left, box.top + rise);
      out.push({ kind: "word", text: text.slice(from, to) + (hyphen ? "-" : ""), font, size: size / unit, color: style.color, x, y, turn, about });
    };
    for (const { index, 0: word } of text.matchAll(/\S+/g)) {
      let from = index, row: number | undefined;
      for (let i = index; i < index + word.length; i++) {
        range.setStart(node, i); range.setEnd(node, i + 1);
        const top = range.getBoundingClientRect().top;
        if (row !== undefined && top > row + size / 2) { put(from, i, true); from = i; }
        row = top;
      }
      put(from, index + word.length, false);
    }
  }
  return out;
}

/** Pfad eines SVG als Linien in Maßen der Seite, je Zug eine */
function paths(el: SVGGraphicsElement, { at }: Reader, step = 5): P[][] {
  const matrix = el.getScreenCTM()!, place = (p: DOMPoint) => { const q = p.matrixTransform(matrix); return at(q.x, q.y); };
  const parts = el.tagName === "path" ? el.getAttribute("d")!.split(/(?=M)/) : [((r) => `M${r.x} ${r.y}h${r.width}v${r.height}h${-r.width}z`)(el.getBBox())];
  return parts.map((d) => {
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", d);
    const all = path.getTotalLength(), n = Math.max(2, Math.ceil(all / step));
    return Array.from({ length: n + 1 }, (_, i) => place(path.getPointAtLength((i / n) * all)));
  });
}
const visible = (color: string) => color !== "none" && !/, 0\)$/.test(color);
function shapes(list: Iterable<SVGGraphicsElement>, reader: Reader): Loose[] {
  return [...list].flatMap((el): Loose[] => {
    const { fill, stroke, strokeWidth } = getComputedStyle(el), lines = paths(el, reader).map((line) => line.map((p) => byHand(p))), k = el.getScreenCTM()!.a / reader.unit;
    return [
      ...(visible(fill) ? lines.map((points): Loose => ({ kind: "fill", points, color: fill })) : []),
      ...(visible(stroke) ? lines.map((points): Loose => ({ kind: "line", points, width: parseFloat(strokeWidth) * k, color: stroke })) : []),
    ];
  });
}

/** Rahmen, Hintergrund und Tisch aus dem Holzschnitt der Doppelseite, das Gefäß aus dem Modell. Ohne Modell bleibt ihr Kolben. */
function picture(svg: SVGSVGElement, reader: Reader, model: Object3D | undefined, vars: CSSStyleDeclaration): Loose[] {
  const all = [...svg.querySelectorAll<SVGGraphicsElement>("path:not(clipPath *), rect")], is = (name: string) => (el: Element) => el.classList.contains(`recipe-picture__${name}`), outer = all.filter((el) => el.parentElement === svg.querySelector("g"));
  const frame = outer.filter((el) => is("frame")(el) || is("inner")(el)), back = outer.filter((el) => ["ground", "cut", "line", "shadow"].some((n) => is(n)(el))), full = svg.dataset.full !== undefined;
  const flask = () => shapes(all.filter((el) => ["halo", "glass", "outline"].some((n) => is(n)(el)) || (full && is("fill")(el))), reader);
  const [x, y] = reader.at(svg.getBoundingClientRect().left, svg.getBoundingClientRect().top), box = svg.viewBox.baseVal, shift = ([a, b]: P): P => [a + x, b + y];
  const color = (name: string) => getComputedStyle(all.find(is(name))!).fill;
  const vessel = model && drawVessel(model, { w: box.width, h: box.height, table: 262 }, { ink: vars.color, paper: color("glass"), fill: color("fill") }, full).map((m) => ({ ...m, points: (m as unknown as { points: P[] }).points.map(shift) }) as Loose);
  return [...shapes(back, reader), ...(vessel ?? flask()), ...shapes(frame, reader)];
}

const boxLine = ({ at }: Reader, r: DOMRect, inset: number): P[] => [[r.left + inset, r.top + inset], [r.right - inset, r.top + inset], [r.right - inset, r.bottom - inset], [r.left + inset, r.bottom - inset], [r.left + inset, r.top + inset]].map(([x, y]) => at(x!, y!));
/** Der Knopf: dunkles Schild mit Rand und feiner Linie darin, danach seine Schrift */
function button(el: Element, reader: Reader): Loose[] {
  const style = getComputedStyle(el), r = el.getBoundingClientRect(), edge = parseFloat(style.borderTopWidth), line = parseFloat(/(\S+)px inset/.exec(style.boxShadow)?.[1] ?? "0"), gold = /^rgba?\([^)]*\)/.exec(style.boxShadow)?.[0];
  return [
    { kind: "fill", points: boxLine(reader, r, 0), color: style.borderTopColor }, { kind: "fill", points: boxLine(reader, r, edge), color: style.backgroundColor },
    ...(gold ? [{ kind: "line", points: boxLine(reader, r, edge + line / 2), width: line / reader.unit, color: gold } as const] : []), ...words(el, reader, 0, [0, 0]),
  ];
}
const dashes = (el: Element, { at, unit }: Reader): Loose[] => [...el.querySelectorAll("li")].map((li) => {
  const r = li.getBoundingClientRect(), { fontSize, color } = getComputedStyle(li), y = r.top + r.height * 0.54, width = Math.max(1, unit * 2);
  return { kind: "line", points: [at(r.left, y), at(r.left + parseFloat(fontSize) * 0.62, y)], width: width / unit, color };
});

function part(el: Element, reader: Reader, model: Object3D | undefined): Loose[] {
  if (el instanceof SVGSVGElement) return picture(el, reader, model, getComputedStyle(el.closest(".recipe-page")!));
  if (el instanceof HTMLButtonElement) return button(el, reader);
  if (el.matches("[data-star]")) return shapes(el.querySelectorAll<SVGGraphicsElement>("path"), reader);
  const r = el.getBoundingClientRect(), turn = (parseFloat(getComputedStyle(el).rotate) * Math.PI) / 180 || 0;
  return [...words(el, reader, turn, reader.at(r.left + r.width / 2, r.top + r.height / 2)), ...(el.matches(".recipe-page__ingredients") ? dashes(el, reader) : [])];
}

/** Alle Striche einer Seite. Das Fenster muss dafür unverzerrt gesetzt sein (`data-measure`). */
export function readPage(page: HTMLElement, unit: number, model: Object3D | undefined): Mark[] {
  const r = page.getBoundingClientRect(), reader: Reader = { unit, at: (x, y) => [(x - r.left) / unit, (y - r.top) / unit] };
  return [...page.children].filter((el) => !el.matches(".recipe-paper")).flatMap((el) => {
    const [from, to] = WHEN[el.classList[0]!] ?? [0, 0];
    const all = part(el, reader, model), label = el instanceof HTMLButtonElement;
    // Die Schrift auf dem Schild erscheint mit ihm, sonst wäre dort so lange ein Loch.
    return label ? [...inOrder(all.filter((m) => m.kind !== "word"), from, to), ...inOrder(all.filter((m) => m.kind === "word"), 0, 0)] : inOrder(all, from, to);
  });
}
/** Register: nur Wörter, Linien und Sterne, sie stehen sofort da. */
export function readRegister(nav: HTMLElement, unit: number): Mark[] {
  const r = nav.getBoundingClientRect(), reader: Reader = { unit, at: (x, y) => [(x - r.left) / unit, (y - r.top) / unit] };
  return [...nav.querySelectorAll("li")].flatMap((li) => {
    const b = li.getBoundingClientRect(), rule: Loose = { kind: "line", points: [reader.at(b.left, b.bottom), reader.at(b.right, b.bottom)], width: 1.5, color: getComputedStyle(li).borderBottomColor };
    const text = [...li.querySelectorAll("button")].flatMap((el) => words(el, reader, 0, [0, 0])).filter((m) => m.kind !== "word" || m.text !== "neu:");
    return inOrder([rule, ...shapes(li.querySelectorAll<SVGGraphicsElement>("svg path"), reader), ...text], 0, 0);
  });
}
