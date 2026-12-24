// Code-Gates (Gate-Datei, Freigabe der Architektur freiwillig, EP-11).
// NF-W-02: Kern ohne Browser-Abhängigkeiten. NF-W-04: Komplexität ≤ 10. NF-W-05: ≤ 200 Zeilen je Quelldatei.
// Bewusst nur diese Regeln. Welche Dateien geprüft werden, bestimmt tools/lint/lint.mjs, die Ausnahmen zu NF-W-04 und
// NF-W-05 stehen einzeln in tools/lint/ausnahmen.json.
import tseslint from "typescript-eslint";

const CODE = ["**/*.{ts,tsx,mjs,js}"];
const TESTS = ["**/*.test.{ts,mjs}", "e2e/**/*.spec.ts"];
const CORE = ["src/engine/core/**/*.{ts,tsx,mjs,js}"];

const nfw02 = (what) => `NF-W-02: ${what} ist in src/engine/core verboten. Der Kern läuft ohne Browser.`;
const restrictedImports = ["react", "react-dom", "gsap", "three"];

export default [
  {
    files: ["**/*.{ts,tsx}"],
    languageOptions: { parser: tseslint.parser },
  },
  {
    // Die 3D-Engine hat zusätzlich eine eigene ESLint-Konfiguration. Ihre `eslint-disable`-Kommentare nennen Regeln, die es
    // hier nicht gibt: Das Plugin ist nur geladen, keine seiner Regeln ist an. Unnötige Kommentare meldet engine3d selbst.
    files: ["engine3d/**/*.{ts,tsx,mjs,js}"],
    plugins: { "@typescript-eslint": tseslint.plugin },
    linterOptions: { reportUnusedDisableDirectives: "off" },
  },
  {
    files: CODE,
    rules: {
      complexity: ["error", { max: 10 }],
      "max-lines": ["error", { max: 200, skipBlankLines: false, skipComments: false }],
    },
  },
  {
    files: TESTS,
    rules: { "max-lines": "off" },
  },
  {
    files: CORE,
    rules: {
      "no-restricted-imports": ["error", {
        paths: restrictedImports.map((name) => ({ name, message: nfw02(`Import von „${name}“`) })),
        patterns: restrictedImports.map((name) => ({ group: [`${name}/*`], message: nfw02(`Import von „${name}/…“`) })),
      }],
      "no-restricted-globals": ["error",
        ...["window", "document", "localStorage", "fetch"].map((name) => ({ name, message: nfw02(`„${name}“`) })),
      ],
    },
  },
];
