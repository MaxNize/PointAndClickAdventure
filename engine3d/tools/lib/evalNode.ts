// Rechnet einen TSL-Ausdruck auf dem Prozessor nach, damit Tests Zahlen prüfen können statt nur den Aufbau. Kennt nur, was
// seine Tests brauchen: Zahlen, Farben, Uniforms, Grundrechenarten, `mix`, `smoothstep`, `pow`, `abs`, `exp`, `negate`, `oneMinus`, `clamp`,
// `min`, `max`, `lessThan`, `greaterThan`, `not`, `select`, `sin`, `cos`, `fract`, `floor`, `length`, `dot`, `distance`, Kanäle (`.x`, `.xyz`) und `vec3` aus Einzelwerten. Wahr ist 1, falsch 0. Anderes ist ein Fehler.
import { Color, Vector2, Vector3, Vector4, type Node } from "three/webgpu";

type Any = { type: string; value?: unknown; node?: Any; op?: string; method?: string; aNode?: Any; bNode?: Any; cNode?: Any; condNode?: Any; ifNode?: Any; elseNode?: Any; components?: string; nodes?: Any[] };
const clamp = (x: number) => Math.min(1, Math.max(0, x));
type Call = (a: number, b: number, c: number) => number;
const OPS: Record<string, Call> = { "+": (a, b) => a + b, "-": (a, b) => a - b, "*": (a, b) => a * b, "/": (a, b) => a / b, "<": (a, b) => Number(a < b), ">": (a, b) => Number(a > b), "!": (a) => 1 - a };
const CALLS: Record<string, Call> = {
  exp: Math.exp, negate: (a) => -a, oneMinus: (a) => 1 - a, clamp: (x, low, high) => Math.min(high, Math.max(low, x)),
  mix: (a, b, t) => a + (b - a) * t, pow: (a, b) => a ** b, abs: Math.abs, min: (a, b) => Math.min(a, b), max: (a, b) => Math.max(a, b),
  sin: Math.sin, cos: Math.cos, fract: (a) => a - Math.floor(a), floor: Math.floor,
  smoothstep: (from, to, x) => { const t = clamp((x - from) / (to - from)); return t * t * (3 - 2 * t); },
};

/** Aus allen Kanälen eine Zahl */
const WHOLE: Record<string, (a: number[], b: number[]) => number> = { length: (a) => Math.hypot(...a), dot: (a, b) => a.reduce((sum, x, i) => sum + x * b[i]!, 0), distance: (a, b) => Math.hypot(...a.map((x, i) => x - b[i]!)) };

function constant(value: unknown): number[] {
  if (typeof value === "number") return [value];
  if (value instanceof Color || value instanceof Vector3 || value instanceof Vector2 || value instanceof Vector4) return value.toArray();
  throw new Error(`Wert nicht nachgerechnet: ${String(value)}`);
}

/** Wert je Kanal, eine Zahl hat einen */
export function evalNode(node: Node): number[] {
  const n = node as unknown as Any;
  if (n.value !== undefined && !n.aNode) return constant(n.value);
  if (n.nodes) return n.nodes.flatMap((p) => evalNode(p as unknown as Node));
  if (n.components) { const all = evalNode(n.node as unknown as Node); return [...n.components].map((c) => all["xyzw".indexOf(c)]!); }
  if (n.node && !n.aNode) return evalNode(n.node as unknown as Node);
  if (n.condNode) return evalNode((evalNode(n.condNode as unknown as Node)[0] ? n.ifNode : n.elseNode) as unknown as Node);
  return called(n, [n.aNode, n.bNode, n.cNode].map((p) => (p ? evalNode(p as unknown as Node) : [0])));
}

function called(n: Any, parts: number[][]): number[] {
  const whole = WHOLE[n.method ?? ""];
  return whole ? [whole(parts[0]!, parts[1]!)] : perChannel(callOf(n), parts);
}

function callOf({ type, op, method = "" }: Any): Call {
  const call = op === undefined ? CALLS[method] : OPS[op];
  if (!call) throw new Error(`Knoten nicht nachgerechnet: ${type} ${op ?? method}`);
  return call;
}

function perChannel(call: Call, parts: number[][]): number[] {
  const size = Math.max(...parts.map((p) => p.length));
  return Array.from({ length: size }, (_, i) => call(...(parts.map((p) => p[p.length === 1 ? 0 : i]!) as [number, number, number])));
}
