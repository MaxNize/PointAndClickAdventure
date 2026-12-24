// Ein Bein mit drei Gelenken: Die Hüfte schwenkt um die Hochachse, Schenkel und Schiene beugen in der Ebene, die sie
// vorgibt. Knie und Fuß liegen deshalb immer in einer senkrechten Ebene, wie bei einer gebauten Maschine. Reine Rechnung.
type V3 = readonly [number, number, number];

export type LegBuild = {
  /** Hochachse der Hüfte im Bezug des Körpers */ hip: V3;
  /** Schenkelgelenk vor der Hochachse: nach außen, nach oben */ arm: readonly [number, number];
  thigh: number; shin: number;
};
/** Hüfte um y, Schenkel und Schiene um z, Bogenmaß. Bei 0 liegt der Schenkel waagerecht nach außen, und die Schiene steht senkrecht zu ihm nach unten. */
export type LegAngles = { hip: number; thigh: number; shin: number; /** So weit fehlt das Bein, wenn der Fuß außer Reichweite liegt (m) */ miss: number };

export function solveLeg({ hip, arm, thigh, shin }: LegBuild, ankle: V3, shorter = 0): LegAngles {
  const x = ankle[0] - hip[0], z = ankle[2] - hip[2], out = Math.hypot(x, z) - arm[0], up = ankle[1] - hip[1] - arm[1], low = shin - shorter;
  const wanted = Math.hypot(out, up), reach = thigh + low, d = Math.min(reach * 0.9999, Math.max(Math.abs(thigh - low) + 1e-4, wanted));
  const aim = Math.atan2(up, out), open = Math.acos(Math.min(1, (thigh * thigh + d * d - low * low) / (2 * thigh * d))), a = aim + open;
  const knee = [thigh * Math.cos(a), thigh * Math.sin(a)] as const;
  const fall = Math.atan2(d * Math.sin(aim) - knee[1], d * Math.cos(aim) - knee[0]);
  return { hip: Math.atan2(-z, x), thigh: a, shin: fall + Math.PI / 2 - a, miss: Math.abs(wanted - d) };
}

/** Knie und Knöchel im Bezug des Körpers, für Prüfungen */
export function jointsOf({ hip, arm, thigh, shin }: LegBuild, angles: LegAngles, shorter = 0): { root: V3; knee: V3; ankle: V3 } {
  const at = (out: number, up: number): V3 => [hip[0] + Math.cos(angles.hip) * out, hip[1] + up, hip[2] - Math.sin(angles.hip) * out];
  const a = angles.thigh, b = a + angles.shin - Math.PI / 2, low = shin - shorter, out = arm[0] + thigh * Math.cos(a), up = arm[1] + thigh * Math.sin(a);
  return { root: at(arm[0], arm[1]), knee: at(out, up), ankle: at(out + low * Math.cos(b), up + low * Math.sin(b)) };
}
