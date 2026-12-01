import assert from "node:assert/strict";
import { createServer, type IncomingMessage, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { test } from "node:test";
import { createClassifier } from "../src/classifier/index.ts";
import { decisionSchema, parseDecision } from "../src/classifier/decision.ts";
import {
  createLocalProvider,
  destinationProbability,
  flattenSchema,
  LocalProviderError,
  parseLocalConfig,
  type LocalMetrics,
} from "../src/classifier/providers/local/index.ts";

const taxonomy = { destinations: [{ id: "billing", label: "Facturación" }] };
const email = { subject: "Cargo", body: "¿Me envías la factura?" };
const decision = { abstained: false, destinationId: "billing", confidence: 0.9, rationale: "Factura" };

interface Seen { url?: string; headers: IncomingMessage["headers"]; body: { model: string; logprobs?: boolean; response_format: { type: string; json_schema: { schema: unknown } }; temperature: number; messages: { content: string }[] } }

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

const completion = (content: string, extra: Record<string, unknown> = {}) => ({
  choices: [{ message: { content }, finish_reason: "stop", ...extra }],
  usage: { prompt_tokens: 12, completion_tokens: 7 },
});

const config = (baseUrl: string, extra: Record<string, unknown> = {}) =>
  parseLocalConfig({ baseUrl, model: "test-model", ...extra });

test("works with createClassifier and sends a structured-output request", async () => {
  const server = await serve(() => ({ json: completion(JSON.stringify(decision)) }));
  try {
    const classifier = createClassifier(createLocalProvider(config(server.baseUrl)));
    assert.deepEqual(await classifier.classify(email, taxonomy), decision);
    const [call] = server.seen;
    assert.equal(call.url, "/v1/chat/completions");
    assert.equal(call.body.model, "test-model");
    assert.equal(call.body.temperature, 0);
    assert.equal(call.body.response_format.type, "json_schema");
    const sent = call.body.response_format.json_schema.schema as { oneOf?: unknown; properties: { destinationId: unknown } };
    assert.equal(sent.oneOf, undefined);
    assert.deepEqual(sent.properties.destinationId, { enum: ["billing", null] });
    assert.equal(call.body.logprobs, undefined);
    assert.deepEqual(JSON.parse(call.body.messages[1].content), email);
  } finally {
    server.close();
  }
});

test("truncates long bodies with a visible mark", async () => {
  const server = await serve(() => ({ json: completion(JSON.stringify(decision)) }));
  try {
    const provider = createLocalProvider(config(server.baseUrl, { maxBodyChars: 10 }));
    await provider.decide({ instructions: "x", email: { subject: "s", body: "a".repeat(50) }, schema: decisionSchema(new Set(["billing"])) });
    const sent = JSON.parse(server.seen[0].body.messages[1].content);
    assert.ok(sent.body.startsWith("a".repeat(10)));
    assert.ok(sent.body.length < 50 && sent.body.includes("truncado"));
  } finally {
    server.close();
  }
});

test("invalid JSON or truncated output is returned as invalid and S3 abstains after two attempts", async () => {
  for (const reply of [completion("no es json"), completion(JSON.stringify(decision), { finish_reason: "length" })]) {
    const server = await serve(() => ({ json: reply }));
    try {
      const result = await createClassifier(createLocalProvider(config(server.baseUrl))).classify(email, taxonomy);
      assert.equal(result.abstained, true);
      assert.equal(server.seen.length, 2);
    } finally {
      server.close();
    }
  }
});

test("a valid response is accepted by parseDecision", async () => {
  const server = await serve(() => ({ json: completion(JSON.stringify(decision)) }));
  try {
    const value = await createLocalProvider(config(server.baseUrl)).decide({ instructions: "x", email, schema: decisionSchema(new Set(["billing"])) });
    assert.deepEqual(parseDecision(value, new Set(["billing"])), decision);
  } finally {
    server.close();
  }
});

test("network errors, timeouts and HTTP errors throw LocalProviderError", async () => {
  const request = { instructions: "x", email, schema: decisionSchema(new Set(["billing"])) };

  const down = await serve(() => ({}));
  const downUrl = down.baseUrl;
  down.close();
  await assert.rejects(createLocalProvider(config(downUrl)).decide(request), LocalProviderError);

  const slow = await serve(() => ({ json: completion("{}"), delayMs: 300 }));
  try {
    await assert.rejects(createLocalProvider(config(slow.baseUrl, { timeoutMs: 50 })).decide(request), /no respondió/);
  } finally {
    slow.close();
  }

  const failing = await serve(({ body }) => (body.model === "test-model" ? { status: 500 } : {}));
  try {
    await assert.rejects(createLocalProvider(config(failing.baseUrl)).decide(request), (error: Error) => error instanceof LocalProviderError && /500/.test(error.message));
  } finally {
    failing.close();
  }

  const missing = await serve(() => ({ status: 404 }));
  try {
    await assert.rejects(createLocalProvider(config(missing.baseUrl)).decide(request), /test-model/);
  } finally {
    missing.close();
  }
});

test("maps logprobs to a joint probability and falls back to declared confidence", () => {
  const content = JSON.stringify({ abstained: false, destinationId: "billing", confidence: 0.5, rationale: "r" });
  const split = (parts: string[]) => parts.map((token, i) => ({ token, logprob: i === 0 ? -5 : Math.log(0.5) }));
  const cut = content.indexOf("billing");
  const tokens = [
    { token: content.slice(0, cut), logprob: -5 },
    { token: "bill", logprob: Math.log(0.5) },
    { token: "ing", logprob: Math.log(0.5) },
    { token: content.slice(cut + 7), logprob: -5 },
  ];
  assert.ok(Math.abs(destinationProbability(content, tokens, "billing")! - 0.25) < 1e-9);
  assert.equal(destinationProbability(content, split(["otro texto"]), "billing"), undefined);
  assert.equal(destinationProbability(content, [{ token: content, logprob: -1 }], "missing"), undefined);
});

test("useLogprobs replaces confidence and reports it in metrics; missing logprobs fall back", async () => {
  const content = JSON.stringify(decision);
  const cut = content.indexOf("billing");
  const logprobs = {
    content: [
      { token: content.slice(0, cut), logprob: -3 },
      { token: "billing", logprob: Math.log(0.8) },
      { token: content.slice(cut + 7), logprob: -3 },
    ],
  };
  const metrics: LocalMetrics[] = [];
  const request = { instructions: "x", email, schema: decisionSchema(new Set(["billing"])) };

  const withLogprobs = await serve(() => ({ json: completion(content, { logprobs }) }));
  try {
    const provider = createLocalProvider(config(withLogprobs.baseUrl, { useLogprobs: true }), { onMetrics: (m) => metrics.push(m) });
    const value = (await provider.decide(request)) as { confidence: number };
    assert.ok(Math.abs(value.confidence - 0.8) < 1e-9);
    assert.equal(withLogprobs.seen[0].body.logprobs, true);
    assert.equal(metrics[0].confidenceSource, "logprobs");
  } finally {
    withLogprobs.close();
  }

  const without = await serve(() => ({ json: completion(content) }));
  try {
    const provider = createLocalProvider(config(without.baseUrl, { useLogprobs: true }), { onMetrics: (m) => metrics.push(m) });
    const value = (await provider.decide(request)) as { confidence: number };
    assert.equal(value.confidence, 0.9);
    assert.equal(metrics[1].confidenceSource, "declared");
  } finally {
    without.close();
  }
});

test("onMetrics reports latency, tokens, model and confidence source", async () => {
  const metrics: LocalMetrics[] = [];
  const server = await serve(() => ({ json: completion(JSON.stringify(decision)) }));
  try {
    await createLocalProvider(config(server.baseUrl), { onMetrics: (m) => metrics.push(m) }).decide({ instructions: "x", email, schema: decisionSchema(new Set(["billing"])) });
    assert.equal(metrics.length, 1);
    assert.ok(metrics[0].latencyMs >= 0);
    assert.deepEqual({ ...metrics[0], latencyMs: 0 }, { latencyMs: 0, inputTokens: 12, outputTokens: 7, model: "test-model", confidenceSource: "declared" });
  } finally {
    server.close();
  }
});

test("the API key is sent in Authorization and never leaks into errors or metrics", async () => {
  const secret = "sk-secret-123";
  const env = { LOCAL_KEY: secret };
  const metrics: LocalMetrics[] = [];
  const request = { instructions: "x", email, schema: decisionSchema(new Set(["billing"])) };

  const ok = await serve(() => ({ json: completion(JSON.stringify(decision)) }));
  try {
    await createLocalProvider(config(ok.baseUrl, { apiKeyEnv: "LOCAL_KEY" }), { env, onMetrics: (m) => metrics.push(m) }).decide(request);
    assert.equal(ok.seen[0].headers.authorization, `Bearer ${secret}`);
    assert.ok(!JSON.stringify(metrics).includes(secret));
  } finally {
    ok.close();
  }

  const bad = await serve(() => ({ status: 401 }));
  try {
    await assert.rejects(createLocalProvider(config(bad.baseUrl, { apiKeyEnv: "LOCAL_KEY" }), { env }).decide(request), (error: Error) => {
      return !JSON.stringify([error.message, error.cause?.toString(), error.stack]).includes(secret);
    });
  } finally {
    bad.close();
  }

  const none = await serve(() => ({ json: completion(JSON.stringify(decision)) }));
  try {
    await createLocalProvider(config(none.baseUrl)).decide(request);
    assert.equal(none.seen[0].headers.authorization, undefined);
  } finally {
    none.close();
  }
});

test("parseLocalConfig applies defaults and rejects invalid values", () => {
  const parsed = parseLocalConfig({ model: "m" });
  assert.equal(parsed.baseUrl, "http://localhost:11434");
  assert.equal(parsed.useLogprobs, false);
  assert.equal(parsed.maxBodyChars, 8000);
  assert.throws(() => parseLocalConfig({}), /model/);
  assert.throws(() => parseLocalConfig({ model: "m", baseUrl: "ftp://x" }), /baseUrl/);
  assert.throws(() => parseLocalConfig({ model: "m", timeoutMs: 0 }), RangeError);
  assert.throws(() => parseLocalConfig([]), TypeError);
});

test("flattenSchema sustituye oneOf por un enum de bandejas más null y conserva el resto", () => {
  const flat = flattenSchema(decisionSchema(new Set(["a", "b"]))) as { oneOf?: unknown; required: string[]; properties: Record<string, unknown> };
  assert.equal(flat.oneOf, undefined);
  assert.deepEqual(flat.properties.destinationId, { enum: ["a", "b", null] });
  assert.deepEqual(flat.required, ["abstained", "destinationId", "confidence", "rationale"]);
  assert.deepEqual(flattenSchema(decisionSchema(new Set())).properties, { ...flat.properties, destinationId: { enum: [null] } });
});
