// Welche Dateien zu einer Lieferung gehören, und wie sie samt Ordner aus dem Browser kommen. Läuft auch in Node (tools/figurenraum).

export const DATA_FILES = ["figur.json", "materialien.json", "steckbrief.json"] as const;
/** So viel darf eine Lieferung haben, gepackt wie ausgepackt. Eine Figur hat um die 2 MB. */
export const MAX_BYTES = 300 * 1024 * 1024;

/** So viele Figuren prüft der Figurenraum auf einmal. Die ganze Besetzung hat 57. */
export const MAX_FIGURES = 60;

export const baseOf = (path: string) => path.slice(path.lastIndexOf("/") + 1);
/** Vorschaubilder, Arbeitsdateien und was macOS dazulegt, bleiben liegen. */
export function belongs(path: string): boolean {
  const name = baseOf(path).toLowerCase();
  if (name.startsWith(".") || path.includes("__MACOSX/")) return false;
  return name.endsWith(".glb") || name.endsWith(".zip") || (DATA_FILES as readonly string[]).includes(name);
}

/** Pfad mit Ordner, wenn der Browser ihn kennt. Eine einzelne Datei hat nur ihren Namen. */
export const pathOf = (file: File) => file.webkitRelativePath || file.name;

const fileOf = (entry: FileSystemFileEntry) => new Promise<File>((done, fail) => entry.file(done, fail));
/** Der Browser gibt höchstens 100 Einträge auf einmal heraus. */
async function listOf(folder: FileSystemDirectoryEntry): Promise<FileSystemEntry[]> {
  const reader = folder.createReader(), all: FileSystemEntry[] = [];
  for (;;) {
    const some = await new Promise<FileSystemEntry[]>((done, fail) => reader.readEntries(done, fail));
    if (!some.length) return all;
    all.push(...some);
  }
}
async function filesIn(entry: FileSystemEntry): Promise<File[]> {
  if (entry.isDirectory) return (await Promise.all((await listOf(entry as FileSystemDirectoryEntry)).map(filesIn))).flat();
  const path = entry.fullPath.replace(/^\//, "");
  if (!belongs(path)) return [];
  const file = await fileOf(entry as FileSystemFileEntry);
  // Beim Ziehen verschweigt der Browser den Ordner. Ohne ihn wären zwei Figuren nicht auseinanderzuhalten
  Object.defineProperty(file, "webkitRelativePath", { value: path });
  return [file];
}

/** Alles, was jemand auf die Seite zieht, auch ganze Ordner. Im Ereignis `drop` sofort aufrufen, danach sind die Einträge weg. */
export async function droppedFiles(data: Pick<DataTransfer, "items" | "files">): Promise<File[]> {
  const entries = [...data.items].flatMap((item) => item.webkitGetAsEntry?.() ?? []), files = [...data.files];
  return entries.length ? (await Promise.all(entries.map(filesIn))).flat() : files;
}
