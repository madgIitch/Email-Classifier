import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import { fileURLToPath } from "node:url";
import type { Decision, Email } from "../src/domain.ts";
import { loadTaxonomy, TaxonomyLoadError } from "../src/taxonomy.ts";

async function temporaryPath(t: TestContext): Promise<string> {
  const directory = await mkdtemp(join(tmpdir(), "email-classifier-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  return join(directory, "taxonomy.json");
}

test("loads the example and picks up a new destination from the file", async (t) => {
  const example = fileURLToPath(new URL("../config/taxonomy.example.json", import.meta.url));
  const { destinations } = await loadTaxonomy(example);
  assert.ok(destinations.length > 0);

  const path = await temporaryPath(t);
  const updated = [...destinations, { id: "purchases", label: "Compras" }];
  await writeFile(path, JSON.stringify({ destinations: updated }));
  assert.deepEqual(await loadTaxonomy(path), { destinations: updated });
});

test("distinguishes file and JSON errors", async (t) => {
  const path = await temporaryPath(t);
  await assert.rejects(loadTaxonomy(path), { code: "READ_ERROR", name: "TaxonomyLoadError" });
  await writeFile(path, "{");
  await assert.rejects(loadTaxonomy(path), { code: "INVALID_JSON", name: "TaxonomyLoadError" });
});

const destination = { id: "billing", label: "Facturación" };

for (const [description, value, field] of [
  ["missing destinations", {}, "destinations"],
  ["empty destinations", { destinations: [] }, "destinations"],
  ["invalid entry", { destinations: [null] }, "destinations[0]"],
  ["duplicate id", { destinations: [destination, destination] }, "destinations[1].id"],
  ["blank id", { destinations: [{ ...destination, id: " " }] }, "destinations[0].id"],
  ["padded id", { destinations: [{ ...destination, id: " billing " }] }, "destinations[0].id"],
  ["blank label", { destinations: [{ ...destination, label: " " }] }, "destinations[0].label"],
] as const) {
  test(`rejects ${description}`, async (t) => {
    const path = await temporaryPath(t);
    await writeFile(path, JSON.stringify(value));
    await assert.rejects(loadTaxonomy(path), (error) =>
      error instanceof TaxonomyLoadError
      && error.code === "INVALID_TAXONOMY"
      && error.message.includes(path)
      && error.message.includes(field));
  });
}

test("accepts empty email fields and both kinds of decision", () => {
  const email: Email = { subject: "", body: "" };
  const classified: Decision = { abstained: false, destinationId: "billing", confidence: 1, rationale: "Factura" };
  const abstained: Decision = { abstained: true, destinationId: null, confidence: 0, rationale: "Sin contenido" };
  assert.equal(email.attachments, undefined);
  assert.equal(classified.destinationId, "billing");
  assert.equal(abstained.destinationId, null);
});
