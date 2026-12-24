// JSON mit kurzen Zeilen statt einer Zahl je Zeile: Was in die Breite passt, steht in einer Zeile. So bleiben Diffs lesbar.
const WIDTH = 120;

const inline = (v) => {
  if (Array.isArray(v)) return `[${v.map(inline).join(", ")}]`;
  if (v === null || typeof v !== "object") return JSON.stringify(v);
  const body = Object.entries(v).map(([k, x]) => `${JSON.stringify(k)}: ${inline(x)}`).join(", ");
  return body ? `{ ${body} }` : "{}";
};

function lines(v, indent, prefix) {
  const flat = inline(v);
  if (v === null || typeof v !== "object" || indent.length + prefix.length + flat.length < WIDTH) return prefix + flat;
  const deeper = `${indent}  `;
  const parts = Array.isArray(v) ? v.map((x) => lines(x, deeper, "")) : Object.entries(v).map(([k, x]) => lines(x, deeper, `${JSON.stringify(k)}: `));
  const [open, close] = Array.isArray(v) ? "[]" : "{}";
  return `${prefix}${open}\n${parts.map((p) => deeper + p).join(",\n")}\n${indent}${close}`;
}

export const formatJson = (value) => `${lines(value, "", "")}\n`;
