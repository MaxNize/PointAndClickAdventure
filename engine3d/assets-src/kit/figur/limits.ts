// Feste Grenzen für die Dreiecke einer 3D-Figur, je Rolle und Fassung (docs/vertrag/figur.md). Die Zahlen stehen nur hier: Bau,
// Prüfung und Seite lesen sie von hier. Deshalb ohne three. Unter assets-src/, denn aus ihr folgt auch, wie der Bau kürzt.

export const ROLES = ["spielfigur", "wichtig", "neben"] as const;
/** Wie wichtig eine Figur ist, `role` in world3d/figuren/<id>.json. Ohne Angabe `neben` */
export type Role = (typeof ROLES)[number];
/** Fassung einer Figur. `normal` gibt es immer, `fein` ist freiwillig */
export type Detail = "normal" | "fein";

export const FIGURE_LIMITS: Readonly<Record<Role, Readonly<Record<Detail, number>>>> = {
  spielfigur: { normal: 150_000, fein: 300_000 },
  wichtig: { normal: 100_000, fein: 250_000 },
  neben: { normal: 75_000, fein: 150_000 },
};
const NAMES: Readonly<Record<Role, string>> = { spielfigur: "Spielfigur", wichtig: "wichtige Figur", neben: "Nebenfigur" };

const FINE = "-fein";
/** Kennung des Assets mit der feinen Fassung */
export const fineOf = (id: string) => `${id}${FINE}`;
/** Figur, zu der diese feine Fassung gehört. Ohne Endung nichts */
export const normalOf = (id: string): string | undefined => (id.endsWith(FINE) ? id.slice(0, -FINE.length) : undefined);

/** So viele Dreiecke darf diese Fassung höchstens haben. */
export const limitFor = (role: Role = "neben", detail: Detail = "normal"): number => FIGURE_LIMITS[role][detail];

/** Meldung mit Code, wenn es zu viele sind, sonst nichts. Genau an der Grenze ist erlaubt. */
export function overLimit(triangles: number, role: Role = "neben", detail: Detail = "normal"): string | undefined {
  const most = limitFor(role, detail), say = (n: number) => n.toLocaleString("de-DE");
  return triangles > most ? `figure.triangles: ${say(triangles)} Dreiecke, als ${NAMES[role]} sind ${say(most)} erlaubt` : undefined;
}
