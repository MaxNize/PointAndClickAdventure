// Regeln, die für alle Inhalte von Kapitel 1 gelten, egal in welchem Raum.
import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import { readContent } from "../../../tools/content/readContent.mjs";
import { ROOT } from "../../tools/lib/alias.mjs";
import { GAMES } from "../../tools/lib/games.mjs";

type Node = { type?: string; cond?: unknown; else?: unknown };

/** Stellen, an denen direkt im `else` noch einmal nach derselben Bedingung gefragt wird */
function askedTwice(node: unknown, at: string): string[] {
  if (typeof node !== "object" || node === null) return [];
  const { type, cond, else: other } = node as Node, again = type === "if" && Array.isArray(other) ? (other as Node[]).filter((e) => e.type === "if" && JSON.stringify(e.cond) === JSON.stringify(cond)) : [];
  return [...again.map(() => `${at}: ${JSON.stringify(cond)}`), ...Object.entries(node).flatMap(([key, child]) => askedTwice(child, `${at}/${key}`))];
}

test("FA-E-41: Kein `else` in Kapitel 1 fragt noch einmal nach der Bedingung, die gerade nicht galt", () => {
  const { files } = readContent(path.join(ROOT, GAMES.kapitel1.content));
  assert.ok(Object.keys(files).length > 50);
  assert.deepEqual(Object.entries(files).flatMap(([file, json]) => askedTwice(json, file)), []);
  // Gegenprobe
  const cond = { flag: "a" };
  assert.equal(askedTwice({ type: "if", cond, then: [], else: [{ type: "if", cond, then: [] }] }, "probe").length, 1);
});
