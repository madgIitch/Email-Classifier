import { readFile } from "node:fs/promises";
import type { ClassificationProvider, ClassificationRequest } from "../../index.ts";

export interface LocalProviderConfig {
  baseUrl: string;
  model: string;
  timeoutMs: number;
  temperature: number;
  useLogprobs: boolean;
  maxBodyChars: number;
  /** Nombre de la variable de entorno con la clave, si el runtime la exige. */
  apiKeyEnv?: string;
  /** Solo informativo: cuantización del modelo servido. */
  quantization?: string;
}

export type ConfidenceSource = "declared" | "logprobs";

export interface LocalMetrics {
  latencyMs: number;
  inputTokens?: number;
  outputTokens?: number;
  model: string;
  confidenceSource: ConfidenceSource;
}

export interface LocalProviderOptions {
  onMetrics?: (metrics: LocalMetrics) => void;
  fetch?: typeof fetch;
  env?: Record<string, string | undefined>;
}

export class LocalProviderError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "LocalProviderError";
  }
}

export const defaultLocalConfig = {
  baseUrl: "http://localhost:11434",
  timeoutMs: 60_000,
  temperature: 0,
  useLogprobs: false,
  maxBodyChars: 8000,
} as const;

const TRUNCATION_MARK = "\n[…cuerpo truncado]";

export function parseLocalConfig(value: unknown): LocalProviderConfig {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new TypeError("La configuración local debe ser un objeto JSON");
  }
  const raw = { ...defaultLocalConfig, ...value } as Record<string, unknown>;
  const { baseUrl, model, timeoutMs, temperature, useLogprobs, maxBodyChars, apiKeyEnv, quantization } = raw;
  if (typeof baseUrl !== "string" || !/^https?:\/\//.test(baseUrl)) throw new TypeError("baseUrl debe ser una URL http(s)");
  if (typeof model !== "string" || !model.trim()) throw new TypeError("model es obligatorio");
  if (typeof timeoutMs !== "number" || !(timeoutMs > 0)) throw new RangeError("timeoutMs debe ser positivo");
  if (typeof temperature !== "number" || !Number.isFinite(temperature) || temperature < 0) throw new RangeError("temperature debe ser >= 0");
  if (typeof useLogprobs !== "boolean") throw new TypeError("useLogprobs debe ser booleano");
  if (!Number.isInteger(maxBodyChars) || (maxBodyChars as number) < 1) throw new RangeError("maxBodyChars debe ser un entero positivo");
  if (apiKeyEnv !== undefined && typeof apiKeyEnv !== "string") throw new TypeError("apiKeyEnv debe ser texto");
  if (quantization !== undefined && typeof quantization !== "string") throw new TypeError("quantization debe ser texto");
  return { baseUrl, model, timeoutMs, temperature, useLogprobs, maxBodyChars: maxBodyChars as number, apiKeyEnv, quantization };
}

export async function loadLocalConfig(path: string): Promise<LocalProviderConfig> {
  return parseLocalConfig(JSON.parse(await readFile(path, "utf8")));
}

interface TokenLogprob {
  token: string;
  logprob: number;
}

/** Probabilidad conjunta de los tokens que forman el valor de `destinationId`. */
export function destinationProbability(content: string, tokens: TokenLogprob[], destinationId: string): number | undefined {
  const text = tokens.map(({ token }) => token).join("");
  if (text !== content) return;
  const key = text.indexOf('"destinationId"');
  if (key < 0) return;
  const start = text.indexOf(JSON.stringify(destinationId), key + 15) + 1;
  if (start < 1) return;
  const end = start + destinationId.length;

  let offset = 0;
  let sum = 0;
  let seen = false;
  for (const { token, logprob } of tokens) {
    const tokenEnd = offset + token.length;
    if (offset < end && tokenEnd > start) {
      if (!Number.isFinite(logprob)) return;
      sum += logprob;
      seen = true;
    }
    offset = tokenEnd;
  }
  return seen ? Math.min(1, Math.exp(sum)) : undefined;
}

interface CompletionResponse {
  choices?: {
    message?: { content?: unknown };
    finish_reason?: string;
    logprobs?: { content?: unknown };
  }[];
  usage?: { prompt_tokens?: number; completion_tokens?: number };
}

/**
 * Ollama (y runtimes con gramáticas GBNF) no aplican `oneOf` ni `type: [..., "null"]`: devuelven solo
 * `destinationId` o inventan valores. Se aplana a un `enum` de bandejas más `null`; `parseDecision`
 * sigue validando después la coherencia entre `abstained` y `destinationId`.
 */
export function flattenSchema(schema: ClassificationRequest["schema"]): Record<string, unknown> {
  const { oneOf, properties, ...rest } = schema as unknown as {
    oneOf?: { properties?: { destinationId?: { enum?: unknown[] } } }[];
    properties: Record<string, unknown>;
  };
  const ids = (oneOf ?? []).flatMap((branch) => branch.properties?.destinationId?.enum ?? []);
  return { ...rest, properties: { ...properties, destinationId: { enum: [...ids, null] } } };
}

export function createLocalProvider(config: LocalProviderConfig, options: LocalProviderOptions = {}): ClassificationProvider {
  const doFetch = options.fetch ?? fetch;
  const env = options.env ?? process.env;
  const url = `${config.baseUrl.replace(/\/+$/, "")}/v1/chat/completions`;

  return {
    async decide({ instructions, email, schema }: ClassificationRequest): Promise<unknown> {
      const body = email.body.length > config.maxBodyChars ? email.body.slice(0, config.maxBodyChars) + TRUNCATION_MARK : email.body;
      const headers: Record<string, string> = { "content-type": "application/json" };
      const apiKey = config.apiKeyEnv ? env[config.apiKeyEnv] : undefined;
      if (apiKey) headers.authorization = `Bearer ${apiKey}`;
      const redact = (text: string) => (apiKey ? text.split(apiKey).join("[redacted]") : text);

      const payload = {
        model: config.model,
        temperature: config.temperature,
        stream: false,
        messages: [
          { role: "system", content: instructions },
          { role: "user", content: JSON.stringify({ subject: email.subject, body }) },
        ],
        response_format: { type: "json_schema", json_schema: { name: "decision", strict: true, schema: flattenSchema(schema) } },
        ...(config.useLogprobs ? { logprobs: true } : {}),
      };

      const started = performance.now();
      let response: Response;
      try {
        response = await doFetch(url, {
          method: "POST",
          headers,
          body: JSON.stringify(payload),
          signal: AbortSignal.timeout(config.timeoutMs),
        });
      } catch (cause) {
        const timedOut = cause instanceof Error && (cause.name === "TimeoutError" || cause.name === "AbortError");
        const detail = redact(cause instanceof Error ? cause.message : String(cause));
        throw new LocalProviderError(
          timedOut ? `El runtime local no respondió en ${config.timeoutMs} ms` : `No se pudo contactar con el runtime local (${detail})`,
          { cause: cause instanceof Error ? new Error(detail) : undefined },
        );
      }

      if (!response.ok) {
        throw new LocalProviderError(
          response.status === 404
            ? `El runtime local no tiene el modelo "${config.model}" (HTTP 404)`
            : `El runtime local respondió HTTP ${response.status}`,
        );
      }

      let data: CompletionResponse;
      try {
        data = (await response.json()) as CompletionResponse;
      } catch (cause) {
        throw new LocalProviderError("El runtime local devolvió una respuesta que no es JSON", { cause });
      }
      const latencyMs = Math.round(performance.now() - started);

      const choice = data?.choices?.[0];
      const content: unknown = choice?.message?.content;
      let value: unknown;
      if (choice?.finish_reason !== "length" && typeof content === "string") {
        try {
          value = JSON.parse(content);
        } catch {
          value = undefined;
        }
      }

      let confidenceSource: ConfidenceSource = "declared";
      if (config.useLogprobs && typeof content === "string" && value && typeof value === "object") {
        const decision = value as { destinationId?: unknown; confidence?: unknown };
        const tokens: unknown = choice?.logprobs?.content;
        if (typeof decision.destinationId === "string" && Array.isArray(tokens)) {
          const probability = destinationProbability(content, tokens as TokenLogprob[], decision.destinationId);
          if (probability !== undefined) {
            decision.confidence = probability;
            confidenceSource = "logprobs";
          }
        }
      }

      options.onMetrics?.({
        latencyMs,
        inputTokens: data?.usage?.prompt_tokens,
        outputTokens: data?.usage?.completion_tokens,
        model: config.model,
        confidenceSource,
      });
      return value;
    },
  };
}
