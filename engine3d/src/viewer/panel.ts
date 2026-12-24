// Bedienfeld: schreibt in die Adresse, damit sich jede Einstellung als Link oder für `npm run sheet` weitergeben lässt.
import { VIEWS, CHANNELS, type ViewerOptions } from "./options.ts";
import type { ViewerAsset } from "./asset.ts";

export function showPanel(asset: ViewerAsset, start: ViewerOptions, states: readonly string[], set: (key: string, value: string | null) => void): void {
  const panel = document.getElementById("panel")!;
  const select = (key: string, label: string, values: readonly string[], current: string) => {
    const box = document.createElement("select"), row = document.createElement("label");
    box.append(...values.map((v) => new Option(v || "–", v, false, v === current)));
    box.onchange = () => set(key, box.value || null);
    row.append(`${label} `, box);
    return row;
  };
  const check = (label: string, on: boolean, change: (on: boolean) => void) => {
    const box = Object.assign(document.createElement("input"), { type: "checkbox", checked: on }), row = document.createElement("label");
    box.onchange = () => change(box.checked);
    row.append(box, ` ${label}`);
    return row;
  };
  const hidden = new Set(start.hide), spinning = new Set(start.spin.map((s) => s.node)), named = (prefix: string) => asset.names.filter((n) => n.startsWith(prefix)).sort();
  panel.append(
    select("view", "Ansicht", VIEWS, start.view), select("focus", "Ziel", ["", ...asset.names.filter((n) => n.includes(":")).sort()], start.focus ?? ""),
    select("light", "Licht", ["raum", "studio"], start.light), select("channel", "Kanal", ["", ...CHANNELS], start.channel ?? ""), select("state", "Zustand", ["", ...states], start.state ?? ""), select("clip", "Clip", ["", ...asset.clips.map((c) => c.name)], start.clip ?? ""),
    check("Drehteller", start.turn, (on) => set("turn", on ? "1" : null)), check("Drahtgitter", start.wire, (on) => set("wire", on ? "1" : null)),
    check("Klickkörper", start.hotspots, (on) => set("hotspots", on ? "1" : null)), check("Zollstock", start.ruler, (on) => set("ruler", on ? "1" : null)),
    ...named("part:").map((n) => check(n, !hidden.has(n), (on) => { if (on) hidden.delete(n); else hidden.add(n); set("hide", [...hidden].join(",") || null); })),
    ...named("pivot:").map((n) => check(`${n} dreht`, spinning.has(n), (on) => { if (on) spinning.add(n); else spinning.delete(n); set("spin", [...spinning].map((s) => `${s}:10`).join(",") || null); })),
    Object.assign(document.createElement("a"), { href: "/klang.html", textContent: "Hörproben", style: "color: #ffcf6b" }),
  );
}
