/** Una fila de `results.jsonl`: una evaluación de un correo por un candidato. Nunca lleva texto del correo. */
export interface ResultRow {
  candidate: string;
  id: string;
  groupId: string;
  language: string;
  expected: string;
  /** Bandeja que eligió el clasificador a umbral 0; null si abstuvo o falló. */
  predicted: string | null;
  abstained: boolean;
  confidence: number | null;
  latencyMs: number | null;
  inputTokens: number | null;
  outputTokens: number | null;
  /** Mensaje del fallo operativo; si existe, la fila no cuenta como abstención ni acierto. */
  error?: string;
}

export const ABSTENTION = "abstención";

export interface Pricing {
  inputPerMillion: number;
  outputPerMillion: number;
}

const isAnswered = (row: ResultRow, threshold: number): boolean =>
  !row.error && row.predicted !== null && row.confidence !== null && row.confidence >= threshold;

const ratio = (numerator: number, denominator: number): number | null => (denominator ? numerator / denominator : null);
const mean = (values: number[]): number | null => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : null);

/** Percentil por rango más cercano; null si no hay valores. */
export function percentile(values: number[], p: number): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.max(0, Math.ceil(p * sorted.length) - 1)];
}

export interface ThresholdMetrics {
  threshold: number;
  total: number;
  answered: number;
  correct: number;
  coverage: number | null;
  accuracy: number | null;
  accuracyAnswered: number | null;
  macroF1: number | null;
  classesWithoutExamples: string[];
}

/**
 * Métricas con un umbral aplicado a posteriori sobre las decisiones a umbral 0.
 * La abstención y el error cuentan como fallo en `accuracy`; la cobertura es respondidos / total de filas.
 * Una abstención o un error es un falso negativo de su clase esperada y nunca un falso positivo.
 * El macro-F1 promedia solo las bandejas con ejemplos esperados.
 */
export function thresholdMetrics(rows: ResultRow[], destinationIds: readonly string[], threshold: number): ThresholdMetrics {
  let answered = 0;
  let correct = 0;
  const tp = new Map<string, number>();
  const fp = new Map<string, number>();
  const support = new Map<string, number>();
  for (const row of rows) {
    support.set(row.expected, (support.get(row.expected) ?? 0) + 1);
    if (!isAnswered(row, threshold)) continue;
    answered++;
    if (row.predicted === row.expected) {
      correct++;
      tp.set(row.expected, (tp.get(row.expected) ?? 0) + 1);
    } else {
      fp.set(row.predicted!, (fp.get(row.predicted!) ?? 0) + 1);
    }
  }

  const f1s: number[] = [];
  const classesWithoutExamples: string[] = [];
  for (const id of destinationIds) {
    const n = support.get(id) ?? 0;
    if (!n) {
      classesWithoutExamples.push(id);
      continue;
    }
    const hits = tp.get(id) ?? 0;
    const precision = ratio(hits, hits + (fp.get(id) ?? 0)) ?? 0;
    const recall = hits / n;
    f1s.push(precision + recall ? (2 * precision * recall) / (precision + recall) : 0);
  }

  return {
    threshold,
    total: rows.length,
    answered,
    correct,
    coverage: ratio(answered, rows.length),
    accuracy: ratio(correct, rows.length),
    accuracyAnswered: ratio(correct, answered),
    macroF1: mean(f1s),
    classesWithoutExamples,
  };
}

/** Matriz esperada × predicha con una columna de abstención. Los errores operativos quedan fuera. */
export function confusionMatrix(rows: ResultRow[], destinationIds: readonly string[], threshold: number): Record<string, Record<string, number>> {
  const columns = [...destinationIds, ABSTENTION];
  const matrix = Object.fromEntries(destinationIds.map((id) => [id, Object.fromEntries(columns.map((column) => [column, 0]))]));
  for (const row of rows) {
    if (row.error || !(row.expected in matrix)) continue;
    const column = isAnswered(row, threshold) && row.predicted! in matrix[row.expected] ? row.predicted! : ABSTENTION;
    matrix[row.expected][column]++;
  }
  return matrix;
}

export interface Calibration {
  n: number;
  /** Error de calibración esperado con 10 tramos de confianza. */
  ece: number | null;
  brier: number | null;
}

/** Calibración de la confianza sobre todas las decisiones con bandeja elegida, sin aplicar umbral. */
export function calibration(rows: ResultRow[]): Calibration {
  const decided = rows.filter((row) => !row.error && row.predicted !== null && row.confidence !== null);
  if (!decided.length) return { n: 0, ece: null, brier: null };
  const bins = Array.from({ length: 10 }, () => ({ n: 0, confidence: 0, hits: 0 }));
  let brier = 0;
  for (const row of decided) {
    const confidence = row.confidence!;
    const hit = row.predicted === row.expected ? 1 : 0;
    const bin = bins[Math.min(9, Math.floor(confidence * 10))];
    bin.n++;
    bin.confidence += confidence;
    bin.hits += hit;
    brier += (confidence - hit) ** 2;
  }
  const ece = bins.reduce((sum, bin) => sum + (bin.n ? Math.abs(bin.hits / bin.n - bin.confidence / bin.n) * bin.n : 0), 0) / decided.length;
  return { n: decided.length, ece, brier: brier / decided.length };
}

export function byLanguage(rows: ResultRow[], threshold: number): Record<string, { n: number; accuracy: number | null; coverage: number | null }> {
  const groups = new Map<string, ResultRow[]>();
  for (const row of rows) groups.set(row.language, [...(groups.get(row.language) ?? []), row]);
  return Object.fromEntries([...groups].sort(([a], [b]) => (a < b ? -1 : 1)).map(([language, items]) => {
    const answered = items.filter((row) => isAnswered(row, threshold));
    return [language, {
      n: items.length,
      accuracy: ratio(answered.filter((row) => row.predicted === row.expected).length, items.length),
      coverage: ratio(answered.length, items.length),
    }];
  }));
}

export interface Resources {
  latencyP50Ms: number | null;
  latencyP95Ms: number | null;
  meanInputTokens: number | null;
  meanOutputTokens: number | null;
  costPerEmail: number | null;
  costPer1000: number | null;
}

export function resources(rows: ResultRow[], pricing: Pricing): Resources {
  const ok = rows.filter((row) => !row.error);
  const latencies = ok.flatMap((row) => (row.latencyMs === null ? [] : [row.latencyMs]));
  const inputs = ok.flatMap((row) => (row.inputTokens === null ? [] : [row.inputTokens]));
  const outputs = ok.flatMap((row) => (row.outputTokens === null ? [] : [row.outputTokens]));
  const meanInput = mean(inputs);
  const meanOutput = mean(outputs);
  const cost = meanInput === null && meanOutput === null
    ? null
    : ((meanInput ?? 0) * pricing.inputPerMillion + (meanOutput ?? 0) * pricing.outputPerMillion) / 1_000_000;
  return {
    latencyP50Ms: percentile(latencies, 0.5),
    latencyP95Ms: percentile(latencies, 0.95),
    meanInputTokens: meanInput,
    meanOutputTokens: meanOutput,
    costPerEmail: cost,
    costPer1000: cost === null ? null : cost * 1000,
  };
}

export const sweepThresholds: readonly number[] = Array.from({ length: 20 }, (_, index) => Number((index * 0.05).toFixed(2)));

export function sweep(rows: ResultRow[], destinationIds: readonly string[]): ThresholdMetrics[] {
  return sweepThresholds.map((threshold) => thresholdMetrics(rows, destinationIds, threshold));
}

/** Umbral más bajo con accuracy sobre los respondidos ≥ objetivo y cobertura ≥ mínima; null si ninguno cumple. */
export function recommendThreshold(table: ThresholdMetrics[], targetAccuracy: number, minCoverage: number): number | null {
  const found = table.find((row) =>
    row.answered > 0 && row.accuracyAnswered !== null && row.accuracyAnswered >= targetAccuracy && (row.coverage ?? 0) >= minCoverage);
  return found ? found.threshold : null;
}
