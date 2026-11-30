import { parse } from "csv-parse/sync";
import type { Email, Taxonomy } from "../domain.ts";
import { sha256 } from "./sources.ts";

export interface Example {
  id: string;
  groupId: string;
  email: Email;
  language: string;
  expectedDestinationId: string;
}

const required = ["subject", "body", "queue", "language"];

function canonical(value: string): string {
  return value.normalize("NFKC").replace(/\s+/gu, " ").trim().toLowerCase();
}

function destinationId(label: string): string {
  return canonical(label).replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "");
}

export function normalizeTickets(contents: Buffer) {
  const records = parse(contents, { bom: true, skip_empty_lines: true }) as string[][];
  const header = records.shift() ?? [];
  const columns = required.map((name) => {
    const index = header.indexOf(name);
    if (index === -1 || index !== header.lastIndexOf(name)) {
      throw new Error(`CSV: columna obligatoria ausente o repetida: ${name}`);
    }
    return index;
  });
  const labels = new Map<string, string>();
  const groups = new Map<string, Example>();
  const conflicting = new Set<string>();
  let empty = 0;
  let duplicates = 0;

  for (const [index, row] of records.entries()) {
    const [subject, body, rawQueue, rawLanguage] = columns.map((column) => row[column]);
    const queue = rawQueue.trim();
    const language = canonical(rawLanguage);
    const id = destinationId(queue);
    if (!id || !language) throw new Error(`CSV, registro ${index + 2}: queue o language inválido`);

    const previousLabel = labels.get(id);
    if (previousLabel !== undefined && previousLabel !== queue) {
      throw new Error(`CSV, registro ${index + 2}: colisión de destino ${id} entre "${previousLabel}" y "${queue}"`);
    }
    labels.set(id, queue);

    const normalizedEmail = [canonical(subject), canonical(body)];
    if (normalizedEmail.every((field) => field === "")) {
      empty++;
      continue;
    }

    const groupId = sha256(JSON.stringify(normalizedEmail));
    const previous = groups.get(groupId);
    if (previous) {
      duplicates++;
      if (previous.expectedDestinationId !== id) conflicting.add(groupId);
      continue;
    }
    groups.set(groupId, {
      id: sha256(JSON.stringify([groupId, id])),
      groupId,
      email: { subject, body },
      language,
      expectedDestinationId: id,
    });
  }

  const examples = [...groups.values()].filter(({ groupId }) => !conflicting.has(groupId));
  if (!examples.length) throw new Error("CSV: no quedan ejemplos utilizables");
  const taxonomy: Taxonomy = {
    destinations: [...labels.keys()].sort().map((id) => ({ id, label: labels.get(id)! })),
  };
  return { examples, taxonomy, exclusions: { empty, duplicates, conflictingGroups: conflicting.size } };
}
