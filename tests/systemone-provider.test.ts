import assert from "node:assert/strict";
import { createServer, type IncomingMessage, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { test } from "node:test";
import { createClassifier } from "../src/classifier/index.ts";
import {
  ABSTAIN_ID,
  createSystemOneProvider,
  parseSystemOneConfig,
  SystemOneProviderError,
  type SystemOneMetrics,
} from "../src/classifier/providers/systemone/index.ts";

const taxonomy = {
  destinations: [
    { id: "billing", label: "Facturación" },
    { id: "soporte técnico", label: "Errores" },
  ],
};
const email = { subject: "Cargo", body: "¿Me envías la factura?" };

interface Seen { url?: string; headers: IncomingMessage["headers"]; body: { model: string; state: string; questions: { route: { type: string; criteria: Record<string, string> } } } }

async function serve(reply: (seen: Seen) => { status?: number; json?: unknown; delayMs?: number }) {
  const seen: Seen[] = [];
  const server: Server = createServer((req, res) => {
    let raw = "";
    req.on("data", (chunk) => (raw += chunk));
    req.on("end", () => {
      const entry = { url: req.url, headers: req.headers, body: JSON.parse(raw) };
      seen.push(entry);
      const { status = 200, json, delayMs = 0 } = reply(entry);
      setTimeout(() => {
        res.writeHead(status, { "content-type": "application/json" });
        res.end(JSON.stringify(json ?? {}));
      }, delayMs);
    });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  return { seen, baseUrl, close: () => { server.closeAllConnections(); server.close(); } };
}

const answer = (probabilities: Record<string, number>, choice: string, confidence = 0.5) => ({
  model: "test-model",
  answers: { route: { type: "choice", choice, probabilities, confidence } },
  usage: { input_tokens: 30, output_tokens: 0 },
});

const config = (baseUrl: string, extra: Record<string, unknown> = {}) => parseSystemOneConfig({ baseUrl, model: "test-model", ...extra });

test("works with createClassifier and sends a systemone choice request", async () => {
  const server = await serve(() => ({ json: answer({ billing: 0.8, "soporte técnico": 0.15, [ABSTAIN_ID]: 0.05 }, "billing", 0.7) }));
  try {
    const classifier = createClassifier(createSystemOneProvider(config(server.baseUrl)));
    const decision = await classifier.classify(email, taxonomy);
    assert.deepEqual({ ...decision, rationale: undefined }, { abstained: false, destinationId: "billing", confidence: 0.8, rationale: undefined });
    assert.match(decision.rationale, /billing/);
    const [call] = server.seen;
    assert.equal(call.url, "/v1/systemone");
    assert.equal(call.body.model, "test-model");
    assert.equal(call.body.state, "Subject: Cargo\nBody: ¿Me envías la factura?");
    assert.equal(call.body.questions.route.type, "choice");
    assert.deepEqual(Object.keys(call.body.questions.route.criteria), ["billing", "soporte técnico", ABSTAIN_ID]);
    assert.equal(call.body.questions.route.criteria.billing, "Facturación");
  } finally {
    server.close();
  }
});

test("uses the probability of the chosen option, not the server confidence", async () => {
  const server = await serve(() => ({ json: answer({ billing: 0.83, "soporte técnico": 0.12, [ABSTAIN_ID]: 0.05 }, "billing", 0.1) }));
  const metrics: SystemOneMetrics[] = [];
  try {
    const provider = createSystemOneProvider(config(server.baseUrl), { onMetrics: (m) => metrics.push(m) });
    const classifier = createClassifier(provider, 0.7);
    assert.equal((await classifier.classify(email, taxonomy)).confidence, 0.83);
    assert.equal(metrics.length, 1);
    assert.equal(metrics[0].serverConfidence, 0.1);
    assert.equal(metrics[0].model, "test-model");
    assert.equal(metrics[0].inputTokens, 30);
    assert.equal(metrics[0].outputTokens, 0);
    assert.ok(Number.isFinite(metrics[0].latencyMs) && metrics[0].latencyMs >= 0);
    assert.equal(JSON.stringify(metrics).includes("factura"), false);
  } finally {
    server.close();
  }
});

test("choosing the reserved option abstains; without abstainOption it is not sent", async () => {
  const server = await serve(() => ({ json: answer({ billing: 0.1, "soporte técnico": 0.1, [ABSTAIN_ID]: 0.8 }, ABSTAIN_ID) }));
  try {
    const decision = await createClassifier(createSystemOneProvider(config(server.baseUrl))).classify(email, taxonomy);
    assert.equal(decision.abstained, true);
    assert.equal(decision.destinationId, null);
  } finally {
    server.close();
  }

  const plain = await serve(() => ({ json: answer({ billing: 0.6, "soporte técnico": 0.4 }, "billing") }));
  try {
    await createClassifier(createSystemOneProvider(config(plain.baseUrl, { abstainOption: false }))).classify(email, taxonomy);
    assert.deepEqual(Object.keys(plain.seen[0].body.questions.route.criteria), ["billing", "soporte técnico"]);
  } finally {
    plain.close();
  }
});

test("below the threshold S3 abstains", async () => {
  const server = await serve(() => ({ json: answer({ billing: 0.5, "soporte técnico": 0.45, [ABSTAIN_ID]: 0.05 }, "billing") }));
  try {
    const decision = await createClassifier(createSystemOneProvider(config(server.baseUrl)), 0.7).classify(email, taxonomy);
    assert.equal(decision.abstained, true);
    assert.equal(decision.confidence, 0.5);
  } finally {
    server.close();
  }
});

test("rejects a taxonomy that uses the reserved id", async () => {
  const provider = createSystemOneProvider(config("http://127.0.0.1:1"));
  await assert.rejects(
    createClassifier(provider).classify(email, { destinations: [{ id: ABSTAIN_ID, label: "x" }] }),
    SystemOneProviderError,
  );
  // Con abstainOption apagado el id no colisiona y no se rechaza antes de llamar.
  const server = await serve(() => ({ json: answer({ [ABSTAIN_ID]: 1 }, ABSTAIN_ID) }));
  try {
    const off = createSystemOneProvider(config(server.baseUrl, { abstainOption: false }));
    const decision = await createClassifier(off).classify(email, { destinations: [{ id: ABSTAIN_ID, label: "x" }] });
    assert.equal(decision.destinationId, ABSTAIN_ID);
  } finally {
    server.close();
  }
});

test("truncates a long body with a mark", async () => {
  const server = await serve(() => ({ json: answer({ billing: 1, "soporte técnico": 0, [ABSTAIN_ID]: 0 }, "billing") }));
  try {
    await createClassifier(createSystemOneProvider(config(server.baseUrl, { maxBodyChars: 10 }))).classify({ subject: "s", body: "x".repeat(50) }, taxonomy);
    assert.equal(server.seen[0].body.state, `Subject: s\nBody: ${"x".repeat(10)}\n[…cuerpo truncado]`);
  } finally {
    server.close();
  }
});

test("no destinations: the server is not called", async () => {
  const server = await serve(() => ({ json: {} }));
  try {
    const provider = createSystemOneProvider(config(server.baseUrl));
    const request = { instructions: "", email, schema: { oneOf: [] } } as never;
    assert.equal(await provider.decide(request), undefined);
    assert.equal(server.seen.length, 0);
  } finally {
    server.close();
  }
});

test("falls back to the schema ids when destinations is missing", async () => {
  const server = await serve(() => ({ json: answer({ a: 0.9, [ABSTAIN_ID]: 0.1 }, "a") }));
  try {
    const schema = { oneOf: [{}, { properties: { destinationId: { enum: ["a"] } } }] };
    const result = await createSystemOneProvider(config(server.baseUrl)).decide({ instructions: "", email, schema } as never);
    assert.equal((result as { destinationId: string }).destinationId, "a");
    assert.deepEqual(server.seen[0].body.questions.route.criteria.a, "a");
  } finally {
    server.close();
  }
});

test("invalid answers are returned as undefined and S3 abstains after two attempts", async () => {
  const bad: unknown[] = [
    {},
    { answers: {} },
    answer({ billing: 0.9, "soporte técnico": 0.05, [ABSTAIN_ID]: 0.05 }, "otra"),
    answer({ billing: 0.5, "soporte técnico": 0.2, [ABSTAIN_ID]: 0.1 }, "billing"),
    answer({ billing: 1.2, "soporte técnico": -0.2, [ABSTAIN_ID]: 0 }, "billing"),
    answer({ billing: 0.9, "soporte técnico": 0.1 }, "billing"),
    answer({ billing: "0.9", "soporte técnico": 0.05, [ABSTAIN_ID]: 0.05 } as never, "billing"),
    { answers: { route: { choice: "billing", probabilities: null } } },
  ];
  for (const json of bad) {
    const server = await serve(() => ({ json }));
    try {
      const provider = createSystemOneProvider(config(server.baseUrl));
      assert.equal(await provider.decide({ instructions: "", email, schema: {}, destinations: taxonomy.destinations } as never), undefined);
      const decision = await createClassifier(provider).classify(email, taxonomy);
      assert.equal(decision.abstained, true);
      assert.equal(server.seen.length, 3);
    } finally {
      server.close();
    }
  }
});

test("operational failures throw SystemOneProviderError", async () => {
  const notFound = await serve(() => ({ status: 404, json: { error: "model 'x' not found" } }));
  try {
    const provider = createSystemOneProvider(config(notFound.baseUrl, { model: "missing:1b" }));
    await assert.rejects(createClassifier(provider).classify(email, taxonomy), (error: Error) => {
      assert.ok(error instanceof SystemOneProviderError);
      assert.match(error.message, /missing:1b/);
      assert.match(error.message, /404/);
      return true;
    });
    assert.equal(notFound.seen.length, 1);
  } finally {
    notFound.close();
  }

  const failing = await serve(() => ({ status: 500 }));
  try {
    await assert.rejects(createClassifier(createSystemOneProvider(config(failing.baseUrl))).classify(email, taxonomy), /HTTP 500/);
  } finally {
    failing.close();
  }

  const slow = await serve(() => ({ json: {}, delayMs: 300 }));
  try {
    await assert.rejects(createClassifier(createSystemOneProvider(config(slow.baseUrl, { timeoutMs: 50 }))).classify(email, taxonomy), /no respondió en 50 ms/);
  } finally {
    slow.close();
  }

  await assert.rejects(createClassifier(createSystemOneProvider(config("http://127.0.0.1:1"))).classify(email, taxonomy), SystemOneProviderError);

  const notJson = await serve(() => ({}));
  notJson.close();
  const html = createServer((_req, res) => res.end("<html>"));
  await new Promise<void>((resolve) => html.listen(0, "127.0.0.1", resolve));
  try {
    const baseUrl = `http://127.0.0.1:${(html.address() as AddressInfo).port}`;
    await assert.rejects(createClassifier(createSystemOneProvider(config(baseUrl))).classify(email, taxonomy), /no es JSON/);
  } finally {
    html.closeAllConnections();
    html.close();
  }
});

test("the API key goes in Authorization and never leaks", async () => {
  const secret = "s3cr3t-key";
  const env = { MY_KEY: secret };
  const ok = await serve(() => ({ json: answer({ billing: 1, "soporte técnico": 0, [ABSTAIN_ID]: 0 }, "billing") }));
  const metrics: SystemOneMetrics[] = [];
  try {
    const provider = createSystemOneProvider(config(ok.baseUrl, { apiKeyEnv: "MY_KEY" }), { env, onMetrics: (m) => metrics.push(m) });
    await createClassifier(provider).classify(email, taxonomy);
    assert.equal(ok.seen[0].headers.authorization, `Bearer ${secret}`);
    assert.equal(JSON.stringify(metrics).includes(secret), false);
  } finally {
    ok.close();
  }

  const failing = await serve(() => ({ status: 401, json: { error: `bad key ${secret}` } }));
  try {
    const provider = createSystemOneProvider(config(failing.baseUrl, { apiKeyEnv: "MY_KEY" }), { env });
    await assert.rejects(createClassifier(provider).classify(email, taxonomy), (error: Error) => {
      assert.equal(error.message.includes(secret), false);
      assert.match(error.message, /HTTP 401/);
      return true;
    });
  } finally {
    failing.close();
  }

  const failFetch = (async () => { throw new Error(`connect failed with ${secret}`); }) as unknown as typeof fetch;
  const provider = createSystemOneProvider(config("http://x.invalid", { apiKeyEnv: "MY_KEY" }), { env, fetch: failFetch });
  await assert.rejects(createClassifier(provider).classify(email, taxonomy), (error: Error) => {
    assert.equal(error.message.includes(secret), false);
    assert.equal(String((error.cause as Error | undefined)?.message).includes(secret), false);
    return true;
  });
});

test("parseSystemOneConfig applies defaults and rejects invalid values", () => {
  assert.deepEqual(parseSystemOneConfig({ model: "m" }), {
    baseUrl: "http://localhost:11434",
    model: "m",
    timeoutMs: 60000,
    maxBodyChars: 8000,
    abstainOption: true,
    apiKeyEnv: undefined,
    quantization: undefined,
  });
  assert.throws(() => parseSystemOneConfig({}), TypeError);
  assert.throws(() => parseSystemOneConfig({ model: "m", baseUrl: "ftp://x" }), TypeError);
  assert.throws(() => parseSystemOneConfig({ model: "m", timeoutMs: 0 }), RangeError);
  assert.throws(() => parseSystemOneConfig({ model: "m", maxBodyChars: 1.5 }), RangeError);
  assert.throws(() => parseSystemOneConfig({ model: "m", abstainOption: "yes" }), TypeError);
  assert.throws(() => parseSystemOneConfig([]), TypeError);
});
