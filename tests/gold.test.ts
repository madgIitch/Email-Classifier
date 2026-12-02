import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import type { ClassificationProvider } from "../src/classifier/index.ts";
import { ProviderRegistry, parseEvalConfig, type ProviderHooks } from "../src/eval/config.ts";
import { runEvaluation } from "../src/eval/run.ts";
import { buildGold, goldWarning, readLabels } from "../src/gold/build.ts";
import { candidateLine, sampleForLabelling, type SourceExample } from "../src/gold/sample.ts";

const example = (n: number, group = `g${n}`): SourceExample => ({
  id: `id${String(n).padStart(3, "0")}`, groupId: group, language: n % 2 ? "en" : "de",
  email: { subject: `Asunto ${n}`, body: `Cuerpo secreto ${n}` }, expectedDestinationId: "old-queue",
});

const taxonomy = { destinations: [{ id: "a", label: "A: uno" }, { id: "b", label: "B: dos" }] };

async function fixture(examples: SourceExample[], openings: unknown[] = [{ batch: "ajuste-1", date: "2026-01-01", purpose: "p", retiredFromEvaluation: false }]) {
  const dir = await mkdtemp(join(tmpdir(), "gold-"));
  const source = join(dir, "source");
  const { mkdir } = await import("node:fs/promises");
  await mkdir(source);
  await writeFile(join(source, "ajuste-1.jsonl"), `${examples.map((e) => JSON.stringify(e)).join("\n")}\n`);
  await writeFile(join(source, "openings.json"), JSON.stringify(openings));
  await writeFile(join(dir, "taxonomy.json"), JSON.stringify(taxonomy));
  const labels = async (entries: unknown[], extra: Record<string, unknown> = {}) => {
    const path = join(dir, "labels.json");
    await writeFile(path, JSON.stringify({ name: "gold-t", createdAt: "2026-12-02T00:00:00.000Z", labels: entries, ...extra }));
    return path;
  };
  const opts = (labelsPath: string, force = false) => ({
    sourceDir: source, batch: "ajuste-1", labelsPath, taxonomyPath: join(dir, "taxonomy.json"), outRoot: join(dir, "out"), force,
  });
  return { dir, labels, opts, cleanup: () => rm(dir, { recursive: true, force: true }) };
}

test("sampleForLabelling is deterministic, one per group, exact size", () => {
  const examples = Array.from({ length: 40 }, (_, i) => example(i, `g${i % 20}`)).reverse();
  const first = sampleForLabelling(examples, 10);
  assert.equal(first.length, 10);
  assert.deepEqual(first.map((e) => e.id), sampleForLabelling([...examples].reverse(), 10).map((e) => e.id));
  assert.equal(new Set(first.map((e) => e.groupId)).size, 10);
  assert.equal(new Set(first.map((e) => e.id)).size, 10);
  // Con menos grupos que `size` devuelve todos los grupos distintos.
  assert.equal(sampleForLabelling(examples, 100).length, 20);
  assert.throws(() => sampleForLabelling(examples, 0));
});

test("candidateLine hides the original queue and trims the body", () => {
  const long = { ...example(1), email: { subject: "s", body: "x".repeat(2000) } };
  const parsed = JSON.parse(candidateLine(long, 50)) as Record<string, unknown>;
  assert.equal((parsed.body as string).length, 50);
  assert.ok(!("expectedDestinationId" in parsed) && !JSON.stringify(parsed).includes("old-queue"));
});

test("buildGold writes a reproducible batch, taxonomy and openings", async () => {
  const f = await fixture([example(1), example(2), example(3), example(4)]);
  try {
    const labels = await f.labels([
      { id: "id003", destination: "b", reviewed: true }, { id: "id001", destination: "a" },
      { id: "id002", destination: null, note: "ambigua" }, { id: "id004", destination: "a", reviewed: true },
    ]);
    const summary = await buildGold(f.opts(labels));
    assert.deepEqual([summary.total, summary.discarded, summary.reviewed], [3, 1, 2]);
    assert.deepEqual(summary.byDestination, { a: 2, b: 1 });
    assert.deepEqual(summary.byLanguage, { en: 2, de: 1 });
    assert.deepEqual(summary.small, ["a", "b"]);
    assert.match(summary.warning, /no como prueba final/);

    const read = async (name: string) => readFile(join(summary.outDir, name), "utf8");
    const jsonl = (await read("gold-t.jsonl")).trim().split("\n").map((line) => JSON.parse(line) as Record<string, unknown>);
    assert.deepEqual(jsonl.map((row) => [row.id, row.expectedDestinationId]), [["id001", "a"], ["id003", "b"], ["id004", "a"]]);
    assert.deepEqual(JSON.parse(await read("openings.json")), [{ batch: "gold-t", date: "2026-12-02T00:00:00.000Z", purpose: "Conjunto de oro etiquetado a mano", retiredFromEvaluation: false }]);

    const before = await Promise.all(["gold-t.jsonl", "taxonomy.json", "openings.json", "gold.json"].map(read));
    await buildGold(f.opts(labels, true));
    assert.deepEqual(await Promise.all(["gold-t.jsonl", "taxonomy.json", "openings.json", "gold.json"].map(read)), before);
  } finally {
    await f.cleanup();
  }
});

test("buildGold rejects invalid labels and unsafe inputs without writing", async () => {
  const f = await fixture([example(1), example(2), example(3, "g1")]);
  try {
    const bad = async (entries: unknown[], pattern: RegExp, extra: Record<string, unknown> = {}) =>
      assert.rejects(buildGold(f.opts(await f.labels(entries, extra))), pattern);
    await bad([{ id: "nope", destination: "a" }], /no está en el lote/);
    await bad([{ id: "id001", destination: "zzz" }], /no está en la taxonomía reducida/);
    await bad([{ id: "id001", destination: "a" }, { id: "id001", destination: "b" }], /duplicado/);
    await bad([{ id: "id001", destination: "a" }, { id: "id003", destination: "b" }], /comparten grupo/);
    await bad([{ id: "id001", destination: "" }], /destino vacío/);
    await bad([], /está vacío/);
    await bad([{ id: "id001", destination: null }], /todos están descartados/);
    await bad([{ id: "id001", destination: "a" }], /name/, { name: "Mal Nombre" });
    await assert.rejects(readLabels(join(f.dir, "no-existe.json")), /No se pudo leer/);
    await writeFile(join(f.dir, "roto.json"), "{");
    await assert.rejects(readLabels(join(f.dir, "roto.json")), /JSON inválido/);

    const ok = await f.labels([{ id: "id001", destination: "a" }]);
    await buildGold(f.opts(ok));
    await assert.rejects(buildGold(f.opts(ok)), /ya existe/);
  } finally {
    await f.cleanup();
  }
});

test("buildGold rejects batches that are not open or were retired", async () => {
  const closed = await fixture([example(1)], []);
  const retired = await fixture([example(1)], [{ batch: "ajuste-1", retiredFromEvaluation: true }]);
  try {
    await assert.rejects(buildGold(closed.opts(await closed.labels([{ id: "id001", destination: "a" }]))), /no figura en openings/);
    await assert.rejects(buildGold(retired.opts(await retired.labels([{ id: "id001", destination: "a" }]))), /retirado de evaluación/);
  } finally {
    await closed.cleanup();
    await retired.cleanup();
  }
});

test("goldWarning says when nobody reviewed the labels", () => {
  assert.match(goldWarning(0, 10), /ninguna ha sido revisada/);
  assert.match(goldWarning(4, 10), /revisó 4 de 10/);
});

test("the built directory is accepted by S6 runEvaluation and keeps text out of results", async () => {
  const f = await fixture([example(1), example(2), example(3)]);
  try {
    const summary = await buildGold(f.opts(await f.labels([{ id: "id001", destination: "a" }, { id: "id002", destination: "b" }, { id: "id003", destination: "a" }])));
    const registry = new ProviderRegistry().register("fake", (_config, hooks: ProviderHooks): ClassificationProvider => ({
      async decide() {
        hooks.onMetrics({ latencyMs: 5, inputTokens: 10, outputTokens: 1 });
        return { abstained: false, destinationId: "a", confidence: 0.9, rationale: "x" };
      },
    }));
    const config = parseEvalConfig({ candidates: [{ id: "c1", kind: "fake", config: {}, price: { inputPerMillion: 0 } }] }, registry);
    const out = join(f.dir, "eval");
    const result = await runEvaluation({ config, datasetDir: summary.outDir, batch: "gold-t", outDir: out, run: "r", registry });
    assert.equal(result.candidates.length, 1);
    const raw = await readFile(join(out, "r", "results.jsonl"), "utf8");
    assert.equal(raw.trim().split("\n").length, 3);
    assert.ok(!raw.includes("Cuerpo secreto") && !raw.includes("Asunto"));
  } finally {
    await f.cleanup();
  }
});

test("versioned labels contain only ids, destinations and notes", async () => {
  const file = JSON.parse(await readFile("docs/experimentos/gold-v1-labels.json", "utf8")) as { labels: Record<string, unknown>[] };
  assert.ok(file.labels.length >= 100);
  for (const entry of file.labels) {
    assert.deepEqual(Object.keys(entry).filter((key) => !["id", "destination", "note", "reviewed"].includes(key)), []);
  }
});
