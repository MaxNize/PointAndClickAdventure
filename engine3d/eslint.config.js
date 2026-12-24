import reactHooks from "eslint-plugin-react-hooks";
import tseslint from "typescript-eslint";

const BROWSER = Object.fromEntries(["window", "document", "navigator", "location", "performance", "console", "fetch", "URL",
  "URLSearchParams", "requestAnimationFrame", "cancelAnimationFrame", "setTimeout", "clearTimeout", "devicePixelRatio"].map((n) => [n, "readonly"]));

export default tseslint.config(
  // Fremder und erzeugter Code. Die Engine hat eigene Regeln.
  { ignores: ["node_modules/", "dist/", "assets-out/", "test-results/"] },
  ...tseslint.configs.recommended,
  { linterOptions: { reportUnusedDisableDirectives: "error" } },
  {
    rules: {
      "no-undef": "off",
      eqeqeq: "error",
      "prefer-const": "error",
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_" }],
      "@typescript-eslint/consistent-type-imports": "error",
    },
  },
  { files: ["src/**/*.{ts,tsx}"], plugins: { "react-hooks": reactHooks }, rules: reactHooks.configs.recommended.rules,
    languageOptions: { globals: BROWSER } },
  {
    // Assets sind bytegleich nur ohne Zufall und Uhr.
    files: ["assets-src/**/*.ts"],
    rules: { "no-restricted-properties": ["error",
      { object: "Math", property: "random", message: "Benutze kit.rng(seed)." },
      { object: "Date", property: "now", message: "Assets dürfen nicht von der Uhr abhängen." }] },
  },
);
