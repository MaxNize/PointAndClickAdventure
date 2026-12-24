// Ausschnitt aus dem Original-SVG neben dem Asset. Schreibweise: "<datei>:<auswahl>".
// Datei: Raum (`werkstatt`), Gegenstand (`item/zahnrad`, `item/oelkanne/world`) oder Figur (`figur/lio`).
// Auswahl: Werte von data-hotspot, data-part oder id mit Komma, oder ein Kasten "x,y,breite,höhe". Fehlt sie: alles.
import type { ViewerOptions } from "./options.ts";

const DEMO = "../../../demo", files = import.meta.glob<string>("../../../demo/{rooms/*,items/*,characters/*}/*.svg", { query: "?raw", import: "default" });

function url(file: string): string {
  const [kind, id, name] = file.split("/");
  if (kind === "item") return `${DEMO}/items/${id}/${name ?? "icon"}.svg`;
  if (kind === "figur") return `${DEMO}/characters/${id}/character.svg`;
  return `${DEMO}/rooms/${file}/room.svg`;
}

export async function loadOriginal({ svg: spec, svghide }: Pick<ViewerOptions, "svg" | "svghide">): Promise<SVGSVGElement> {
  if (!spec) throw new Error("svg fehlt");
  const [file, choice = ""] = spec.split(/:(.*)/s), load = files[url(file)], text = load ? await load() : "";
  // Fehlt die Datei, ist der Text leer.
  if (!/^\s*(<\?xml[^>]*>\s*)?<svg/.test(text)) throw new Error(`Kein Original unter ${url(file)}`);
  const svg = new DOMParser().parseFromString(text, "image/svg+xml").documentElement as unknown as SVGSVGElement;
  const probe = document.createElement("div");
  probe.style.cssText = "position:fixed;left:-5000px;top:0;width:1920px;height:1080px";
  probe.append(svg);
  document.body.append(probe);
  try {
    const find = (name: string) => {
      const id = CSS.escape(name), found = svg.querySelectorAll<SVGGraphicsElement>(`[data-hotspot="${id}"], [data-part="${id}"], #${id}, #hotspot-${id}`);
      if (!found.length) throw new Error(`Im Original ${file} gibt es „${name}“ nicht`);
      return [...found];
    };
    for (const name of svghide) for (const e of find(name)) e.setAttribute("display", "none");
    const box = choice.split(",").map(Number);
    if (choice && box.length === 4 && box.every(Number.isFinite)) svg.setAttribute("viewBox", box.join(" "));
    else if (choice) {
      const elements = choice.split(",").flatMap(find);
      // Bei Figuren liegen alle Ansichten übereinander: nur die gewählte zeigen.
      if (elements.some((e) => e.id.startsWith("view-"))) for (const e of svg.querySelectorAll<SVGElement>('[id^="view-"]')) if (!elements.includes(e as SVGGraphicsElement)) e.setAttribute("display", "none");
      const inverse = svg.getScreenCTM()!.inverse(), points = elements.flatMap((e) => {
        const b = e.getBBox(), m = inverse.multiply(e.getScreenCTM()!);
        return [[b.x, b.y], [b.x + b.width, b.y], [b.x, b.y + b.height], [b.x + b.width, b.y + b.height]].map(([x, y]) => new DOMPoint(x, y).matrixTransform(m));
      });
      const x = Math.min(...points.map((p) => p.x)), y = Math.min(...points.map((p) => p.y)), w = Math.max(...points.map((p) => p.x)) - x, h = Math.max(...points.map((p) => p.y)) - y, edge = Math.max(w, h) * 0.06;
      svg.setAttribute("viewBox", [x - edge, y - edge, w + edge * 2, h + edge * 2].join(" "));
    }
  } finally { svg.remove(); probe.remove(); }
  svg.removeAttribute("width"); svg.removeAttribute("height");
  svg.setAttribute("preserveAspectRatio", "xMidYMid meet");
  return svg;
}
