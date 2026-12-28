// Testinhalt ohne seine Waage (FA-E-67), für Tests, die Gegenstände wegnehmen oder austauschen, auf die sie verweist.
const ROOM = "content/rooms/nebenraum/room";
const isScale = (name) => name.includes("waage");

/** Ändert `files` und gibt sie zurück. */
export function withoutScale(files) {
  for (const name of Object.keys(files)) if (name.startsWith("content/scales/") || isScale(name)) delete files[name];
  const { parts, hotspots } = files[`${ROOM}.json`];
  for (const list of [parts, hotspots]) for (const name of Object.keys(list)) if (isScale(name)) delete list[name];
  files[`${ROOM}.svg`] = files[`${ROOM}.svg`].split("\n").filter((line) => !isScale(line)).join("\n");
  return files;
}
