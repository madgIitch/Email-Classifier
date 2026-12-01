import assert from "node:assert/strict";
import { appendFile, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import type { ClassificationProvider } from "../src/classifier/index.ts";
import { defaultRegistry, parseEvalConfig, ProviderRegistry, type ProviderHooks } from "../src/eval/config.ts";
import {
  ABSTENTION, calibration, confusionMatrix, percentile, recommendThreshold, resources, sweep, thresholdMetrics, type ResultRow,
} from "../src/eval/metrics.ts";
import { buildReport, renderMarkdown, writeReport } from "../src/eval/report.ts";
import { readResults } from "../src/eval/results.ts";
import { MAX_CONSECUTIVE_ERRORS, runEvaluation, sampleExamples } from "../src/eval/run.ts";

const near = (actual: number | null, expected: number) => assert.ok(actual !== null && Math.abs(actual - expected) < 1e-9, `${actual} ≠ ${expected}`);

const row = (extra: Partial<ResultRow>): ResultRow => ({
  candidate: "c", id: "x", groupId: "g", language: "es", expected: "a", predicted: "a", abstained: false, confidence: 0.9,
  latencyMs: 10, inputTokens: 100, outputTokens: 0, ...extra,
});

// Cinco filas calculadas a mano.
const rows: ResultRow[] = [
  row({ id: "1", expected: "a", predicted: "a", confidence: 0.9, language: "es", latencyMs: 10, inputTokens: 100 }),
  row({ id: "2", expected: "a", predicted: "b", confidence: 0.6, language: "es", latencyMs: 20, inputTokens: 300 }),
  row({ id: "3", expected: "b", predicted: "b", confidence: 0.8, language: "de", latencyMs: 30, inputTokens: 200 }),
  row({ id: "4", expected: "b", predicted: null, abstained: true, confidence: 0.5, language: "de", latencyMs: 40, inputTokens: 200 }),
  row({ id: "5", expected: "a", predicted: null, confidence: null, latencyMs: null, inputTokens: null, outputTokens: null, error: "boom" }),
];
const ids = ["a", "b", "c"];

test("thresholdMetrics at threshold 0 counts abstention and error as failures", () => {
  const m = thresholdMetrics(rows, ids, 0);
  assert.equal(m.total, 5);
  assert.equal(m.answered, 3);
  assert.equal(m.correct, 2);
  near(m.accuracy, 0.4);
  near(m.coverage, 0.6);
  near(m.accuracyAnswered, 2 / 3);
  // a: precisión 1, recall 1/3 → 0,5; b: precisión 1/2, recall 1/2 → 0,5; c sin ejemplos se excluye.
  near(m.macroF1, 0.5);
  assert.deepEqual(m.classesWithoutExamples, ["c"]);
});

test("thresholdMetrics applies the threshold afterwards", () => {
  const m = thresholdMetrics(rows, ids, 0.7);
  assert.equal(m.answered, 2);
  near(m.coverage, 0.4);
  near(m.accuracyAnswered, 1);
  // a: precisión 1, recall 1/3 → 0,5; b: precisión 1, recall 1/2 → 2/3.
  near(m.macroF1, (0.5 + 2 / 3) / 2);
});

test("metrics on empty or all-wrong samples never produce NaN", () => {
  const empty = thresholdMetrics([], ids, 0.5);
  assert.deepEqual([empty.accuracy, empty.coverage, empty.accuracyAnswered, empty.macroF1], [null, null, null, null]);
  const wrong = thresholdMetrics([row({ predicted: "b", expected: "a" })], ids, 0);
  assert.equal(wrong.accuracy, 0);
  assert.equal(wrong.macroF1, 0);
  assert.equal(calibration([]).ece, null);
  assert.deepEqual(resources([], { inputPerMillion: 1, outputPerMillion: 1 }).costPer1000, null);
  assert.equal(JSON.stringify([empty, wrong, calibration([]), resources([], { inputPerMillion: 0, outputPerMillion: 0 })]).includes("NaN"), false);
});

test("confusionMatrix puts abstentions in their own column and leaves errors out", () => {
  const matrix = confusionMatrix(rows, ["a", "b"], 0);
  assert.deepEqual(matrix.a, { a: 1, b: 1, [ABSTENTION]: 0 });
  assert.deepEqual(matrix.b, { a: 0, b: 1, [ABSTENTION]: 1 });
  assert.deepEqual(confusionMatrix(rows, ["a", "b"], 0.7).a, { a: 1, b: 0, [ABSTENTION]: 1 });
});

test("calibration: ECE with 10 bins and Brier", () => {
  const c = calibration(rows);
  assert.equal(c.n, 3);
  near(c.ece, (0.1 + 0.6 + 0.2) / 3);
  near(c.brier, (0.01 + 0.36 + 0.04) / 3);
});

test("percentile uses the nearest rank; resources compute cost", () => {
  assert.equal(percentile([50, 10, 30, 20, 40], 0.5), 30);
  assert.equal(percentile([50, 10, 30, 20, 40], 0.95), 50);
  assert.equal(percentile([], 0.5), null);
  const r = resources(rows, { inputPerMillion: 0.042, outputPerMillion: 0 });
  assert.equal(r.latencyP50Ms, 20);
  assert.equal(r.latencyP95Ms, 40);
  near(r.meanInputTokens, 200);
  near(r.costPerEmail, (200 * 0.042) / 1_000_000);
  near(r.costPer1000, (200 * 0.042) / 1000);
  assert.equal(resources(rows, { inputPerMillion: 0, outputPerMillion: 0 }).costPer1000, 0);
});

test("sweep covers 0.00–0.95 and the recommended threshold is the lowest that meets the goals", () => {
  const table = sweep(rows, ids);
  assert.equal(table.length, 20);
  assert.deepEqual([table[0].threshold, table[1].threshold, table[19].threshold], [0, 0.05, 0.95]);
  assert.equal(recommendThreshold(table, 0.9, 0.1), 0.65);
  assert.equal(recommendThreshold(table, 0.9, 0.5), null);
  assert.equal(recommendThreshold(table, 1.0, 0.4), 0.65);
});

test("sampleExamples is deterministic and takes every k-th example", () => {
  const items = Array.from({ length: 10 }, (_, index) => index);
  assert.deepEqual(sampleExamples(items, 3), [0, 4, 8]);
  assert.deepEqual(sampleExamples(items, 3), [0, 4, 8]);
  assert.equal(sampleExamples(items, 50), items);
  assert.equal(sampleExamples(items), items);
});

// ---------------------------------------------------------------------------------------------- runner

const taxonomyJson = { destinations: [{ id: "a", label: "Alfa" }, { id: "b", label: "Beta" }] };

interface Example { id: string; subject: string; expected: string; language?: string }

async function workspace(examples: Example[], openings: unknown[] = [{ batch: "ajuste-1", purpose: "Primer ajuste", retiredFromEvaluation: false }]) {
  const root = await mkdtemp(join(tmpdir(), "eval-"));
  const datasetDir = join(root, "prepared", "huella");
  await (await import("node:fs/promises")).mkdir(datasetDir, { recursive: true });
  await writeFile(join(datasetDir, "taxonomy.json"), JSON.stringify(taxonomyJson));
  await writeFile(join(datasetDir, "openings.json"), JSON.stringify(openings));
  await writeFile(join(datasetDir, "ajuste-1.jsonl"), examples.map((example) => JSON.stringify({
    id: example.id, groupId: `g-${example.id}`, language: example.language ?? "es",
    email: { subject: example.subject, body: `SECRETO-${example.id}` }, expectedDestinationId: example.expected,
  })).join("\n"));
  return { root, datasetDir, outDir: join(root, "eval"), cleanup: () => rm(root, { recursive: true, force: true }) };
}

/** Proveedor falso: el asunto dicta la respuesta (`a:0.3`, `abstain`, `fail`, `invalid`). */
function fakeRegistry(calls: string[] = []): ProviderRegistry {
  return new ProviderRegistry().register("fake", (config, hooks: ProviderHooks): ClassificationProvider => ({
    async decide({ email }) {
      calls.push(`${String(config.tag ?? "")}:${email.subject}`);
      hooks.onMetrics({ latencyMs: 5, inputTokens: 10, outputTokens: 1 });
      const [kind, confidence] = email.subject.split(":");
      if (kind === "fail") throw new Error("boom");
      if (kind === "abstain") return { abstained: true, destinationId: null, confidence: 0.5, rationale: "x" };
      if (kind === "invalid") return {};
      return { abstained: false, destinationId: kind, confidence: Number(confidence), rationale: "x" };
    },
  }));
}

const evalConfig = (registry: ProviderRegistry, candidates: { id: string; tag?: string }[] = [{ id: "fake1" }]) =>
  parseEvalConfig({ candidates: candidates.map(({ id, tag }) => ({ id, kind: "fake", config: { tag }, price: { inputPerMillion: 1 } })) }, registry);

test("runs at threshold 0, writes id-only results and a meta file", async () => {
  const ws = await workspace([
    { id: "e1", subject: "a:0.3", expected: "a" },
    { id: "e2", subject: "b:0.9", expected: "a", language: "de" },
    { id: "e3", subject: "abstain", expected: "b" },
    { id: "e4", subject: "invalid", expected: "b" },
  ]);
  try {
    const registry = fakeRegistry();
    const summary = await runEvaluation({ config: evalConfig(registry), registry, datasetDir: ws.datasetDir, batch: "ajuste-1", outDir: ws.outDir });
    assert.deepEqual(summary.candidates, [{ id: "fake1", done: 4, errors: 0, aborted: false }]);
    const results = await readResults(join(summary.runDir, "results.jsonl"));
    const byId = Object.fromEntries(results.map((result) => [result.id, result]));
    // Umbral 0: una confianza de 0,3 se conserva en lugar de convertirse en abstención.
    assert.equal(byId.e1.predicted, "a");
    assert.equal(byId.e1.confidence, 0.3);
    assert.equal(byId.e2.language, "de");
    assert.equal(byId.e3.abstained, true);
    assert.equal(byId.e3.predicted, null);
    // Respuesta inválida dos veces: S3 abstiene y suma los tokens de los dos intentos.
    assert.equal(byId.e4.abstained, true);
    assert.equal(byId.e4.inputTokens, 20);
    assert.equal(byId.e1.latencyMs, 5);
    const raw = await readFile(join(summary.runDir, "results.jsonl"), "utf8");
    assert.equal(raw.includes("SECRETO"), false);
    const meta = JSON.parse(await readFile(join(summary.runDir, "run.json"), "utf8"));
    assert.equal(meta.fingerprint, "huella");
    assert.equal(meta.purpose, "Primer ajuste");
    assert.equal(meta.sampleSize, 4);
    assert.deepEqual(meta.taxonomy.ids, ["a", "b"]);
  } finally {
    await ws.cleanup();
  }
});

test("resumes without repeating examples and ignores a truncated line", async () => {
  const ws = await workspace([{ id: "e1", subject: "a:0.9", expected: "a" }, { id: "e2", subject: "b:0.9", expected: "b" }, { id: "e3", subject: "a:0.8", expected: "a" }]);
  try {
    const calls: string[] = [];
    const registry = fakeRegistry(calls);
    const options = { config: evalConfig(registry), registry, datasetDir: ws.datasetDir, batch: "ajuste-1", outDir: ws.outDir };
    const first = await runEvaluation({ ...options, limit: 3 });
    assert.equal(calls.length, 3);
    calls.length = 0;
    await runEvaluation({ ...options, limit: 3 });
    assert.equal(calls.length, 0);

    // Una interrupción deja la última línea cortada: se ignora y ese ejemplo se reintenta.
    const path = join(first.runDir, "results.jsonl");
    const text = await readFile(path, "utf8");
    await writeFile(path, text.slice(0, text.length - 25));
    assert.equal((await readResults(path)).length, 2);
    await runEvaluation({ ...options, limit: 3 });
    assert.deepEqual(calls, [":a:0.8"]);
    assert.equal((await readResults(path)).length, 3);
    for (const line of (await readFile(path, "utf8")).trim().split("\n").slice(-1)) JSON.parse(line);

    await appendFile(path, '{"candidate":"fake1","id":"zz"');
    await runEvaluation({ ...options, limit: 3 });
    assert.equal((await readResults(path)).length, 3);
  } finally {
    await ws.cleanup();
  }
});

test("a different limit, batch or taxonomy cannot resume the same run", async () => {
  const ws = await workspace([{ id: "e1", subject: "a:0.9", expected: "a" }, { id: "e2", subject: "b:0.9", expected: "b" }]);
  try {
    const registry = fakeRegistry();
    const options = { config: evalConfig(registry), registry, datasetDir: ws.datasetDir, batch: "ajuste-1", outDir: ws.outDir };
    await runEvaluation({ ...options, limit: 1 });
    await assert.rejects(runEvaluation({ ...options }), /otro dataset, lote, taxonomía o --limit/);
    await assert.doesNotReject(runEvaluation({ ...options, run: "otra" }));
  } finally {
    await ws.cleanup();
  }
});

test("operational failures are error rows, not abstentions; five in a row abort that candidate only", async () => {
  const examples = Array.from({ length: 8 }, (_, index): Example => ({ id: `e${index}`, subject: index === 0 ? "a:0.9" : "fail", expected: "a" }));
  const ws = await workspace(examples);
  try {
    const registry = fakeRegistry();
    const lines: string[] = [];
    // Los candidatos con etiqueta "ok" responden siempre bien; el resto sigue las señales del asunto.
    const sane = new ProviderRegistry().register("fake", (candidate, hooks) => candidate.tag === "ok"
      ? { async decide() { hooks.onMetrics({ latencyMs: 1 }); return { abstained: false, destinationId: "a", confidence: 0.9, rationale: "x" }; } }
      : registry.create("fake", candidate, hooks));
    const summary = await runEvaluation({
      config: evalConfig(sane, [{ id: "roto" }, { id: "sano", tag: "ok" }]), registry: sane, datasetDir: ws.datasetDir, batch: "ajuste-1", outDir: ws.outDir, log: (line) => lines.push(line),
    });
    const [broken, healthy] = summary.candidates;
    assert.equal(broken.aborted, true);
    assert.match(broken.message ?? "", new RegExp(`${MAX_CONSECUTIVE_ERRORS} errores seguidos`));
    assert.equal(broken.errors, MAX_CONSECUTIVE_ERRORS);
    assert.equal(healthy.aborted, false);
    assert.equal(healthy.done, 8);

    const results = await readResults(join(summary.runDir, "results.jsonl"));
    const errors = results.filter((result) => result.candidate === "roto" && result.error);
    assert.equal(errors.length, MAX_CONSECUTIVE_ERRORS);
    assert.ok(errors.every((result) => !result.abstained && result.predicted === null && result.confidence === null));

    const report = await buildReport(summary.runDir, { threshold: 0.7, fixedThreshold: false, targetAccuracy: 0.9, minCoverage: 0.1 });
    const candidate = report.candidates.find(({ id }) => id === "roto")!;
    assert.equal(candidate.errors, MAX_CONSECUTIVE_ERRORS);
    near(candidate.abstentionRate, 0);
    assert.ok(lines.some((line) => line.includes("abortado")));

    // Los errores se reintentan al repetir el comando.
    await runEvaluation({ config: evalConfig(sane, [{ id: "roto", tag: "ok" }]), registry: sane, datasetDir: ws.datasetDir, batch: "ajuste-1", outDir: ws.outDir, only: "roto" });
    const retried = await readResults(join(summary.runDir, "results.jsonl"));
    assert.equal(retried.filter((result) => result.candidate === "roto" && result.error).length, 0);
  } finally {
    await ws.cleanup();
  }
});

test("rejects unopened or retired batches, foreign taxonomies and bad options before calling any model", async () => {
  const calls: string[] = [];
  const registry = fakeRegistry(calls);
  const base = { config: evalConfig(registry), registry, batch: "ajuste-1" };

  const unopened = await workspace([{ id: "e1", subject: "a:0.9", expected: "a" }], []);
  const retired = await workspace([{ id: "e1", subject: "a:0.9", expected: "a" }], [{ batch: "ajuste-1", retiredFromEvaluation: true }]);
  const normal = await workspace([{ id: "e1", subject: "a:0.9", expected: "a" }]);
  try {
    await assert.rejects(runEvaluation({ ...base, datasetDir: unopened.datasetDir, outDir: unopened.outDir }), /no figura en openings\.json.*dataset:open/);
    await assert.rejects(runEvaluation({ ...base, datasetDir: retired.datasetDir, outDir: retired.outDir }), /retirado de evaluación/);
    await assert.rejects(runEvaluation({ ...base, datasetDir: normal.datasetDir, outDir: normal.outDir, batch: "../x" }), /Nombre de lote no válido/);
    await assert.rejects(runEvaluation({ ...base, datasetDir: normal.datasetDir, outDir: normal.outDir, limit: 0 }), /--limit/);
    await assert.rejects(runEvaluation({ ...base, datasetDir: normal.datasetDir, outDir: normal.outDir, only: "nope" }), /Ningún candidato/);

    const foreign = join(normal.root, "otra.json");
    await writeFile(foreign, JSON.stringify({ destinations: [{ id: "a", label: "A" }, { id: "z", label: "Z" }] }));
    await assert.rejects(runEvaluation({ ...base, datasetDir: normal.datasetDir, outDir: normal.outDir, taxonomyPath: foreign }), /mismos ids/);

    const described = join(normal.root, "descrita.json");
    await writeFile(described, JSON.stringify({ destinations: [{ id: "b", label: "Beta: cobros" }, { id: "a", label: "Alfa: soporte" }] }));
    const summary = await runEvaluation({ ...base, datasetDir: normal.datasetDir, outDir: normal.outDir, taxonomyPath: described });
    assert.equal(JSON.parse(await readFile(join(summary.runDir, "run.json"), "utf8")).taxonomy.custom, true);
    assert.equal(calls.length, 1);
  } finally {
    await Promise.all([unopened.cleanup(), retired.cleanup(), normal.cleanup()]);
  }
});

test("a row with an expected destination outside the taxonomy is rejected", async () => {
  const ws = await workspace([{ id: "e1", subject: "a:0.9", expected: "desconocida" }]);
  try {
    const registry = fakeRegistry();
    await assert.rejects(runEvaluation({ config: evalConfig(registry), registry, datasetDir: ws.datasetDir, batch: "ajuste-1", outDir: ws.outDir }), /bandeja esperada "desconocida"/);
  } finally {
    await ws.cleanup();
  }
});

// ---------------------------------------------------------------------------------------------- registro y configuración

test("the registry is extensible, rejects duplicates and unknown kinds", () => {
  const registry = defaultRegistry();
  assert.deepEqual(registry.kinds(), ["local", "systemone"]);
  registry.register("jev", () => ({ decide: async () => undefined }));
  assert.equal(registry.has("jev"), true);
  assert.throws(() => registry.register("jev", () => ({ decide: async () => undefined })), /ya está registrado/);
  assert.throws(() => registry.create("nope", {}, { onMetrics: () => undefined }), /desconocido/);
  assert.ok(registry.create("systemone", { model: "m" }, { onMetrics: () => undefined }));
  assert.ok(registry.create("local", { model: "m" }, { onMetrics: () => undefined }));
});

test("parseEvalConfig validates candidates, ids, prices and goals", () => {
  const ok = parseEvalConfig({ candidates: [{ id: "a", kind: "local", config: { model: "m" } }] });
  assert.deepEqual([ok.threshold, ok.targetAccuracy, ok.minCoverage], [0.7, 0.9, 0.1]);
  assert.deepEqual(ok.candidates[0].price, { inputPerMillion: 0, outputPerMillion: 0 });
  assert.throws(() => parseEvalConfig({ candidates: [] }), TypeError);
  assert.throws(() => parseEvalConfig({ candidates: [{ id: "a", kind: "local" }, { id: "a", kind: "local" }] }), /duplicado/);
  assert.throws(() => parseEvalConfig({ candidates: [{ id: "a", kind: "nope" }] }), /no está registrado/);
  assert.throws(() => parseEvalConfig({ candidates: [{ id: "a/b", kind: "local" }] }), TypeError);
  assert.throws(() => parseEvalConfig({ candidates: [{ id: "a", kind: "local", price: { inputPerMillion: -1 } }] }), RangeError);
  assert.throws(() => parseEvalConfig({ candidates: [{ id: "a", kind: "local" }], targetAccuracy: 2 }), RangeError);
  assert.throws(() => parseEvalConfig([]), TypeError);
});

test("end to end with the real systemone adapter and a fake server", async () => {
  const ws = await workspace([{ id: "e1", subject: "Cobro", expected: "a" }, { id: "e2", subject: "Error", expected: "b" }]);
  try {
    const fakeFetch = (async (_url: unknown, init: { body: string }) => {
      const { state } = JSON.parse(init.body) as { state: string };
      const choice = state.includes("Cobro") ? "a" : "a";
      return new Response(JSON.stringify({
        model: "kev", answers: { route: { type: "choice", choice, probabilities: { a: 0.8, b: 0.15, __none__: 0.05 }, confidence: 0.6 } },
        usage: { input_tokens: 120, output_tokens: 0 },
      }), { status: 200 });
    }) as unknown as typeof fetch;
    const registry = defaultRegistry();
    const config = parseEvalConfig({ candidates: [{ id: "kev", kind: "systemone", config: { model: "kev:4b-q4_K_M", quantization: "Q4_K_M" }, price: { inputPerMillion: 0.042 } }] }, registry);
    const summary = await runEvaluation({ config, registry, datasetDir: ws.datasetDir, batch: "ajuste-1", outDir: ws.outDir, fetch: fakeFetch });
    assert.equal(summary.candidates[0].done, 2);
    const results = await readResults(join(summary.runDir, "results.jsonl"));
    assert.deepEqual(results.map((result) => [result.predicted, result.confidence, result.inputTokens]), [["a", 0.8, 120], ["a", 0.8, 120]]);

    const report = await writeReport(summary.runDir, { threshold: 0.7, fixedThreshold: false, targetAccuracy: 0.5, minCoverage: 0.1 });
    const candidate = report.candidates[0];
    near(candidate.metrics.accuracy, 0.5);
    near(candidate.resources.costPer1000, (120 * 0.042) / 1000);
    assert.equal(candidate.model, "kev:4b-q4_K_M");
    assert.equal(candidate.recommendedThreshold, 0);
  } finally {
    await ws.cleanup();
  }
});

// ---------------------------------------------------------------------------------------------- informe

test("the report is regenerated from results alone, with recommendation, fixed threshold and no email text", async () => {
  const ws = await workspace([
    { id: "e1", subject: "a:0.9", expected: "a" },
    { id: "e2", subject: "b:0.6", expected: "a", language: "de" },
    { id: "e3", subject: "b:0.8", expected: "b" },
    { id: "e4", subject: "abstain", expected: "b", language: "de" },
  ]);
  try {
    const registry = fakeRegistry();
    const summary = await runEvaluation({ config: evalConfig(registry), registry, datasetDir: ws.datasetDir, batch: "ajuste-1", outDir: ws.outDir });
    const options = { threshold: 0.7, fixedThreshold: false, targetAccuracy: 0.9, minCoverage: 0.1 };

    const report = await writeReport(summary.runDir, options);
    const [candidate] = report.candidates;
    assert.equal(candidate.recommendedThreshold, 0.65);
    assert.equal(candidate.sweep.length, 20);
    assert.deepEqual(Object.keys(candidate.byLanguage), ["de", "es"]);
    assert.deepEqual(candidate.confusion.b, { a: 0, b: 1, [ABSTENTION]: 1 });
    near(candidate.metrics.accuracy, 0.5);

    const markdown = await readFile(join(summary.runDir, "informe.md"), "utf8");
    assert.match(markdown, /Barrido de umbrales/);
    assert.match(markdown, /Matriz de confusión/);
    assert.match(markdown, /Hardware de la ejecución/);
    assert.match(markdown, /Primer ajuste/);
    assert.match(markdown, /\| fake1 \|/);

    const missing = await buildReport(summary.runDir, { ...options, targetAccuracy: 1, minCoverage: 0.9 });
    assert.equal(missing.candidates[0].recommendedThreshold, null);
    assert.match(renderMarkdown(missing), /ninguno/);

    const fixed = await buildReport(summary.runDir, { ...options, threshold: 0.85, fixedThreshold: true });
    assert.equal(fixed.candidates[0].recommendedThreshold, undefined);
    assert.equal(fixed.candidates[0].metrics.threshold, 0.85);
    assert.match(renderMarkdown(fixed), /fijado con `--threshold`/);

    for (const file of ["results.jsonl", "informe.json", "informe.md", "run.json"]) {
      const content = await readFile(join(summary.runDir, file), "utf8");
      assert.equal(content.includes("SECRETO"), false, file);
      assert.equal(content.includes("NaN"), false, file);
    }
  } finally {
    await ws.cleanup();
  }
});

test("a report with no results says so instead of failing", async () => {
  const ws = await workspace([{ id: "e1", subject: "a:0.9", expected: "a" }]);
  try {
    const registry = fakeRegistry();
    const summary = await runEvaluation({ config: evalConfig(registry), registry, datasetDir: ws.datasetDir, batch: "ajuste-1", outDir: ws.outDir });
    await writeFile(join(summary.runDir, "results.jsonl"), "");
    const report = await buildReport(summary.runDir, { threshold: 0.7, fixedThreshold: false, targetAccuracy: 0.9, minCoverage: 0.1 });
    assert.deepEqual(report.candidates, []);
    assert.match(renderMarkdown(report), /No hay resultados todavía/);
  } finally {
    await ws.cleanup();
  }
});
