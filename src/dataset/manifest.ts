import { sha256 } from "./sources.ts";
import type { Example } from "./tickets.ts";

function batchIds(prefix: string, count: number): string[] {
  return Array.from({ length: count }, (_, index) => `${prefix}-${index + 1}`);
}

export const initialBatch = "ajuste-1";
const slots = [
  ...batchIds("ajuste", 5),
  ...batchIds("validacion", 5),
  ...Array<string>(10).fill("final"),
  ...batchIds("reserva", 6).flatMap((id) => Array<string>(5).fill(id)),
];

function compare(a: string, b: string): number {
  return a < b ? -1 : Number(a > b);
}

export function buildManifest(examples: Example[], seed: string) {
  const strata = new Map<string, Example[]>();
  for (const example of examples) {
    const key = JSON.stringify([example.expectedDestinationId, example.language]);
    const stratum = strata.get(key) ?? [];
    stratum.push(example);
    strata.set(key, stratum);
  }
  const batches = [...new Set(slots)].map((id) => ({
    id,
    targetPercent: 2 * slots.filter((slot) => slot === id).length,
    groups: [] as string[],
    counts: Object.create(null) as Record<string, Record<string, number>>,
  }));
  const byId = new Map(batches.map((batch) => [batch.id, batch]));

  for (const [key, stratum] of [...strata].sort(([a], [b]) => compare(a, b))) {
    const seededSlots = slots.map((id, index) => ({ id, order: sha256(JSON.stringify([seed, key, index])) }))
      .sort((a, b) => compare(a.order, b.order));
    const ordered = stratum.map((example) => ({
      example,
      order: sha256(JSON.stringify([seed, example.groupId])),
    })).sort((a, b) => compare(a.order, b.order));
    for (const [index, { example }] of ordered.entries()) {
      const batch = byId.get(seededSlots[index % slots.length].id)!;
      batch.groups.push(example.groupId);
      const languages = batch.counts[example.expectedDestinationId] ??= Object.create(null) as Record<string, number>;
      languages[example.language] = (languages[example.language] ?? 0) + 1;
    }
  }

  return { seed, total: examples.length, batches };
}
