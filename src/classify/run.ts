import { readFile } from "node:fs/promises";
import { createClassifier, type ClassificationProvider } from "../classifier/index.ts";
import type { Taxonomy } from "../domain.ts";
import { defaultRegistry, type ProviderRegistry } from "../eval/config.ts";
import { loadTaxonomy } from "../taxonomy.ts";
import { parseEml } from "./eml.ts";

export interface ClassifyConfig {
  provider: { kind: string; config: Record<string, unknown> };
  taxonomy: string;
  threshold: number;
}

export const DEFAULT_THRESHOLD = 0.4;

export function parseClassifyConfig(value: unknown): ClassifyConfig {
  const record = value as Record<string, unknown> | null;
  const provider = record?.provider as Record<string, unknown> | undefined;
  if (!record || typeof provider?.kind !== "string") throw new TypeError("La configuración necesita provider.kind");
  const config = provider.config ?? {};
  if (typeof config !== "object" || config === null || Array.isArray(config)) throw new TypeError("provider.config debe ser un objeto");
  if (typeof record.taxonomy !== "string" || !record.taxonomy) throw new TypeError("La configuración necesita taxonomy (ruta del fichero)");
  const threshold = record.threshold ?? DEFAULT_THRESHOLD;
  if (typeof threshold !== "number" || !Number.isFinite(threshold) || threshold < 0 || threshold > 1) {
    throw new RangeError("threshold debe ser un número entre 0 y 1");
  }
  return { provider: { kind: provider.kind, config: config as Record<string, unknown> }, taxonomy: record.taxonomy, threshold };
}

export async function loadClassifyConfig(path: string): Promise<ClassifyConfig> {
  let raw: string;
  try {
    raw = await readFile(path, "utf8");
  } catch (cause) {
    throw new Error(`No se pudo leer la configuración ${path}`, { cause });
  }
  return parseClassifyConfig(JSON.parse(raw));
}

export interface FileResult {
  file: string;
  subject?: string;
  destinationId?: string | null;
  confidence?: number;
  abstained?: boolean;
  rationale?: string;
  latencyMs?: number;
  ignoredAttachments?: number;
  warnings?: string[];
  error?: string;
}

export interface ClassifyOptions {
  files: string[];
  config: ClassifyConfig;
  threshold?: number;
  registry?: ProviderRegistry;
  taxonomy?: Taxonomy;
  /** Lee un fichero (o stdin con "-"). */
  read?: (file: string) => Promise<Buffer>;
  now?: () => number;
}

export async function classifyFiles(options: ClassifyOptions): Promise<FileResult[]> {
  const { config } = options;
  const taxonomy = options.taxonomy ?? await loadTaxonomy(config.taxonomy);
  const provider: ClassificationProvider = (options.registry ?? defaultRegistry()).create(config.provider.kind, config.provider.config, { onMetrics: () => {} });
  const classifier = createClassifier(provider, options.threshold ?? config.threshold);
  const read = options.read ?? ((file: string) => readFile(file));
  const now = options.now ?? Date.now;

  const results: FileResult[] = [];
  for (const file of options.files) {
    let parsed;
    try {
      const content = await read(file);
      parsed = parseEml(content);
      if (!parsed.subject && !parsed.body && !content.length) throw new Error("el fichero está vacío");
    } catch (cause) {
      results.push({ file, error: `No se pudo leer el correo: ${cause instanceof Error ? cause.message : String(cause)}` });
      continue;
    }
    const base = { file, subject: parsed.subject.slice(0, 80), ignoredAttachments: parsed.ignoredAttachments, warnings: parsed.warnings };
    const started = now();
    try {
      const decision = await classifier.classify({ subject: parsed.subject, body: parsed.body }, taxonomy);
      results.push({
        ...base, destinationId: decision.destinationId, confidence: decision.confidence, abstained: decision.abstained,
        rationale: decision.rationale, latencyMs: now() - started,
      });
    } catch (cause) {
      const detail = cause instanceof Error ? cause.message : String(cause);
      results.push({ ...base, error: `Error de inferencia: ${detail}. ¿Está el servidor en marcha (ollama serve) y el modelo descargado?` });
    }
  }
  return results;
}

export function formatResult(result: FileResult, json: boolean): string {
  if (json) return JSON.stringify(result);
  const lines: string[] = [];
  if (result.error) {
    lines.push(`${result.file} → ERROR: ${result.error}`);
  } else if (result.abstained) {
    lines.push(`${result.file} → ABSTENCIÓN (confianza ${result.confidence?.toFixed(2)}, ${result.latencyMs} ms)`);
  } else {
    lines.push(`${result.file} → ${result.destinationId} (confianza ${result.confidence?.toFixed(2)}, ${result.latencyMs} ms)`);
  }
  if (result.subject) lines.push(`  asunto: ${result.subject}`);
  if (result.rationale) lines.push(`  motivo: ${result.rationale}`);
  if (result.ignoredAttachments) lines.push(`  aviso: ${result.ignoredAttachments} adjunto(s) ignorado(s) (solo texto)`);
  for (const warning of result.warnings ?? []) lines.push(`  aviso: ${warning}`);
  return lines.join("\n");
}

export function summarize(results: FileResult[]): string {
  const errors = results.filter((result) => result.error).length;
  const abstentions = results.filter((result) => result.abstained).length;
  return `Total ${results.length}: ${results.length - errors - abstentions} clasificados, ${abstentions} abstenciones, ${errors} errores.`;
}
