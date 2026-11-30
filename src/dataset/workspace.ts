import { mkdir, readFile, rmdir } from "node:fs/promises";
import { join } from "node:path";
import { buildManifest, initialBatch } from "./manifest.ts";
import { isMissing, sha256, writeAtomic } from "./sources.ts";
import { normalizeTickets } from "./tickets.ts";

interface Opening {
  batch: string;
  date: string;
  purpose: string;
  retiredFromEvaluation: boolean;
}

export function createDataset(contents: Buffer, seed: string) {
  const { examples, taxonomy, exclusions } = normalizeTickets(contents);
  const manifest = { sourceSha256: sha256(contents), exclusions, ...buildManifest(examples, seed) };
  const manifestText = JSON.stringify(manifest, null, 2) + "\n";
  return { examples, taxonomy, manifest, manifestText, fingerprint: sha256(manifestText) };
}

type Dataset = ReturnType<typeof createDataset>;

async function readOptional(path: string): Promise<string | undefined> {
  try {
    return await readFile(path, "utf8");
  } catch (error) {
    if (!isMissing(error)) throw error;
  }
}

async function withLock(path: string, operation: () => Promise<void>): Promise<void> {
  const lock = join(path, ".lock");
  await mkdir(lock);
  try {
    await operation();
  } finally {
    await rmdir(lock);
  }
}

async function recordOpening(
  path: string, dataset: Dataset, batchId: string, purpose: string, useForAdjustment: boolean,
): Promise<void> {
  const batch = dataset.manifest.batches.find(({ id }) => id === batchId);
  if (!batch) throw new Error(`Lote desconocido: ${batchId}`);

  const logPath = join(path, "openings.json");
  const openings = JSON.parse(await readOptional(logPath) ?? "[]") as Opening[];
  const retired = openings.some((entry) => entry.batch === batchId && entry.retiredFromEvaluation);
  if (retired && !useForAdjustment) {
    throw new Error(`${batchId} se retiró de evaluación. Usa --ajuste para volver a abrirlo.`);
  }

  const evaluable = !batchId.startsWith("ajuste-");
  openings.push({
    batch: batchId,
    date: new Date().toISOString(),
    purpose,
    retiredFromEvaluation: evaluable && useForAdjustment,
  });
  const groups = new Set(batch.groups);
  const rows = dataset.examples.filter(({ groupId }) => groups.has(groupId));
  const output = rows.map((row) => JSON.stringify(row)).join("\n");
  await writeAtomic(logPath, JSON.stringify(openings, null, 2) + "\n");
  await writeAtomic(join(path, `${batchId}.jsonl`), output ? output + "\n" : "");
}

export async function prepareDataset(path: string, dataset: Dataset): Promise<void> {
  await mkdir(path, { recursive: true });
  await withLock(path, async () => {
    const manifestPath = join(path, "manifest.json");
    const previous = await readOptional(manifestPath);
    if (previous !== undefined && previous !== dataset.manifestText) {
      throw new Error(`${manifestPath}: el manifiesto difiere. Usa otro directorio de salida.`);
    }

    await writeAtomic(manifestPath, dataset.manifestText);
    await writeAtomic(join(path, "taxonomy.json"), JSON.stringify(dataset.taxonomy, null, 2) + "\n");
    if (await readOptional(join(path, `${initialBatch}.jsonl`)) === undefined) {
      await recordOpening(path, dataset, initialBatch, "Primer ajuste", true);
    }
  });
}

export async function openBatch(
  path: string, dataset: Dataset, batch: string, purpose: string, useForAdjustment = false,
): Promise<void> {
  if (!purpose.trim()) throw new Error("Indica el propósito de la apertura.");
  await withLock(path, async () => {
    const manifest = await readOptional(join(path, "manifest.json"));
    if (manifest !== dataset.manifestText) throw new Error("Prepara primero esta versión del dataset.");
    await recordOpening(path, dataset, batch, purpose.trim(), useForAdjustment);
  });
}
