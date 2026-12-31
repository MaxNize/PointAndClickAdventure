// Eigene Grafikkarte oder eingebaut? Davon hängt nur ab, mit welcher Stufe das Spiel zum ersten Mal startet (`startPreset` in graphics.ts).
// Der Name aus WebGL bleibt in dieser Datei: Er wird nicht gespeichert, nicht gesendet und nicht gemeldet, hinaus geht nur die Art.
export type GpuKind = "eingebaut" | "eigen" | "unbekannt";
export type GpuFacts = { vendor: string; architecture: string; description: string; isFallbackAdapter: boolean };

export const SOFTWARE = /swiftshader|llvmpipe|basic render|software/i;

/** Hersteller, bei denen er allein genügt. AMD und Intel bauen beides, auch unter derselben Bauart. */
const BY_VENDOR: Record<string, GpuKind> = { nvidia: "eigen", apple: "eingebaut", qualcomm: "eingebaut", arm: "eingebaut" };

/** Muster in Prüfreihenfolge, für klein geschriebene Namen ohne „(TM)“ und Gerätenummer. */
const BY_NAME: Record<string, { maker: RegExp; kinds: readonly (readonly [RegExp, GpuKind])[] }> = {
  amd: {
    maker: /\b(amd|ati|radeon)\b/,
    kinds: [
      [/\bvega ([3-9]|1[01])\b/, "eingebaut"], // auch „RX Vega 11 Graphics“
      [/\brx \d{3,4}|\bpro (wx ?|vega |[vwr])?\d{2,4}|\bvii\b|\bvega (56|64)\b/, "eigen"],
      [/\bgraphics\b|\b\d{3}m\b/, "eingebaut"],
    ],
  },
  intel: {
    maker: /\bintel\b/,
    kinds: [
      [/\barc (pro )?b3\d\d\b/, "eingebaut"], // B370 und B390 stecken im Prozessor, B5xx und B7xx sind Karten
      [/\barc (pro )?[ab]\d/, "eigen"],
      [/./, "eingebaut"],
    ],
  },
};

/** „ANGLE (AMD, AMD Radeon(TM) 860M Graphics (0x00001114) Direct3D11 …)“ wird „angle (amd, amd radeon 860m graphics  direct3d11 …)“. */
const plain = (name: string): string => name.toLowerCase().replace(/\((tm|r|c)\)|[™®]/g, "").replace(/\(?0x[0-9a-f]+\)?/g, "").replace(/ +/g, " ");

function kindByName({ maker, kinds }: (typeof BY_NAME)[string], name: string): GpuKind {
  const text = plain(name);
  // Bei zwei Karten verschiedener Hersteller kann WebGL auf der anderen laufen.
  if (SOFTWARE.test(text) || !maker.test(text)) return "unbekannt";
  return kinds.find(([pattern]) => pattern.test(text))?.[1] ?? "unbekannt";
}

/** `name` wird nur gelesen, wenn Hersteller und Beschreibung nicht genügen. */
export function gpuKind({ vendor, description, isFallbackAdapter }: GpuFacts, name: () => string = () => ""): GpuKind {
  if (isFallbackAdapter || SOFTWARE.test(description)) return "unbekannt";
  const maker = vendor.toLowerCase(), rules = BY_NAME[maker];
  return rules ? kindByName(rules, description || name()) : BY_VENDOR[maker] ?? "unbekannt";
}

/** Name der Grafik aus WebGL. Ohne Entwicklerschalter nennt WebGPU nur Hersteller und Bauart. Scheitert es, bleibt der Name leer. */
export function webglName(canvas: () => HTMLCanvasElement = () => document.createElement("canvas")): string {
  try {
    // Dieselbe Bitte wie in renderer.ts, sonst antwortet bei zwei Chips desselben Herstellers der falsche.
    const gl = Object.assign(canvas(), { width: 1, height: 1 }).getContext("webgl", { powerPreference: "high-performance" });
    if (!gl) return "";
    const ext = gl.getExtension("WEBGL_debug_renderer_info"), name = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return name;
  } catch { return ""; }
}
