// Nur für Tests: trägt die Zeilen, die `npm run neu` nennt, von Hand ein. Liest den gezeigten Text, nicht die Daten dahinter,
// damit auch auffällt, wenn man ihn so nicht abschreiben könnte.
import fs from "node:fs";
import path from "node:path";

type Json = Record<string, unknown>;

export function enterLines(root: string, text: string): string[] {
  const start = text.indexOf("Diese Zeilen"), shown = start < 0 ? [] : text.slice(start, text.lastIndexOf("\nDanach:")).split("\n").slice(1), files: string[] = [];
  let json: Json = {}, key = "", block: string[] = [];
  const flush = () => {
    if (!block.length) return;
    const there = json[key];
    // Eine Liste enthält Objekte ohne Namen davor.
    json[key] = block[0]!.trimStart().startsWith("{") ? [...((there as unknown[] | undefined) ?? []), ...(JSON.parse(`[${block.join("\n")}]`) as unknown[])] : { ...(there as Json), ...(JSON.parse(`{${block.join("\n")}}`) as Json) };
    block = [];
  };
  const save = () => { flush(); if (files.length) fs.writeFileSync(path.join(root, files.at(-1)!), JSON.stringify(json)); };
  for (const line of shown.filter((l) => l.trim())) {
    const under = /^ {2}unter "(\w+)":$/.exec(line);
    if (under) { flush(); key = under[1]!; } else if (line.startsWith("    ")) block.push(line);
    else { save(); files.push(line); json = JSON.parse(fs.readFileSync(path.join(root, line), "utf8")) as Json; }
  }
  save();
  return files;
}
