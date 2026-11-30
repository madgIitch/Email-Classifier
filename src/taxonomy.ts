import { readFile } from "node:fs/promises";
import type { Destination, Taxonomy } from "./domain.ts";

type ErrorCode = "READ_ERROR" | "INVALID_JSON" | "INVALID_TAXONOMY";

export class TaxonomyLoadError extends Error {
  readonly code: ErrorCode;

  constructor(code: ErrorCode, path: string, detail: string, cause?: unknown) {
    super(`${path}: ${detail}`, { cause });
    this.name = "TaxonomyLoadError";
    this.code = code;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseTaxonomy(value: unknown, path: string): Taxonomy {
  if (!isRecord(value) || !Array.isArray(value.destinations) || !value.destinations.length) {
    throw new TaxonomyLoadError("INVALID_TAXONOMY", path, "destinations must be a non-empty array");
  }

  const ids = new Set<string>();
  const entries: unknown[] = value.destinations;
  const destinations = entries.map((entry, index): Destination => {
    const field = `destinations[${index}]`;
    if (!isRecord(entry)) {
      throw new TaxonomyLoadError("INVALID_TAXONOMY", path, `${field} must be an object`);
    }

    const { id, label } = entry;
    if (typeof id !== "string" || !id || id !== id.trim()) {
      throw new TaxonomyLoadError("INVALID_TAXONOMY", path, `${field}.id must be a non-blank string without surrounding whitespace`);
    }
    if (ids.has(id)) {
      throw new TaxonomyLoadError("INVALID_TAXONOMY", path, `${field}.id duplicates "${id}"`);
    }
    if (typeof label !== "string" || !label.trim()) {
      throw new TaxonomyLoadError("INVALID_TAXONOMY", path, `${field}.label must be a non-blank string`);
    }

    ids.add(id);
    return { id, label };
  });

  return { destinations };
}

export async function loadTaxonomy(path: string): Promise<Taxonomy> {
  let contents: string;
  try {
    contents = await readFile(path, "utf8");
  } catch (cause) {
    throw new TaxonomyLoadError("READ_ERROR", path, "could not read taxonomy", cause);
  }

  let value: unknown;
  try {
    value = JSON.parse(contents);
  } catch (cause) {
    throw new TaxonomyLoadError("INVALID_JSON", path, "invalid JSON", cause);
  }

  return parseTaxonomy(value, path);
}
