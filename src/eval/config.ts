import { readFile } from "node:fs/promises";
import type { ClassificationProvider } from "../classifier/index.ts";
import { createLocalProvider, parseLocalConfig } from "../classifier/providers/local/index.ts";
import { createSystemOneProvider, parseSystemOneConfig } from "../classifier/providers/systemone/index.ts";
import type { Pricing } from "./metrics.ts";

export interface CandidateConfig {
  id: string;
  kind: string;
  config: Record<string, unknown>;
  price: Pricing;
}

export interface EvalConfig {
  /** Umbral del resumen principal cuando no se fija otro con `--threshold`. */
  threshold: number;
  targetAccuracy: number;
  minCoverage: number;
  candidates: CandidateConfig[];
}

export interface ProviderMetrics {
  latencyMs: number;
  inputTokens?: number;
  outputTokens?: number;
}

export interface ProviderHooks {
  onMetrics: (metrics: ProviderMetrics) => void;
  fetch?: typeof fetch;
}

export type ProviderFactory = (config: Record<string, unknown>, hooks: ProviderHooks) => ClassificationProvider;

export class ProviderRegistry {
  private readonly factories = new Map<string, ProviderFactory>();

  register(kind: string, factory: ProviderFactory): this {
    if (this.factories.has(kind)) throw new Error(`El tipo de proveedor "${kind}" ya está registrado`);
    this.factories.set(kind, factory);
    return this;
  }

  has(kind: string): boolean {
    return this.factories.has(kind);
  }

  kinds(): string[] {
    return [...this.factories.keys()];
  }

  create(kind: string, config: Record<string, unknown>, hooks: ProviderHooks): ClassificationProvider {
    const factory = this.factories.get(kind);
    if (!factory) throw new Error(`Tipo de proveedor desconocido "${kind}". Registrados: ${this.kinds().join(", ") || "ninguno"}`);
    return factory(config, hooks);
  }
}

/** Registro con los proveedores incluidos. Otros (por ejemplo Jev) se añaden con `register` sin tocar el runner. */
export function defaultRegistry(): ProviderRegistry {
  return new ProviderRegistry()
    .register("local", (config, hooks) => createLocalProvider(parseLocalConfig(config), hooks))
    .register("systemone", (config, hooks) => createSystemOneProvider(parseSystemOneConfig(config), hooks));
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

function unitInterval(value: unknown, name: string, fallback: number): number {
  const result = value === undefined ? fallback : value;
  if (typeof result !== "number" || !Number.isFinite(result) || result < 0 || result > 1) throw new RangeError(`${name} debe ser un número entre 0 y 1`);
  return result;
}

function price(value: unknown, id: string): Pricing {
  if (value === undefined) return { inputPerMillion: 0, outputPerMillion: 0 };
  if (!isRecord(value)) throw new TypeError(`El precio de "${id}" debe ser un objeto`);
  const read = (field: string): number => {
    const amount = value[field] ?? 0;
    if (typeof amount !== "number" || !Number.isFinite(amount) || amount < 0) throw new RangeError(`price.${field} de "${id}" debe ser un número >= 0`);
    return amount;
  };
  return { inputPerMillion: read("inputPerMillion"), outputPerMillion: read("outputPerMillion") };
}

export function parseEvalConfig(value: unknown, registry: ProviderRegistry = defaultRegistry()): EvalConfig {
  if (!isRecord(value)) throw new TypeError("La configuración de evaluación debe ser un objeto JSON");
  if (!Array.isArray(value.candidates) || !value.candidates.length) throw new TypeError("candidates debe ser una lista no vacía");
  const seen = new Set<string>();
  const candidates = (value.candidates as unknown[]).map((entry, index): CandidateConfig => {
    if (!isRecord(entry)) throw new TypeError(`candidates[${index}] debe ser un objeto`);
    const { id, kind, config } = entry;
    if (typeof id !== "string" || !id.trim() || id !== id.trim() || /[\\/]/.test(id)) throw new TypeError(`candidates[${index}].id debe ser texto sin espacios en los extremos ni barras`);
    if (seen.has(id)) throw new Error(`Id de candidato duplicado: "${id}"`);
    seen.add(id);
    if (typeof kind !== "string" || !registry.has(kind)) throw new TypeError(`candidates[${index}].kind "${String(kind)}" no está registrado (${registry.kinds().join(", ")})`);
    if (config !== undefined && !isRecord(config)) throw new TypeError(`candidates[${index}].config debe ser un objeto`);
    return { id, kind, config: config ?? {}, price: price(entry.price, id) };
  });
  return {
    threshold: unitInterval(value.threshold, "threshold", 0.7),
    targetAccuracy: unitInterval(value.targetAccuracy, "targetAccuracy", 0.9),
    minCoverage: unitInterval(value.minCoverage, "minCoverage", 0.1),
    candidates,
  };
}

export async function loadEvalConfig(path: string, registry?: ProviderRegistry): Promise<EvalConfig> {
  return parseEvalConfig(JSON.parse(await readFile(path, "utf8")), registry);
}
