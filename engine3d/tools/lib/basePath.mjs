// Unter welchem Pfad die gebaute Seite liegt, z. B. `/PointAndClickAdventure/` auf GitHub Pages (FA-E-61). Vorgabe ist `/`.
// Schrägstriche am Rand sind freiwillig: Git Bash unter Windows macht aus einer Variable mit führendem Schrägstrich einen
// Pfad auf der Festplatte. Dort `BASE_PATH=PointAndClickAdventure` schreiben.
export function basePath({ BASE_PATH = "" }) {
  const names = BASE_PATH.split("/").filter(Boolean), wrong = names.find((n) => !/^[\w.-]*[\w-][\w.-]*$/.test(n));
  if (wrong !== undefined) throw new Error(`pages.base-invalid: BASE_PATH „${BASE_PATH}“ ist kein Pfad einer Webadresse („${wrong}“). In Git Bash ohne Schrägstrich am Anfang schreiben, z. B. BASE_PATH=PointAndClickAdventure`);
  return ["", ...names, ""].join("/").replace(/^\/+$/, "/");
}
