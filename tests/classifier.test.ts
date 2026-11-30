import assert from "node:assert/strict";
import { test } from "node:test";
import { createClassifier, type ClassificationRequest } from "../src/classifier/index.ts";

const email = {
  subject: "Un cargo pendiente",
  body: "¿Me envías la factura?",
  attachments: [{ filename: "factura.png", mimeType: "image/png" }],
};
const taxonomy = { destinations: [{ id: "billing", label: "Facturación" }] };
const classified = { abstained: false, destinationId: "billing", confidence: 0.70, rationale: "Consulta de factura" };
const abstained = { abstained: true, destinationId: null, confidence: 0.85, rationale: "Consulta ambigua" };

function fake(...responses: unknown[]) {
  const calls: ClassificationRequest[] = [];
  return {
    calls,
    async decide(request: ClassificationRequest): Promise<unknown> {
      const response = responses[calls.length];
      calls.push(request);
      if (response instanceof Error) throw response;
      return response;
    },
  };
}

test("classifies at the default threshold and sends text separately from instructions", async () => {
  const provider = fake(classified);
  assert.deepEqual(await createClassifier(provider).classify(email, taxonomy), classified);
  assert.equal(provider.calls.length, 1);
  const [request] = provider.calls;
  assert.deepEqual(request.email, { subject: email.subject, body: email.body });
  assert.ok(request.instructions.includes('"id":"billing","label":"Facturación"'));
  assert.ok(!request.instructions.includes(email.body));
  assert.deepEqual(request.schema.oneOf[1]?.properties.destinationId, { enum: ["billing"] });
});

test("abstains below the configured threshold and preserves explicit abstentions", async () => {
  const provider = fake(classified, abstained);
  const classifier = createClassifier(provider, 0.8);
  assert.deepEqual(await classifier.classify(email, taxonomy), {
    abstained: true, destinationId: null, confidence: 0.70, rationale: "La confianza está por debajo del umbral.",
  });
  assert.deepEqual(await classifier.classify(email, taxonomy), abstained);
  assert.equal(provider.calls.length, 2);
  assert.deepEqual(await createClassifier(fake(classified), 0).classify(email, taxonomy), classified);
  for (const threshold of [-1, 2, NaN, Infinity]) {
    assert.throws(() => createClassifier(provider, threshold), RangeError);
  }
});

test("retries once for each kind of invalid response", async () => {
  for (const response of [
    null, [], "not an object", {}, { ...classified, extra: true },
    { ...classified, destinationId: "unknown" }, { ...classified, destinationId: null },
    { ...abstained, destinationId: "billing" }, { ...classified, abstained: "false" },
    { ...classified, rationale: " " }, { ...classified, confidence: "0.9" },
    ...[-0.1, 1.1, NaN, Infinity].map((confidence) => ({ ...classified, confidence })),
  ]) {
    const provider = fake(response, classified);
    assert.deepEqual(await createClassifier(provider).classify(email, taxonomy), classified);
    assert.equal(provider.calls.length, 2);
  }
});

test("abstains after two invalid responses", async () => {
  const provider = fake(null, {});
  assert.deepEqual(await createClassifier(provider).classify(email, taxonomy), {
    abstained: true, destinationId: null, confidence: 0, rationale: "El proveedor devolvió dos decisiones inválidas.",
  });
  assert.equal(provider.calls.length, 2);
});

test("propagates operational errors without retrying", async () => {
  const error = new Error("offline");
  const provider = fake(error, classified);
  await assert.rejects(createClassifier(provider).classify(email, taxonomy), (actual) => actual === error);
  assert.equal(provider.calls.length, 1);
});

test("abstains without a call when both text fields are blank", async () => {
  const provider = fake(classified);
  assert.deepEqual(await createClassifier(provider).classify({ ...email, subject: " ", body: "\n" }, taxonomy), {
    abstained: true, destinationId: null, confidence: 0, rationale: "El correo está en blanco.",
  });
  assert.equal(provider.calls.length, 0);
});
