import { appendFile, readFile } from "node:fs/promises";
import type { ResultRow } from "./metrics.ts";

const isRow = (value: unknown): value is ResultRow => {
  if (typeof value !== "object" || value === null) return false;
  const row = value as Record<string, unknown>;
  return ["candidate", "id", "groupId", "language", "expected"].every((key) => typeof row[key] === "string")
    && typeof row.abstained === "boolean" && "predicted" in row && "confidence" in row;
};

/** Lee `results.jsonl` ignorando líneas truncadas o inválidas. Si un ejemplo se repite (error y reintento), gana la última línea. */
export async function readResults(path: string): Promise<ResultRow[]> {
  let text: string;
  try {
    text = await readFile(path, "utf8");
  } catch (cause) {
    if ((cause as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw cause;
  }
  const latest = new Map<string, ResultRow>();
  for (const line of text.split("\n")) {
    if (!line.trim()) continue;
    try {
      const value: unknown = JSON.parse(line);
      if (isRow(value)) latest.set(`${value.candidate}\u0000${value.id}`, value);
    } catch {
      // Línea cortada por una interrupción: se ignora y el ejemplo se reintenta.
    }
  }
  return [...latest.values()];
}

/** Añade una fila. Si el fichero terminaba en una línea cortada, la separa antes de escribir. */
export async function appendResult(path: string, row: ResultRow): Promise<void> {
  let prefix = "";
  try {
    const text = await readFile(path, "utf8");
    if (text && !text.endsWith("\n")) prefix = "\n";
  } catch (cause) {
    if ((cause as NodeJS.ErrnoException).code !== "ENOENT") throw cause;
  }
  await appendFile(path, `${prefix}${JSON.stringify(row)}\n`);
}
