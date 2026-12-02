import { mkdir, readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { buildGold } from "./build.ts";
import { candidateLine, readSourceBatch, sampleForLabelling } from "./sample.ts";

const usage = `Uso:
  gold:sample -- --batch <lote> [--source <dir>] [--size 150] [--out <dir>]
  gold:build -- --batch <lote> --labels <fichero> [--taxonomy config/taxonomy.gold.json] [--source <dir>] [--out data/gold] [--force true]`;

function parseArgs(argv: string[]): Map<string, string> {
  const flags = new Map<string, string>();
  const args = argv.filter((arg) => arg !== "--");
  for (let index = 0; index < args.length; index += 2) {
    const key = args[index];
    const value = args[index + 1];
    if (!key.startsWith("--") || value === undefined || value.startsWith("--")) throw new Error(`Argumento no válido: ${key}\n${usage}`);
    flags.set(key.slice(2), value);
  }
  return flags;
}

async function sourceDir(flags: Map<string, string>): Promise<string> {
  const given = flags.get("source");
  if (given) return given;
  const root = join("data", "prepared");
  const entries = await readdir(root, { withFileTypes: true }).catch(() => []);
  const dirs = entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name);
  if (dirs.length !== 1) throw new Error(`Indica --source: hay ${dirs.length} directorios en ${root}`);
  return join(root, dirs[0]);
}

async function main(): Promise<void> {
  const [command, ...rest] = process.argv.slice(2);
  const flags = parseArgs(rest);
  const batch = flags.get("batch");
  if (!batch) throw new Error(usage);

  if (command === "sample") {
    const size = Number(flags.get("size") ?? 150);
    const out = flags.get("out") ?? join("data", "gold", "candidates");
    const examples = await readSourceBatch(join(await sourceDir(flags), `${batch}.jsonl`));
    const sample = sampleForLabelling(examples, size);
    await mkdir(out, { recursive: true });
    const path = join(out, "candidates.jsonl");
    await writeFile(path, `${sample.map((example) => candidateLine(example)).join("\n")}\n`);
    console.log(`${sample.length} correos de ${examples.length}, uno por grupo → ${path}`);
    return;
  }

  if (command === "build") {
    const labelsPath = flags.get("labels");
    if (!labelsPath) throw new Error(usage);
    const summary = await buildGold({
      sourceDir: await sourceDir(flags), batch, labelsPath, taxonomyPath: flags.get("taxonomy") ?? join("config", "taxonomy.gold.json"),
      outRoot: flags.get("out") ?? join("data", "gold"), force: flags.get("force") === "true",
    });
    console.log(`Conjunto "${summary.name}": ${summary.total} correos, ${summary.discarded} descartados, ${summary.reviewed} revisados por una persona (${Math.round((100 * summary.reviewed) / summary.total)} %).`);
    console.log("Por destino:", JSON.stringify(summary.byDestination));
    console.log("Por idioma:", JSON.stringify(summary.byLanguage));
    if (summary.small.length) console.log(`Aviso: menos de 5 ejemplos en ${summary.small.join(", ")}.`);
    console.log(`Aviso: ${summary.warning}`);
    console.log(`→ ${summary.outDir}`);
    return;
  }

  throw new Error(usage);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
