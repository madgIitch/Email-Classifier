import { readFile } from "node:fs/promises";

export interface SourceExample {
  id: string;
  groupId: string;
  language: string;
  email: { subject: string; body: string };
  expectedDestinationId: string;
}

const text = (value: unknown): string | null => (typeof value === "string" ? value : null);

export async function readSourceBatch(path: string): Promise<SourceExample[]> {
  const lines = (await readFile(path, "utf8")).split("\n").filter((line) => line.trim());
  return lines.map((line, index) => {
    const value = JSON.parse(line) as Record<string, unknown>;
    const email = value.email as { subject?: unknown; body?: unknown } | undefined;
    const id = text(value.id);
    if (!id || typeof email?.subject !== "string" || typeof email.body !== "string") {
      throw new Error(`${path} línea ${index + 1}: faltan id o email`);
    }
    return {
      id,
      groupId: text(value.groupId) ?? id,
      language: text(value.language) ?? "?",
      email: { subject: email.subject, body: email.body },
      expectedDestinationId: text(value.expectedDestinationId) ?? "",
    };
  });
}

/** Ordena por id, conserva el primer correo de cada grupo y toma `size` a paso fijo. Sin aleatoriedad. */
export function sampleForLabelling(examples: SourceExample[], size: number): SourceExample[] {
  if (!Number.isInteger(size) || size < 1) throw new Error("El tamaño de la muestra debe ser un entero positivo");
  const sorted = [...examples].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const seen = new Set<string>();
  const unique = sorted.filter((example) => (seen.has(example.groupId) ? false : (seen.add(example.groupId), true)));
  if (unique.length <= size) return unique;
  // Selección a paso fijo sin repetir: el índice i-ésimo cae en floor(i · n / size).
  return Array.from({ length: size }, (_, i) => unique[Math.floor((i * unique.length) / size)]);
}

/** Línea para etiquetar a mano: sin la cola original, para no anclar la decisión. */
export function candidateLine(example: SourceExample, maxBody = 700): string {
  return JSON.stringify({
    id: example.id, language: example.language, subject: example.email.subject, body: example.email.body.slice(0, maxBody),
  });
}
