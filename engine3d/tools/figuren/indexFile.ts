// `index.ts` einer gelieferten Figur und ihrer feinen Fassung: was der Import schreibt und woran er eigene Assets erkennt.
import fs from "node:fs";
import path from "node:path";
import { fineOf } from "../../assets-src/kit/figur/limits.ts";

export const readIf = (file: string) => (fs.existsSync(file) ? fs.readFileSync(file) : undefined);

const KIT = `import { importedFigure } from "../kit/import/figure.ts";\n`;
export const indexOf = (id: string) => `${KIT}\nexport default await importedFigure("${id}");\n`;

type Extension = { name: string; file: string };
/** `extend` steht in einer Datei neben index.ts und kommt mit einer eigenen Import-Zeile herein (docs/figuren-import.md). */
export function extensionIn(text: string, id: string): Extension | undefined {
  const name = new RegExp(`^export default await importedFigure\\("${id}", \\{ extend: (\\w+) \\}\\);$`, "m").exec(text)?.[1], file = name && new RegExp(`^import \\{ ${name} \\} from "\\./([\\w-]+\\.ts)";$`, "m").exec(text)?.[1];
  return name && file ? { name, file } : undefined;
}
/** Quelltext der feinen Fassung. Sie bekommt dieselben eigenen Clips und Teile wie die normale. */
export const fineIndexOf = (id: string, extension?: Extension) => (extension
  ? `${KIT}import { ${extension.name} } from "../${id}/${extension.file}";\n\nexport default await importedFigure("${id}", { extend: ${extension.name}, fine: true });\n`
  : `${KIT}\nexport default await importedFigure("${id}", { fine: true });\n`);
/** Mit welcher Erweiterung auch immer: So schreibt es nur der Import */
function isFineIndex(text: string, id: string): boolean {
  const [, name, file] = /^import \{ (\w+) \} from "\.\.\/[\w-]+\/([\w-]+\.ts)";$/m.exec(text.replace(KIT, "")) ?? [];
  return text === fineIndexOf(id, name && file ? { name, file } : undefined);
}

const textOf = (root: string, id: string) => readIf(path.join(root, "assets-src", id, "index.ts"))?.toString().replaceAll("\r\n", "\n");
/** Mit `extend` hat eine Figur eigene Clips und Teile und bleibt trotzdem eine Lieferung. Steht in index.ts etwas anderes, ist es ein eigenes Asset, etwa `vita`. */
export const isOwnAsset = (root: string, id: string): boolean => { const now = textOf(root, id); return now !== undefined && now !== indexOf(id) && !extensionIn(now, id); };

/** Wem der Ordner der feinen Fassung gehört. Liegt neben der erzeugten Zeile noch etwas, hat dort jemand gearbeitet. Ohne Ordner nichts. */
export function fineOwner(root: string, id: string): "import" | "own" | undefined {
  const dir = path.join(root, "assets-src", fineOf(id)), files = fs.existsSync(dir) ? fs.readdirSync(dir) : [];
  if (!files.length) return undefined;
  return files.length === 1 && isFineIndex(textOf(root, fineOf(id)) ?? "", id) ? "import" : "own";
}

/** Steht dort, was der Import heute schriebe? Nach einem neuen `extend` zieht erst ein neuer Lauf die feine Fassung nach. */
export const fineIndexStale = (root: string, id: string): boolean => fineOwner(root, id) !== "own" && textOf(root, fineOf(id)) !== fineIndexOf(id, extensionIn(textOf(root, id) ?? "", id));
