import { readFile } from "node:fs/promises";
import { formatResult, classifyFiles, loadClassifyConfig, summarize } from "./run.ts";

const usage = `Uso:
  classify -- --eml <fichero|-> [más ficheros] [--config config/classify.example.json] [--threshold 0.4] [--json true]`;

async function readStdin(): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) chunks.push(Buffer.from(chunk as Buffer));
  return Buffer.concat(chunks);
}

async function main(): Promise<number> {
  const args = process.argv.slice(2).filter((arg) => arg !== "--");
  const files: string[] = [];
  const flags = new Map<string, string>();
  for (let index = 0; index < args.length; index++) {
    const arg = args[index];
    if (!arg.startsWith("--")) {
      files.push(arg);
      continue;
    }
    const value = args[index + 1];
    if (value === undefined || (value.startsWith("--") && value !== "-")) {
      console.error(`Argumento no válido: ${arg}\n${usage}`);
      return 1;
    }
    index++;
    if (arg === "--eml") files.push(value);
    else flags.set(arg.slice(2), value);
  }
  if (!files.length) {
    console.error(usage);
    return 1;
  }
  const rawThreshold = flags.get("threshold");
  const threshold = rawThreshold === undefined ? undefined : Number(rawThreshold);
  if (threshold !== undefined && (!Number.isFinite(threshold) || threshold < 0 || threshold > 1)) {
    console.error("--threshold debe ser un número entre 0 y 1");
    return 1;
  }

  const json = flags.get("json") === "true";
  const config = await loadClassifyConfig(flags.get("config") ?? "config/classify.example.json");
  const results = await classifyFiles({ files, config, threshold, read: (file) => (file === "-" ? readStdin() : readFile(file)) });
  for (const result of results) console.log(formatResult(result, json));
  if (!json) console.log(`\n${summarize(results)}`);
  return results.some((result) => result.error) ? 2 : 0;
}

main().then((code) => {
  process.exitCode = code;
}, (error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
