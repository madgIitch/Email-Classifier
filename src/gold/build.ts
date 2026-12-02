import { createHash } from "node:crypto";
import { access, mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { loadTaxonomy } from "../taxonomy.ts";
import { readSourceBatch } from "./sample.ts";

export interface LabelEntry {
  id: string;
  /** Destino elegido, o `null` si el correo se descarta. */
  destination: string | null;
  note?: string;
  /** `true` si una persona confirmó la etiqueta; si no, es una propuesta del modelo. */
  reviewed?: boolean;
}

export interface LabelsFile {
  name: string;
  createdAt: string;
  purpose?: string;
  labels: LabelEntry[];
}

export interface BuildOptions {
  sourceDir: string;
  batch: string;
  labelsPath: string;
  taxonomyPath: string;
  outRoot: string;
  force?: boolean;
}

export interface BuildSummary {
  outDir: string;
  name: string;
  total: number;
  discarded: number;
  reviewed: number;
  byDestination: Record<string, number>;
  byLanguage: Record<string, number>;
  small: string[];
  warning: string;
}

const AJUSTE = "el conjunto sale de `ajuste`: sirve para ajustar y comparar, no como prueba final.";
export const goldWarning = (reviewed: number, total: number): string =>
  reviewed === 0
    ? `Las etiquetas las propuso un modelo y ninguna ha sido revisada por una persona; ${AJUSTE}`
    : `Las etiquetas las propuso un modelo y una persona revisó ${reviewed} de ${total}; ${AJUSTE}`;

const sha256 = (data: string | Buffer): string => createHash("sha256").update(data).digest("hex");

export async function readLabels(path: string): Promise<LabelsFile> {
  let raw: string;
  try {
    raw = await readFile(path, "utf8");
  } catch (cause) {
    throw new Error(`No se pudo leer el fichero de etiquetas ${path}`, { cause });
  }
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch (cause) {
    throw new Error(`${path}: JSON inválido`, { cause });
  }
  const file = value as Partial<LabelsFile> | null;
  if (!file || typeof file.name !== "string" || !/^[a-z0-9][a-z0-9-]*$/.test(file.name)) {
    throw new Error(`${path}: "name" debe ser un nombre en minúsculas, dígitos y guiones`);
  }
  if (typeof file.createdAt !== "string" || !file.createdAt) throw new Error(`${path}: falta "createdAt"`);
  if (!Array.isArray(file.labels) || !file.labels.length) throw new Error(`${path}: "labels" está vacío`);
  for (const [index, entry] of file.labels.entries()) {
    const item = entry as Partial<LabelEntry>;
    if (typeof item.id !== "string" || !item.id) throw new Error(`${path}: labels[${index}] sin id`);
    if (item.destination !== null && (typeof item.destination !== "string" || !item.destination.trim())) {
      throw new Error(`${path}: labels[${index}] (${item.id}) tiene un destino vacío; usa null para descartar`);
    }
  }
  return file as LabelsFile;
}

async function exists(path: string): Promise<boolean> {
  return access(path).then(() => true, () => false);
}

export async function buildGold(options: BuildOptions): Promise<BuildSummary> {
  const { sourceDir, batch } = options;
  const labelsRaw = await readFile(options.labelsPath);
  const file = await readLabels(options.labelsPath);
  const taxonomy = await loadTaxonomy(options.taxonomyPath);
  const destinations = new Set(taxonomy.destinations.map(({ id }) => id));

  const openings = (JSON.parse(await readFile(join(sourceDir, "openings.json"), "utf8")) as { batch: string; retiredFromEvaluation?: boolean }[])
    .filter((entry) => entry.batch === batch);
  if (!openings.length) throw new Error(`El lote "${batch}" no figura en openings.json: ábrelo antes con dataset:open`);
  if (openings.some((entry) => entry.retiredFromEvaluation)) throw new Error(`El lote "${batch}" está retirado de evaluación`);

  const source = new Map((await readSourceBatch(join(sourceDir, `${batch}.jsonl`))).map((example) => [example.id, example]));

  const seenIds = new Set<string>();
  const seenGroups = new Set<string>();
  for (const entry of file.labels) {
    const example = source.get(entry.id);
    if (!example) throw new Error(`El id ${entry.id} no está en el lote "${batch}"`);
    if (seenIds.has(entry.id)) throw new Error(`El id ${entry.id} está duplicado en las etiquetas`);
    seenIds.add(entry.id);
    if (entry.destination !== null && !destinations.has(entry.destination)) {
      throw new Error(`El destino "${entry.destination}" (id ${entry.id}) no está en la taxonomía reducida`);
    }
    if (entry.destination !== null) {
      if (seenGroups.has(example.groupId)) throw new Error(`Dos correos etiquetados comparten grupo (${entry.id}); solo entra uno por grupo`);
      seenGroups.add(example.groupId);
    }
  }

  const kept = file.labels.filter((entry) => entry.destination !== null).sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  if (!kept.length) throw new Error("No queda ningún correo etiquetado: todos están descartados");

  const outDir = join(options.outRoot, file.name);
  if (await exists(outDir) && !options.force) {
    throw new Error(`${outDir} ya existe. Usa --force para sobrescribirlo`);
  }

  const lines = kept.map((entry) => {
    const example = source.get(entry.id)!;
    return JSON.stringify({ id: example.id, groupId: example.groupId, language: example.language, email: example.email, expectedDestinationId: entry.destination });
  });
  const taxonomyOut = `${JSON.stringify(taxonomy, null, 2)}\n`;
  const openingsOut = `${JSON.stringify([{ batch: file.name, date: file.createdAt, purpose: file.purpose ?? "Conjunto de oro etiquetado a mano", retiredFromEvaluation: false }], null, 2)}\n`;

  const byDestination: Record<string, number> = Object.fromEntries([...destinations].sort().map((id) => [id, 0]));
  const byLanguage: Record<string, number> = {};
  for (const entry of kept) {
    byDestination[entry.destination!] += 1;
    const language = source.get(entry.id)!.language;
    byLanguage[language] = (byLanguage[language] ?? 0) + 1;
  }
  const reviewed = kept.filter((entry) => entry.reviewed === true).length;
  const meta = { name: file.name, sourceBatch: batch, labelsSha256: sha256(labelsRaw), total: kept.length, reviewed, warning: goldWarning(reviewed, kept.length) };

  await mkdir(outDir, { recursive: true });
  await writeFile(join(outDir, `${file.name}.jsonl`), `${lines.join("\n")}\n`);
  await writeFile(join(outDir, "taxonomy.json"), taxonomyOut);
  await writeFile(join(outDir, "openings.json"), openingsOut);
  await writeFile(join(outDir, "gold.json"), `${JSON.stringify(meta, null, 2)}\n`);

  return {
    outDir, name: file.name, total: kept.length, discarded: file.labels.length - kept.length, reviewed,
    byDestination, byLanguage, small: Object.entries(byDestination).filter(([, count]) => count < 5).map(([id]) => id), warning: meta.warning,
  };
}
