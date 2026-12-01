import { readFile } from "node:fs/promises";
import type { ClassificationProvider, ClassificationRequest } from "../../index.ts";

export interface SystemOneProviderConfig {
  baseUrl: string;
  model: string;
  timeoutMs: number;
  maxBodyChars: number;
  /** Añade la opción reservada `__none__` para que el modelo pueda abstenerse. */
  abstainOption: boolean;
  /** Nombre de la variable de entorno con la clave, si el runtime la exige. */
  apiKeyEnv?: string;
  /** Solo informativo: cuantización del modelo servido. */
  quantization?: string;
}

export interface SystemOneMetrics {
  latencyMs: number;
  inputTokens?: number;
  outputTokens?: number;
  model: string;
  /** `confidence` del servidor (probabilidad normalizada por azar). No es la usada como confianza. */
  serverConfidence?: number;
}

export interface SystemOneProviderOptions {
  onMetrics?: (metrics: SystemOneMetrics) => void;
  fetch?: typeof fetch;
  env?: Record<string, string | undefined>;
}

export class SystemOneProviderError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "SystemOneProviderError";
  }
}

export const ABSTAIN_ID = "__none__";
const ABSTAIN_LABEL = "Ninguna de las anteriores: el correo no encaja en ninguna bandeja";
const QUESTION = "¿Qué equipo debe atender este correo?";
const TRUNCATION_MARK = "\n[…cuerpo truncado]";
const SUM_TOLERANCE = 1e-3;

export const defaultSystemOneConfig = {
  baseUrl: "http://localhost:11434",
  timeoutMs: 60_000,
  maxBodyChars: 8000,
  abstainOption: true,
} as const;

export function parseSystemOneConfig(value: unknown): SystemOneProviderConfig {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new TypeError("La configuración de systemone debe ser un objeto JSON");
  }
  const raw = { ...defaultSystemOneConfig, ...value } as Record<string, unknown>;
  const { baseUrl, model, timeoutMs, maxBodyChars, abstainOption, apiKeyEnv, quantization } = raw;
  if (typeof baseUrl !== "string" || !/^https?:\/\//.test(baseUrl)) throw new TypeError("baseUrl debe ser una URL http(s)");
  if (typeof model !== "string" || !model.trim()) throw new TypeError("model es obligatorio");
  if (typeof timeoutMs !== "number" || !(timeoutMs > 0)) throw new RangeError("timeoutMs debe ser positivo");
  if (!Number.isInteger(maxBodyChars) || (maxBodyChars as number) < 1) throw new RangeError("maxBodyChars debe ser un entero positivo");
  if (typeof abstainOption !== "boolean") throw new TypeError("abstainOption debe ser booleano");
  if (apiKeyEnv !== undefined && typeof apiKeyEnv !== "string") throw new TypeError("apiKeyEnv debe ser texto");
  if (quantization !== undefined && typeof quantization !== "string") throw new TypeError("quantization debe ser texto");
  return { baseUrl, model, timeoutMs, maxBodyChars: maxBodyChars as number, abstainOption, apiKeyEnv, quantization };
}

export async function loadSystemOneConfig(path: string): Promise<SystemOneProviderConfig> {
  return parseSystemOneConfig(JSON.parse(await readFile(path, "utf8")));
}

interface RouteAnswer {
  choice?: unknown;
  probabilities?: unknown;
  confidence?: unknown;
}

interface SystemOneResponse {
  answers?: { route?: RouteAnswer };
  usage?: { input_tokens?: number; output_tokens?: number };
}

/** Bandejas permitidas: del campo `destinations` o, si falta, de los ids del esquema (etiqueta = id). */
function destinationsOf({ destinations, schema }: ClassificationRequest): { id: string; label: string }[] {
  if (destinations) return destinations;
  const branches = (schema as unknown as { oneOf?: { properties?: { destinationId?: { enum?: string[] } } }[] }).oneOf ?? [];
  return branches.flatMap((branch) => branch.properties?.destinationId?.enum ?? []).map((id) => ({ id, label: id }));
}

/** Valida la respuesta y devuelve la elección con su probabilidad, o undefined si no es válida. */
function readChoice(route: RouteAnswer | undefined, options: Set<string>): { choice: string; probability: number } | undefined {
  if (!route || typeof route.choice !== "string" || !options.has(route.choice)) return;
  const { probabilities } = route;
  if (typeof probabilities !== "object" || probabilities === null || Array.isArray(probabilities)) return;
  const entries = Object.entries(probabilities as Record<string, unknown>);
  if (entries.length !== options.size) return;
  let sum = 0;
  for (const [id, p] of entries) {
    if (!options.has(id) || typeof p !== "number" || !Number.isFinite(p) || p < 0 || p > 1) return;
    sum += p;
  }
  if (Math.abs(sum - 1) > SUM_TOLERANCE) return;
  return { choice: route.choice, probability: (probabilities as Record<string, number>)[route.choice] };
}

export function createSystemOneProvider(config: SystemOneProviderConfig, options: SystemOneProviderOptions = {}): ClassificationProvider {
  const doFetch = options.fetch ?? fetch;
  const env = options.env ?? process.env;
  const url = `${config.baseUrl.replace(/\/+$/, "")}/v1/systemone`;

  return {
    async decide(request: ClassificationRequest): Promise<unknown> {
      const destinations = destinationsOf(request);
      if (!destinations.length) return;
      if (config.abstainOption && destinations.some(({ id }) => id === ABSTAIN_ID)) {
        throw new SystemOneProviderError(`El id de bandeja "${ABSTAIN_ID}" está reservado para la abstención`);
      }

      const { email } = request;
      const body = email.body.length > config.maxBodyChars ? email.body.slice(0, config.maxBodyChars) + TRUNCATION_MARK : email.body;
      const criteria: Record<string, string> = Object.fromEntries(destinations.map(({ id, label }) => [id, label]));
      if (config.abstainOption) criteria[ABSTAIN_ID] = ABSTAIN_LABEL;
      const optionIds = new Set(Object.keys(criteria));

      const headers: Record<string, string> = { "content-type": "application/json" };
      const apiKey = config.apiKeyEnv ? env[config.apiKeyEnv] : undefined;
      if (apiKey) headers.authorization = `Bearer ${apiKey}`;
      const redact = (text: string) => (apiKey ? text.split(apiKey).join("[redacted]") : text);

      const payload = {
        model: config.model,
        state: `Subject: ${email.subject}\nBody: ${body}`,
        questions: { route: { type: "choice", instructions: QUESTION, criteria } },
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
        throw new SystemOneProviderError(
          timedOut ? `El servidor systemone no respondió en ${config.timeoutMs} ms` : `No se pudo contactar con el servidor systemone (${detail})`,
          { cause: cause instanceof Error ? new Error(detail) : undefined },
        );
      }

      if (!response.ok) {
        let serverMessage = "";
        try {
          const { error } = (await response.json()) as { error?: unknown };
          if (typeof error === "string") serverMessage = `: ${redact(error)}`;
        } catch {
          // Cuerpo no JSON: se informa solo del código HTTP.
        }
        throw new SystemOneProviderError(
          response.status === 404
            ? `El servidor systemone no tiene el modelo "${config.model}" (HTTP 404)${serverMessage}`
            : `El servidor systemone respondió HTTP ${response.status}${serverMessage}`,
        );
      }

      let data: SystemOneResponse;
      try {
        data = (await response.json()) as SystemOneResponse;
      } catch (cause) {
        throw new SystemOneProviderError("El servidor systemone devolvió una respuesta que no es JSON", { cause });
      }
      const latencyMs = Math.round(performance.now() - started);

      const route = data?.answers?.route;
      options.onMetrics?.({
        latencyMs,
        inputTokens: data?.usage?.input_tokens,
        outputTokens: data?.usage?.output_tokens,
        model: config.model,
        serverConfidence: typeof route?.confidence === "number" && Number.isFinite(route.confidence) ? route.confidence : undefined,
      });

      const picked = readChoice(route, optionIds);
      if (!picked) return;
      const percent = `${Math.round(picked.probability * 100)} %`;
      if (config.abstainOption && picked.choice === ABSTAIN_ID) {
        return { abstained: true, destinationId: null, confidence: picked.probability, rationale: `El modelo eligió "ninguna de las anteriores" (${percent})` };
      }
      return { abstained: false, destinationId: picked.choice, confidence: picked.probability, rationale: `El modelo eligió "${picked.choice}" con probabilidad ${percent}` };
    },
  };
}
