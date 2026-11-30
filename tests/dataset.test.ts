import assert from "node:assert/strict";
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { loadTaxonomy } from "../src/taxonomy.ts";
import { sha256, verifyChecksum } from "../src/dataset/sources.ts";
import { normalizeTickets } from "../src/dataset/tickets.ts";
import { createDataset, openBatch, prepareDataset } from "../src/dataset/workspace.ts";

const header = "subject,body,queue,language,answer\n";
const csv = (rows: string) => Buffer.from(header + rows);

test("normalizes quoted and multiline email, dropping empty and conflicting groups", () => {
  const result = normalizeTickets(csv(
    '"Invoice, please","Line one\nLine two",Billing,en,hidden\n'
    + '"INVOICE, PLEASE",line one line two,Billing,en,hidden\n'
    + "Access,RESET,Technical Support,en,hidden\n"
    + "access,reset,Billing,en,hidden\n"
    + ",,Billing,en,hidden\n",
  ));
  assert.equal(result.examples.length, 1);
  assert.deepEqual(result.examples[0].email, { subject: "Invoice, please", body: "Line one\nLine two" });
  assert.equal(result.examples[0].expectedDestinationId, "billing");
  assert.deepEqual(result.exclusions, { empty: 1, duplicates: 2, conflictingGroups: 1 });
});

test("rejects missing columns, missing labels and destination collisions", () => {
  assert.throws(() => normalizeTickets(Buffer.from("subject,body\ns,b\n")), /queue/);
  assert.throws(() => normalizeTickets(csv("s,b,,en,a\n")), /queue o language/);
  assert.throws(() => normalizeTickets(csv("s,b,IT Support,en,a\ns2,b,IT-Support,en,a\n")), /colisión/);
});

test("checks source checksums", () => {
  const bytes = Buffer.from("source");
  verifyChecksum(bytes, sha256(bytes), "fixture");
  assert.throws(() => verifyChecksum(bytes, sha256("other"), "fixture"), /fixture: SHA-256/);
});

test("reproduces the split and records opening and retirement without altering it", async (t) => {
  const path = await mkdtemp(join(tmpdir(), "classifier-dataset-"));
  t.after(() => rm(path, { recursive: true, force: true }));
  const contents = csv(Array.from({ length: 50 }, (_, index) => `Subject ${index},Body,Billing,en,hidden\n`).join(""));
  const dataset = createDataset(contents, "test");
  assert.equal(createDataset(contents, "test").manifestText, dataset.manifestText);
  const { batches } = dataset.manifest;
  assert.equal(batches.length, 17);
  assert.equal(batches.reduce((sum, batch) => sum + batch.targetPercent, 0), 100);
  const groups = batches.flatMap((batch) => {
    assert.equal(batch.groups.length, batch.targetPercent / 2);
    assert.deepEqual(JSON.parse(JSON.stringify(batch.counts)), { billing: { en: batch.groups.length } });
    return batch.groups;
  });
  assert.equal(groups.length, 50);
  assert.equal(new Set(groups).size, 50);
  assert.ok(!dataset.manifestText.includes("Subject"));

  await prepareDataset(path, dataset);
  await prepareDataset(path, dataset);
  assert.deepEqual((await readdir(path)).sort(), ["ajuste-1.jsonl", "manifest.json", "openings.json", "taxonomy.json"]);
  assert.deepEqual(await loadTaxonomy(join(path, "taxonomy.json")), dataset.taxonomy);
  const log = async () => JSON.parse(await readFile(join(path, "openings.json"), "utf8"));
  assert.equal((await log()).length, 1);
  await openBatch(path, dataset, "validacion-1", "Primera evaluación");
  await openBatch(path, dataset, "validacion-1", "Inspección de errores", true);
  await assert.rejects(openBatch(path, dataset, "validacion-1", "Medición"), /retiró/);
  assert.match((await log())[2].date, /^\d{4}-\d{2}-\d{2}T/);
  assert.equal((await log())[2].purpose, "Inspección de errores");
  assert.equal((await log())[2].retiredFromEvaluation, true);
  assert.equal(await readFile(join(path, "manifest.json"), "utf8"), dataset.manifestText);
  await assert.rejects(prepareDataset(path, createDataset(contents, "other")), /manifiesto difiere/);
});
