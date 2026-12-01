import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { cpus, platform, totalmem } from "node:os";
import { basename, join } from "node:path";
import type { Taxonomy } from "../domain.ts";
import { createClassifier } from "../classifier/index.ts";
import { loadTaxonomy } from "../taxonomy.ts";
import { defaultRegistry, type EvalConfig, type ProviderMetrics, type ProviderRegistry } from "./config.ts";
import type { ResultRow } from "./metrics.ts";
import { appendResult, readResults } from "./results.ts";

export const MAX_CONSECUTIVE_ERRORS = 5;

export interface EvalExample {
  id: string;
  groupId: string;
  language: string;
  email: { subject: string; body: string };
  expectedDestinationId: string;
}

export interface RunOptions {
  config: EvalConfig;
  registry?: ProviderRegistry;
  /** Directorio `data/prepared/<huella>/` de S2. */
  datasetDir: string;
  batch: string;
  /** Taxonomía alternativa con los mismos ids. Por defecto, la `taxonomy.json` del dataset. */
  taxonomyPath?: string;
  outDir: string;
  /** Nombre de la ejecución. Por defecto, el del lote. Repetirlo reanuda. */
  run?: string;
  limit?: number;
  only?: string;
  fetch?: typeof fetch;
  log?: (line: string) => void;
}

export interface CandidateSummary {
  id: string;
  done: number;
  errors: number;
  aborted: boolean;
  message?: string;
}

export interface RunSummary {
  runDir: string;
  candidates: CandidateSummary[];
}

export interface RunMeta {
  schema: 1;
  fingerprint: string;
  batch: string;
  purpose: string;
  taxonomy: { sha256: string; ids: string[]; custom: boolean };
  limit: number | null;
  sampleSize: number;
  createdAt: string;
  hardware: { cpu: string; cores: number; memoryGiB: number; platform: string };
  candidates: { id: string; kind: string; model: string | null; quantization: string | null; price: { inputPerMillion: number; outputPerMillion: number } }[];
}

interface Opening {
  batch: string;
  purpose?: string;
  retiredFromEvaluation?: boolean;
}

const sha256 = (data: string | Buffer): string => createHash("sha256").update(data).digest("hex");
const text = (value: unknown): string | null => (typeof value === "string" ? value : null);

/** Cada k-ésimo ejemplo, sin aleatoriedad, hasta `limit`. */
export function sampleExamples<T>(examples: T[], limit?: number): T[] {
  if (limit === undefined || limit >= examples.length) return examples;
  const step = Math.ceil(examples.length / limit);
  return examples.filter((_, index) => index % step === 0).slice(0, limit);
}

async function readOpenings(datasetDir: string, batch: string): Promise<Opening[]> {
  let raw: string;
  try {
    raw = await readFile(join(datasetDir, "openings.json"), "utf8");
  } catch (cause) {
    throw new Error(`No se encontró openings.json en ${datasetDir}: prepara el dataset con dataset:prepare`, { cause });
  }
  const entries = (JSON.parse(raw) as Opening[]).filter((entry) => entry.batch === batch);
  if (!entries.length) {
    throw new Error(`El lote "${batch}" no figura en openings.json: ábrelo antes con dataset:open. El runner no abre lotes reservados.`);
  }
  if (entries.some((entry) => entry.retiredFromEvaluation)) {
    throw new Error(`El lote "${batch}" está retirado de evaluación (se usó para ajustar). Usa otro lote abierto.`);
  }
  return entries;
}

async function readExamples(path: string, ids: ReadonlySet<string>): Promise<EvalExample[]> {
  const lines = (await readFile(path, "utf8")).split("\n").filter((line) => line.trim());
  return lines.map((line, index) => {
    const value = JSON.parse(line) as Record<string, unknown>;
    const email = value.email as { subject?: unknown; body?: unknown } | undefined;
    const id = text(value.id);
    const expected = text(value.expectedDestinationId);
    if (!id || expected === null || typeof email?.subject !== "string" || typeof email.body !== "string") {
      throw new Error(`${basename(path)} línea ${index + 1}: faltan id, email o expectedDestinationId`);
    }
    if (!ids.has(expected)) throw new Error(`${basename(path)} línea ${index + 1}: la bandeja esperada "${expected}" no está en la taxonomía`);
    return { id, groupId: text(value.groupId) ?? id, language: text(value.language) ?? "?", email: { subject: email.subject, body: email.body }, expectedDestinationId: expected };
  });
}

export async function runEvaluation(options: RunOptions): Promise<RunSummary> {
  const { config, datasetDir, batch, outDir } = options;
  const registry = options.registry ?? defaultRegistry();
  const log = options.log ?? (() => undefined);
  if (!/^[\w.-]+$/.test(batch)) throw new Error(`Nombre de lote no válido: "${batch}"`);
  const runName = options.run ?? batch;
  if (!/^[\w.-]+$/.test(runName)) throw new Error(`Nombre de ejecución no válido: "${runName}"`);
  if (options.limit !== undefined && (!Number.isInteger(options.limit) || options.limit < 1)) throw new RangeError("--limit debe ser un entero positivo");

  const openings = await readOpenings(datasetDir, batch);
  const datasetTaxonomy = await loadTaxonomy(join(datasetDir, "taxonomy.json"));
  const taxonomy: Taxonomy = options.taxonomyPath ? await loadTaxonomy(options.taxonomyPath) : datasetTaxonomy;
  const expectedIds = datasetTaxonomy.destinations.map(({ id }) => id).sort();
  const gotIds = taxonomy.destinations.map(({ id }) => id).sort();
  if (expectedIds.length !== gotIds.length || expectedIds.some((id, index) => id !== gotIds[index])) {
    throw new Error("La taxonomía alternativa debe tener exactamente los mismos ids que la del dataset");
  }
  const taxonomyFile = options.taxonomyPath ?? join(datasetDir, "taxonomy.json");

  const selected = config.candidates.filter(({ id }) => !options.only || id === options.only);
  if (!selected.length) throw new Error(`Ningún candidato coincide con --only "${options.only}"`);

  const collected: ProviderMetrics[] = [];
  const providers = selected.map((candidate) => ({
    candidate,
    // Falla pronto, antes de llamar a ningún modelo, si la configuración de un candidato no es válida.
    provider: registry.create(candidate.kind, candidate.config, { onMetrics: (metrics) => collected.push(metrics), fetch: options.fetch }),
  }));

  const all = await readExamples(join(datasetDir, `${batch}.jsonl`), new Set(expectedIds));
  const sample = sampleExamples(all, options.limit);
  const runDir = join(outDir, runName);
  await mkdir(runDir, { recursive: true });

  const metaPath = join(runDir, "run.json");
  const previous = await readFile(metaPath, "utf8").then((raw) => JSON.parse(raw) as RunMeta, () => undefined);
  const fingerprint = basename(datasetDir);
  const taxonomySha = sha256(await readFile(taxonomyFile));
  if (previous && (previous.fingerprint !== fingerprint || previous.batch !== batch || previous.taxonomy.sha256 !== taxonomySha || previous.limit !== (options.limit ?? null))) {
    throw new Error(`La ejecución "${runName}" ya existe con otro dataset, lote, taxonomía o --limit. Usa otro nombre con --run.`);
  }
  const descriptors = new Map((previous?.candidates ?? []).map((entry) => [entry.id, entry]));
  for (const { id, kind, config: candidateConfig, price } of selected) {
    descriptors.set(id, { id, kind, model: text(candidateConfig.model), quantization: text(candidateConfig.quantization), price });
  }
  const meta: RunMeta = {
    schema: 1,
    fingerprint,
    batch,
    purpose: openings.map((entry) => entry.purpose).filter(Boolean).join("; "),
    taxonomy: { sha256: taxonomySha, ids: datasetTaxonomy.destinations.map(({ id }) => id), custom: Boolean(options.taxonomyPath) },
    limit: options.limit ?? null,
    sampleSize: sample.length,
    createdAt: previous?.createdAt ?? new Date().toISOString(),
    hardware: { cpu: cpus()[0]?.model ?? "?", cores: cpus().length, memoryGiB: Math.round(totalmem() / 2 ** 30), platform: platform() },
    candidates: [...descriptors.values()],
  };
  await writeFile(metaPath, `${JSON.stringify(meta, null, 2)}\n`);

  const resultsPath = join(runDir, "results.jsonl");
  const summaries: CandidateSummary[] = [];
  for (const { candidate, provider } of providers) {
    const classifier = createClassifier(provider, 0);
    const done = new Set((await readResults(resultsPath)).filter((row) => row.candidate === candidate.id && !row.error).map((row) => row.id));
    const summary: CandidateSummary = { id: candidate.id, done: done.size, errors: 0, aborted: false };
    let consecutive = 0;
    let processed = 0;
    log(`[${candidate.id}] ${done.size}/${sample.length} ya hechos`);

    for (const example of sample) {
      if (done.has(example.id)) continue;
      collected.length = 0;
      const started = performance.now();
      const base = { candidate: candidate.id, id: example.id, groupId: example.groupId, language: example.language, expected: example.expectedDestinationId };
      let row: ResultRow;
      try {
        const decision = await classifier.classify(example.email, taxonomy);
        const calls = [...collected];
        const sum = (pick: (metrics: ProviderMetrics) => number | undefined): number | null => {
          const values = calls.flatMap((metrics) => (pick(metrics) === undefined ? [] : [pick(metrics)!]));
          return values.length ? values.reduce((a, b) => a + b, 0) : null;
        };
        row = {
          ...base,
          predicted: decision.abstained ? null : decision.destinationId,
          abstained: decision.abstained,
          confidence: decision.confidence,
          latencyMs: sum((metrics) => metrics.latencyMs) ?? Math.round(performance.now() - started),
          inputTokens: sum((metrics) => metrics.inputTokens),
          outputTokens: sum((metrics) => metrics.outputTokens),
        };
        consecutive = 0;
        summary.done++;
      } catch (cause) {
        row = {
          ...base, predicted: null, abstained: false, confidence: null, latencyMs: null, inputTokens: null, outputTokens: null,
          error: cause instanceof Error ? cause.message : String(cause),
        };
        consecutive++;
        summary.errors++;
      }
      await appendResult(resultsPath, row);
      processed++;
      if (processed % 10 === 0) log(`[${candidate.id}] ${summary.done}/${sample.length} (${summary.errors} errores)`);
      if (consecutive >= MAX_CONSECUTIVE_ERRORS) {
        summary.aborted = true;
        summary.message = `${MAX_CONSECUTIVE_ERRORS} errores seguidos: ¿está el servidor en marcha y el modelo descargado? Último error: ${row.error}`;
        log(`[${candidate.id}] abortado. ${summary.message}`);
        break;
      }
    }
    if (!summary.aborted) log(`[${candidate.id}] terminado: ${summary.done}/${sample.length}, ${summary.errors} errores`);
    summaries.push(summary);
  }
  return { runDir, candidates: summaries };
}
