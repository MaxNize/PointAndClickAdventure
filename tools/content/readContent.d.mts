// Typen für readContent.mjs, damit E2E-Specs ihn unter `strict` importieren können (FA-DEV-11).
export declare function readContent(dir: string): {
  files: Record<string, unknown>;
  errors: Array<{ code: string; file: string; message: string }>;
};
