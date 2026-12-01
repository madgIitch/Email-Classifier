import { readdir } from "node:fs/promises";
import { join } from "node:path";
import { loadEvalConfig, parseEvalConfig } from "./config.ts";
import { writeReport } from "./report.ts";
import { runEvaluation } from "./run.ts";

const usage = `Uso:
  eval:run -- --config <fichero> --batch <lote> [--dataset <dir>] [--taxonomy <fichero>] [--limit N] [--only <id>] [--run <nombre>] [--threshold <t>]
  eval:report -- --run <nombre> [--config <fichero>] [--threshold <t>]`;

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

function numeric(flags: Map<string, string>, name: string): number | undefined {
  const raw = flags.get(name);
  if (raw === undefined) return undefined;
  const value = Number(raw);
  if (!Number.isFinite(value)) throw new Error(`--${name} debe ser un número`);
  return value;
}

async function datasetDir(flags: Map<string, string>): Promise<string> {
  const given = flags.get("dataset");
  if (given) return given;
  const root = join("data", "prepared");
  const entries = await readdir(root, { withFileTypes: true }).catch(() => []);
  const dirs = entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name);
  if (dirs.length !== 1) throw new Error(`Indica --dataset: hay ${dirs.length} directorios en ${root}`);
  return join(root, dirs[0]);
}

async function main(): Promise<void> {
  const [command, ...rest] = process.argv.slice(2);
  const flags = parseArgs(rest);
  const outDir = join("data", "eval");

  if (command === "run") {
    const configPath = flags.get("config");
    const batch = flags.get("batch");
    if (!configPath || !batch) throw new Error(usage);
    const config = await loadEvalConfig(configPath);
    const run = flags.get("run") ?? batch;
    const summary = await runEvaluation({
      config, datasetDir: await datasetDir(flags), batch, taxonomyPath: flags.get("taxonomy"), outDir, run,
      limit: numeric(flags, "limit"), only: flags.get("only"), log: (line) => console.log(line),
    });
    const fixed = numeric(flags, "threshold");
    await writeReport(summary.runDir, { threshold: fixed ?? config.threshold, fixedThreshold: fixed !== undefined, targetAccuracy: config.targetAccuracy, minCoverage: config.minCoverage });
    console.log(`Informe: ${join(summary.runDir, "informe.md")}`);
    if (summary.candidates.some((candidate) => candidate.aborted)) process.exitCode = 2;
    return;
  }

  if (command === "report") {
    const run = flags.get("run");
    if (!run) throw new Error(usage);
    const config = flags.has("config") ? await loadEvalConfig(flags.get("config")!) : parseEvalConfig({ candidates: [{ id: "x", kind: "local" }] });
    const fixed = numeric(flags, "threshold");
    const runDir = join(outDir, run);
    await writeReport(runDir, { threshold: fixed ?? config.threshold, fixedThreshold: fixed !== undefined, targetAccuracy: config.targetAccuracy, minCoverage: config.minCoverage });
    console.log(`Informe: ${join(runDir, "informe.md")}`);
    return;
  }

  throw new Error(usage);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
