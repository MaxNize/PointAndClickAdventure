// Was das Schema an der Leuchtfarbe nach Spielstand (`souls`) nicht sagt.
import type { Issue } from "./issues.ts";
import type { Acquaintance } from "./nightLook.ts";

/** `soul-fixed`: Die Farbe kann nicht wechseln. `soul-shadowed`: Der Eintrag kommt nie dran. */
export function soulIssues({ soul, souls }: Pick<Acquaintance, "soul" | "souls">, file: string): Issue[] {
  if (!souls) return [];
  const issues: Issue[] = [], conditions = souls.map((s) => JSON.stringify(s.if));
  if (!soul.startsWith("#")) issues.push({ level: "error", code: "figure.soul-fixed", file, path: "acquaintance.soul", message: `„${soul}“ ist eine Farbe der Palette und bleibt fest. Mit \`souls\` braucht \`soul\` eine eigene Farbe als #rrggbb` });
  conditions.forEach((c, i) => {
    const first = conditions.indexOf(c);
    if (first < i) issues.push({ level: "error", code: "figure.soul-shadowed", file, path: `acquaintance.souls[${i}]`, message: `Dieselbe Bedingung steht schon in souls[${first}], dieser Eintrag gilt nie` });
  });
  return issues;
}
