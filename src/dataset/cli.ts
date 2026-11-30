import { join } from "node:path";
import { initialBatch } from "./manifest.ts";
import { readSource, sources, ticketsSource } from "./sources.ts";
import { createDataset, openBatch, prepareDataset } from "./workspace.ts";

async function main(): Promise<void> {
  const [command, batch, purpose, mode, ...extra] = process.argv.slice(2);
  const root = join("data", "raw");
  if (command === "download" && batch === undefined) {
    for (const source of sources) {
      await readSource(root, source, true);
      console.log(`Verificado: ${source.path}`);
    }
    return;
  }

  const preparing = command === "prepare" && batch === undefined;
  const opening = command === "open" && batch && purpose?.trim()
    && (mode === undefined || mode === "--ajuste") && !extra.length;
  if (!preparing && !opening) {
    throw new Error('Uso: dataset:download | dataset:prepare | dataset:open <lote> "<propósito>" [--ajuste]');
  }

  const dataset = createDataset(await readSource(root, ticketsSource), "S2-v1");
  const path = join("data", "prepared", dataset.fingerprint);
  if (preparing) {
    await prepareDataset(path, dataset);
    const { total, exclusions, batches } = dataset.manifest;
    console.log(JSON.stringify({ total, exclusions, lotes: batches.map(({ id, groups }) => [id, groups.length]) }));
    console.log(`Lote inicial: ${join(path, `${initialBatch}.jsonl`)}`);
  } else {
    await openBatch(path, dataset, batch, purpose, mode === "--ajuste");
    console.log(`Lote abierto: ${join(path, `${batch}.jsonl`)}`);
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
