import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import {
  ABSTENTION, byLanguage, calibration, confusionMatrix, recommendThreshold, resources, sweep, thresholdMetrics,
  type Calibration, type Resources, type ResultRow, type ThresholdMetrics,
} from "./metrics.ts";
import { readResults } from "./results.ts";
import type { RunMeta } from "./run.ts";

export interface ReportOptions {
  /** Umbral del resumen principal. */
  threshold: number;
  /** Si el umbral se fijó a mano (`--threshold`), el informe no recomienda otro. */
  fixedThreshold: boolean;
  targetAccuracy: number;
  minCoverage: number;
}

export interface CandidateReport {
  id: string;
  kind: string;
  model: string | null;
  quantization: string | null;
  price: { inputPerMillion: number; outputPerMillion: number };
  rows: number;
  errors: number;
  errorRate: number | null;
  abstentionRate: number | null;
  metrics: ThresholdMetrics;
  byLanguage: ReturnType<typeof byLanguage>;
  confusion: ReturnType<typeof confusionMatrix>;
  calibration: Calibration;
  resources: Resources;
  sweep: ThresholdMetrics[];
  /** undefined si el umbral es fijo; null si ningún umbral cumple el objetivo. */
  recommendedThreshold?: number | null;
}

export interface Report {
  generatedAt: string;
  run: RunMeta;
  options: ReportOptions;
  candidates: CandidateReport[];
}

export async function buildReport(runDir: string, options: ReportOptions): Promise<Report> {
  const run = JSON.parse(await readFile(join(runDir, "run.json"), "utf8")) as RunMeta;
  const results = await readResults(join(runDir, "results.jsonl"));
  const ids = run.taxonomy.ids;
  const candidates: CandidateReport[] = [];

  for (const descriptor of run.candidates) {
    const rows: ResultRow[] = results.filter((row) => row.candidate === descriptor.id);
    if (!rows.length) continue;
    const metrics = thresholdMetrics(rows, ids, options.threshold);
    const errors = rows.filter((row) => row.error).length;
    const table = sweep(rows, ids);
    candidates.push({
      id: descriptor.id,
      kind: descriptor.kind,
      model: descriptor.model,
      quantization: descriptor.quantization,
      price: descriptor.price,
      rows: rows.length,
      errors,
      errorRate: errors / rows.length,
      abstentionRate: (rows.length - errors - metrics.answered) / rows.length,
      metrics,
      byLanguage: byLanguage(rows, options.threshold),
      confusion: confusionMatrix(rows, ids, options.threshold),
      calibration: calibration(rows),
      resources: resources(rows, descriptor.price),
      sweep: table,
      ...(options.fixedThreshold ? {} : { recommendedThreshold: recommendThreshold(table, options.targetAccuracy, options.minCoverage) }),
    });
  }
  return { generatedAt: new Date().toISOString(), run, options, candidates };
}

const pct = (value: number | null | undefined, digits = 1): string => (value === null || value === undefined ? "—" : `${(value * 100).toFixed(digits)} %`);
const num = (value: number | null | undefined, digits = 0): string => (value === null || value === undefined ? "—" : value.toFixed(digits));
const usd = (value: number | null | undefined): string => (value === null || value === undefined ? "—" : `${value.toFixed(value && value < 0.01 ? 6 : 4)} $`);

export function renderMarkdown(report: Report): string {
  const { run, options } = report;
  const lines: string[] = [
    `# Informe de evaluación · lote \`${run.batch}\``,
    "",
    `- Dataset: \`${run.fingerprint}\``,
    `- Lote: \`${run.batch}\`${run.purpose ? ` (propósito: ${run.purpose})` : ""}; ${run.sampleSize} correos${run.limit ? ` (submuestra con \`--limit ${run.limit}\`)` : ""}`,
    `- Taxonomía: ${run.taxonomy.custom ? "alternativa (mismos ids, etiquetas distintas)" : "la del dataset"}, SHA-256 \`${run.taxonomy.sha256.slice(0, 12)}\``,
    `- Hardware de la ejecución: ${run.hardware.cpu}, ${run.hardware.cores} hilos, ${run.hardware.memoryGiB} GiB de RAM (${run.hardware.platform}). Latencia y recursos son de esta máquina, no un dimensionado.`,
    `- Umbral del resumen: **${options.threshold.toFixed(2)}**${options.fixedThreshold ? " (fijado con `--threshold`; no se recomienda otro)" : ` (objetivo de accuracy sobre respondidos ${pct(options.targetAccuracy, 0)}, cobertura mínima ${pct(options.minCoverage, 0)})`}`,
    `- Generado: ${report.generatedAt}`,
    "",
    "La accuracy cuenta la abstención y el error operativo como fallo; la cobertura es respondidos / total de filas.",
    "",
  ];

  if (report.candidates.length) {
    lines.push("## Resumen", "", "| Candidato | Modelo | Accuracy | Cobertura | Acc. respondidos | Macro-F1 | Abstención | Errores | p50 | p95 | Coste / 1.000 | ECE | Brier | Umbral recomendado |", "|---|---|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|");
    for (const c of report.candidates) {
      const recommended = c.recommendedThreshold === undefined ? "fijado" : c.recommendedThreshold === null ? "ninguno" : c.recommendedThreshold.toFixed(2);
      lines.push(`| ${c.id} | ${c.model ?? c.kind}${c.quantization ? ` ${c.quantization}` : ""} | ${pct(c.metrics.accuracy)} | ${pct(c.metrics.coverage)} | ${pct(c.metrics.accuracyAnswered)} | ${num(c.metrics.macroF1, 3)} | ${pct(c.abstentionRate)} | ${pct(c.errorRate)} | ${num(c.resources.latencyP50Ms)} ms | ${num(c.resources.latencyP95Ms)} ms | ${usd(c.resources.costPer1000)} | ${num(c.calibration.ece, 3)} | ${num(c.calibration.brier, 3)} | ${recommended} |`);
    }
    lines.push("");
  } else {
    lines.push("No hay resultados todavía.", "");
  }

  for (const c of report.candidates) {
    lines.push(`## ${c.id}`, "", `Tokens de entrada medios: ${num(c.resources.meanInputTokens, 1)}; de salida: ${num(c.resources.meanOutputTokens, 1)}. Filas: ${c.rows}. Calibración sobre ${c.calibration.n} decisiones con bandeja elegida.`, "");
    if (c.metrics.classesWithoutExamples.length) lines.push(`Sin ejemplos en la muestra (excluidas del macro-F1): ${c.metrics.classesWithoutExamples.join(", ")}.`, "");
    lines.push("### Por idioma", "", "| Idioma | Correos | Accuracy | Cobertura |", "|---|--:|--:|--:|");
    for (const [language, item] of Object.entries(c.byLanguage)) lines.push(`| ${language} | ${item.n} | ${pct(item.accuracy)} | ${pct(item.coverage)} |`);
    const columns = Object.keys(Object.values(c.confusion)[0] ?? { [ABSTENTION]: 0 });
    lines.push("", "### Matriz de confusión (filas: esperada; columnas: predicha)", "", `| esperada \\ predicha | ${columns.join(" | ")} |`, `|---|${columns.map(() => "--:").join("|")}|`);
    for (const [expected, row] of Object.entries(c.confusion)) lines.push(`| ${expected} | ${columns.map((column) => row[column]).join(" | ")} |`);
    lines.push("", "### Barrido de umbrales", "", "| Umbral | Cobertura | Acc. respondidos | Macro-F1 |", "|--:|--:|--:|--:|");
    for (const row of c.sweep) lines.push(`| ${row.threshold.toFixed(2)} | ${pct(row.coverage)} | ${pct(row.accuracyAnswered)} | ${num(row.macroF1, 3)} |`);
    lines.push("");
  }
  return `${lines.join("\n")}\n`;
}

export async function writeReport(runDir: string, options: ReportOptions): Promise<Report> {
  const report = await buildReport(runDir, options);
  await writeFile(join(runDir, "informe.json"), `${JSON.stringify(report, null, 2)}\n`);
  await writeFile(join(runDir, "informe.md"), renderMarkdown(report));
  return report;
}
