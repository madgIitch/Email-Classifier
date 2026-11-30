import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

const revision = "ddf1c81a5475992c4fa6752bf1e8b4e31f07bbeb";
const ticketsBase = `https://huggingface.co/datasets/Tobi-Bueck/customer-support-tickets/resolve/${revision}`;
const enronBase = "https://bebop.berkeley.edu/enron";
const ticketsFile = "aa_dataset-tickets-multi-lang-5-2-50-version.csv";
export const ticketsSource = {
  path: `tobi-bueck/${ticketsFile}`,
  url: `${ticketsBase}/${ticketsFile}`,
  sha256: "f187c090e59581c2bbf3aa1377c8db4dd647464ecf2ae51bf8966e42e0ed6bc0",
};

export const sources = [
  ticketsSource,
  {
    path: "enron-berkeley/enron_with_categories.tar.gz",
    url: `${enronBase}/enron_with_categories.tar.gz`,
    sha256: "08625500ab4c032f99acfc1f8eed125b2cd5e9c4280c7ce2d7ce0bd28a190625",
  },
  {
    path: "enron-berkeley/enron_categories.txt",
    url: `${enronBase}/enron_categories.txt`,
    sha256: "55ed4182b82c7495e9b2a283cf812f6c1f3792de6bd09902d5361bf2472fe975",
  },
];

export function sha256(value: string | Buffer): string {
  return createHash("sha256").update(value).digest("hex");
}

export function verifyChecksum(value: Buffer, expected: string, label: string): void {
  const actual = sha256(value);
  if (actual !== expected) {
    throw new Error(`${label}: SHA-256 esperado ${expected}, obtenido ${actual}`);
  }
}

export function isMissing(error: unknown): boolean {
  return error instanceof Error && "code" in error && error.code === "ENOENT";
}

export async function writeAtomic(path: string, value: string | Buffer): Promise<void> {
  const temporary = `${path}.${randomUUID()}.tmp`;
  try {
    await writeFile(temporary, value, { flag: "wx" });
    await rename(temporary, path);
  } finally {
    await rm(temporary, { force: true });
  }
}

export async function readSource(root: string, source: typeof ticketsSource, download = false): Promise<Buffer> {
  const path = join(root, source.path);
  let bytes: Buffer;
  try {
    bytes = await readFile(path);
  } catch (error) {
    if (!isMissing(error) || !download) throw error;
    const response = await fetch(source.url, { signal: AbortSignal.timeout(120_000) });
    if (!response.ok) throw new Error(`${source.url}: HTTP ${response.status}`);
    bytes = Buffer.from(await response.arrayBuffer());
    verifyChecksum(bytes, source.sha256, source.url);
    await mkdir(dirname(path), { recursive: true });
    await writeAtomic(path, bytes);
    return bytes;
  }

  verifyChecksum(bytes, source.sha256, path);
  return bytes;
}
