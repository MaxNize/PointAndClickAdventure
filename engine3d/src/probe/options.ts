// Schalter der Probeszene aus der Adresse, z. B. probe.html?quality=ultra&backend=webgl&off=ao,godrays
import { QUALITY, isQualityName, type Quality } from "../render/quality.ts";

const SWITCHES = ["ao", "godrays", "bloom", "taa", "shadow", "spotshadow", "grid", "lightsnode", "materials"] as const;
type Switch = (typeof SWITCHES)[number];

export type ProbeOptions = {
  quality: Quality; forceWebGL: boolean; off: ReadonlySet<Switch>; dof: boolean; bundle: boolean; motion: boolean;
  show?: "velocity" | "still"; output: [number, number]; triangles: number; calls: number; view: string; ui: boolean;
  /** Echte Materialbibliothek statt der Stellvertreter, zum Vergleich der Kosten. */
  library: boolean;
};

/** Unbekannte Werte sind ein Fehler: Eine Messung mit Tippfehler misst sonst still etwas anderes. */
export function readOptions(search: string): ProbeOptions {
  const q = new URLSearchParams(search);
  const name = q.get("quality") ?? "hoch", backend = q.get("backend") ?? "webgpu";
  if (!isQualityName(name)) throw new Error(`Unbekannte Stufe: ${name}`);
  if (backend !== "webgpu" && backend !== "webgl") throw new Error(`Unbekanntes Backend: ${backend}`);
  const off = (q.get("off") ?? "").split(",").filter(Boolean);
  for (const s of off) if (!(SWITCHES as readonly string[]).includes(s)) throw new Error(`Unbekannter Schalter: ${s}`);
  const number = (key: string, fallback: number) => {
    const value = Number(q.get(key) ?? fallback);
    if (!Number.isFinite(value) || value <= 0) throw new Error(`Ungültige Zahl für ${key}`);
    return value;
  };
  const show = q.get("show") ?? undefined;
  if (show !== undefined && show !== "velocity" && show !== "still") throw new Error(`Unbekannte Anzeige: ${show}`);
  const has = (s: Switch) => off.includes(s);
  const base = QUALITY[name];
  // Auflösung von Verdeckung und Lichtbahnen im Verhältnis zur Innenauflösung, zum Abwägen von Güte und Zeit.
  const fx = q.has("fxscale") ? { scale: number("fxscale", 0.5) } : {};
  const quality: Quality = {
    ...base,
    renderScale: number("scale", base.renderScale),
    ao: has("ao") ? null : base.ao && { ...base.ao, ...fx }, godrays: has("godrays") || has("shadow") ? null : base.godrays && { ...base.godrays, ...fx }, bloom: has("bloom") ? null : base.bloom,
    shadowSpots: has("spotshadow") || has("shadow") ? 0 : base.shadowSpots,
  };
  return {
    quality, forceWebGL: backend === "webgl", off: new Set(off as Switch[]), dof: q.get("dof") === "1", show, bundle: q.get("bundle") === "1",
    motion: q.get("motion") !== "0", output: [number("width", 2560), number("height", 1440)],
    triangles: number("triangles", 450_000), calls: number("calls", 250), view: q.get("view") ?? "standard", ui: q.get("ui") !== "0", library: q.get("lib") === "1",
  };
}
