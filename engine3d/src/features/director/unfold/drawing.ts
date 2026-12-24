// Bilder für das Papiermodell: das Original-SVG der Rotunde, in Schichten zerlegt, dazu zwei Muster im selben Strich für
// das, was die Zeichnung nicht zeigt (Kuppelblätter, Rückwand). Rechnet beim Laden, nicht erst beim Eintreten.
import { BOXES, type Sheet } from "./paper.ts";

/** Teile, die es zu Beginn des Kapitels nicht gibt */
const LATER = ["tor-offen", "sterne", "tafel-glanz", "siegel-galerie", "siegel-werkstatt", "siegel-buehne", "siegel-maschinenraum", "partyhut", "nacht", "feuerwerk-1", "feuerwerk-2", "feuerwerk-3", "feuerwerk-4"];
/** Lage des Bodenbilds im SVG. Es reicht über das Blatt hinaus. */
export const FLOOR_BOX = [-600, 741, 3120, 760] as const, WALL_BOX = [0, 0, 1920, 744] as const;

const FILL = "#4a2c33", DARK = "#33202a", LINE = "#d98a62", SOFT = "#6a3e42", GOLD = "#c9824a";
const star = (x: number, y: number, r: number) => `<path d="M${Array.from({ length: 10 }, (_, i) => { const q = i % 2 ? r * 0.42 : r, a = (i * Math.PI) / 5; return `${(x + q * Math.sin(a)).toFixed(1)},${(y - q * Math.cos(a)).toFixed(1)}`; }).join("L")}Z" fill="${GOLD}"/>`;
/** Ein Kuppelblatt: Rippen am Rand, fünf Kassetten mit Stern. Oben im Bild ist der Scheitel. */
function domeTile(): string {
  const rows = [0.18, 0.4, 0.59, 0.75, 0.87, 0.96], y = (m: number) => 1024 * (1 - m);
  const coffers = rows.slice(1).map((m, i) => {
    const top = y(m) + 9, bottom = y(rows[i]!) - 9, h = bottom - top;
    return `<rect x="34" y="${top}" width="188" height="${h}" fill="${DARK}" stroke="${LINE}" stroke-width="3"/><rect x="50" y="${top + h * 0.1}" width="156" height="${h * 0.8}" fill="none" stroke="${SOFT}" stroke-width="3"/><rect x="66" y="${top + h * 0.2}" width="124" height="${h * 0.6}" fill="#2a181d" stroke="#b5665a" stroke-width="2.4"/>${star(128, top + h / 2, Math.min(24, h * 0.17))}`;
  }).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 1024"><rect width="256" height="1024" fill="${FILL}"/><rect y="${y(0.18)}" width="256" height="200" fill="#33202b"/>${coffers}<path d="M0,${y(0.183)}H256" stroke="${LINE}" stroke-width="7"/><path d="M3,0V1024M253,0V1024" stroke="${LINE}" stroke-width="5"/><path d="M14,0V1024M242,0V1024" stroke="${SOFT}" stroke-width="3"/></svg>`;
}
/** Ein Feld der Rückwand: Gesims, Quader, Sockel. Höhe wie im Original vom Boden bis zur Oberkante des Gesimses. */
const wallTile = () => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 592"><rect width="160" height="592" fill="#4a273a"/><g fill="none" stroke="${SOFT}" stroke-width="1.8" opacity=".35">${Array.from({ length: 20 }, (_, i) => `<path d="M0,${40 + i * 26}H160M${i % 2 ? 40 : 120},${40 + i * 26}v26"/>`).join("")}</g><rect width="160" height="40" fill="${FILL}"/><path d="M0,1H160M0,40H160" stroke="${LINE}" stroke-width="1.6"/><path d="M0,32H160" stroke="${DARK}" stroke-width="9" stroke-dasharray="7 9"/><rect y="550" width="160" height="42" fill="${FILL}"/><path d="M0,550H160" stroke="#b5665a" stroke-width="1.3"/></svg>`;

export async function raster(svg: string, width: number, height: number): Promise<ImageBitmap> {
  const image = new Image(width, height), url = URL.createObjectURL(new Blob([svg.replace("<svg ", `<svg width="${width}" height="${height}" `)], { type: "image/svg+xml" }));
  try {
    image.src = url;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    canvas.getContext("2d")!.drawImage(image, 0, 0, width, height);
    return await createImageBitmap(canvas, { imageOrientation: "flipY", premultiplyAlpha: "premultiply" });
  } finally { URL.revokeObjectURL(url); }
}

/** Ein Bild und sein Ausschnitt in Einheiten der Zeichnung */
export type Plate = { image: ImageBitmap; box: readonly [x: number, y: number, width: number, height: number] };
export type Drawing = { plates: Map<Sheet, Plate>; domeTile: ImageBitmap; wallTile: ImageBitmap };

export async function loadDrawing(): Promise<Drawing> {
  const { default: source } = await import("../../../../../demo/rooms/foyer/room.svg?raw");
  const doc = new DOMParser().parseFromString(source, "image/svg+xml"), svg = doc.documentElement, hidden = [...LATER.map((p) => `[data-part="${p}"]`), "#hotspots", '[fill="url(#vignette)"]'];
  for (const s of hidden) svg.querySelector(s)?.setAttribute("display", "none");
  const need = (selector: string) => { const e = svg.querySelector(selector); if (!e) throw new Error(`unfold.part-missing: „${selector}“ fehlt im SVG der Rotunde`); return e; };
  const lamp = need('[data-part="kronleuchter"]'), water = need('[data-part="wasser"]'), layers = [...svg.children].filter((e) => e.id.startsWith("layer-"));
  // Der Boden geht über das Blatt hinaus, der Teppich auch. Beides liegt unter dem Original.
  const ground = [...need("#layer-background").children].find((e) => e.getAttribute("fill") === "url(#boden)")!;
  const more = new DOMParser().parseFromString(`<svg xmlns="http://www.w3.org/2000/svg"><g><rect x="-600" y="742" width="3120" height="900" fill="url(#boden)"/><path d="M743.7,1500L1176.3,1500L1048,1079L872,1079Z" fill="#5a2530" opacity=".85"/></g></svg>`, "image/svg+xml").documentElement.firstElementChild!;
  ground.before(doc.importNode(more, true));

  const plate = async (name: Sheet, box: Plate["box"], scale: number, show: string, only?: Element): Promise<[Sheet, Plate]> => {
    for (const layer of layers) layer.setAttribute("display", layer.id === show ? "inline" : "none");
    lamp.setAttribute("display", only === lamp ? "inline" : "none");
    water.setAttribute("display", only === water ? "inline" : "none");
    const siblings = only ? [...only.parentElement!.children].filter((e) => e !== only) : [], before = siblings.map((e) => e.getAttribute("display"));
    for (const e of siblings) e.setAttribute("display", "none");
    svg.setAttribute("viewBox", box.join(" "));
    const text = new XMLSerializer().serializeToString(svg);
    siblings.forEach((e, i) => { const d = before[i]; if (d === null || d === undefined) e.removeAttribute("display"); else e.setAttribute("display", d); });
    return [name, { image: await raster(text, Math.round(box[2] * scale), Math.round(box[3] * scale)), box }];
  };
  const cut = (name: keyof typeof BOXES, layer: string, only?: Element) => { const [x0, y0, x1, y1] = BOXES[name]; return plate(name, [x0, y0, x1 - x0, y1 - y0], 2, layer, only); };
  const plates = new Map(await Promise.all([
    plate("wall", WALL_BOX, 1.5, "layer-background"), plate("floor", FLOOR_BOX, 1, "layer-background"),
    cut("pillarLeft", "layer-mid-saeule-links"), cut("pillarRight", "layer-mid-saeule-rechts"), cut("railLeft", "layer-foreground"), cut("railRight", "layer-foreground"),
    cut("chandelier", "layer-background", lamp), cut("fountain", "layer-mid-brunnen"), cut("putto", "layer-mid-brunnen"), cut("water", "layer-mid-brunnen", water),
  ]));
  const [dome, wall] = await Promise.all([raster(domeTile(), 512, 2048), raster(wallTile(), 320, 1184)]);
  return { plates, domeTile: dome, wallTile: wall };
}
