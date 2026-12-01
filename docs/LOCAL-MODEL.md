# Adaptador de pesos abiertos en local (S5)

`createLocalProvider(config, options)` en `src/classifier/providers/local/` implementa `ClassificationProvider` (S3) sobre cualquier runtime con API compatible con OpenAI `POST /v1/chat/completions`.

## Runtime y modelo por defecto

- Runtime: [Ollama](https://ollama.com) en `http://localhost:11434`. Sirven también llama.cpp server y vLLM, cambiando `baseUrl`.
- Modelo recomendado: `qwen2.5:7b-instruct-q4_K_M` (7B, cuantización Q4_K_M). Es un valor de partida, no un requisito: el modelo y la cuantización viven en la configuración (`config/local-model.example.json`) y se cambian sin tocar código.
- Descarga: `ollama pull qwen2.5:7b-instruct-q4_K_M`.

## Requisitos de hardware (orientativos, Q4_K_M de 7B)

- Pesos: unos 4,7 GB. Con contexto de 8k tokens, unos 6 GB en total.
- GPU: 8 GB de VRAM bastan. Sin GPU, 16 GB de RAM y CPU moderna, con latencia de varios segundos por correo.
- No se han medido cifras reales en este repositorio. Cada llamada emite sus métricas (ver abajo) para medirlas en la máquina concreta.

## Configuración

Campos de `LocalProviderConfig`: `baseUrl`, `model`, `quantization` (informativa), `timeoutMs` (60000), `temperature` (0), `useLogprobs` (false), `maxBodyChars` (8000) y `apiKeyEnv`. Se carga con `loadLocalConfig(path)` y se valida con `parseLocalConfig`.

- `apiKeyEnv` nombra la variable de entorno con la clave, si el runtime la exige. La clave se envía en `Authorization: Bearer` y nunca se guarda ni aparece en errores o métricas.
- Si `baseUrl` apunta a un host remoto, los correos salen de la máquina.

## Salida estructurada

La petición lleva `response_format: {type: "json_schema", json_schema: {name: "decision", strict: true, schema}}` con el esquema de `decisionSchema` (S3). El asunto y el cuerpo viajan como JSON en el mensaje de usuario, separados de las instrucciones. El cuerpo se trunca a `maxBodyChars` con la marca `[…cuerpo truncado]`.

Ollama (y los runtimes que convierten el esquema a una gramática) no aplican `oneOf` ni `type: [..., "null"]`: con el esquema de S3 tal cual, el modelo devolvía solo `{"destinationId": ...}` o inventaba bandejas. Por eso `flattenSchema` quita `oneOf` antes de enviarlo y fuerza `destinationId` a `{enum: [...bandejas, null]}`. La coherencia entre `abstained` y `destinationId` la sigue validando `parseDecision`. Detectado en el smoke test con `qwen2.5:3b-instruct`.

Una salida que no es JSON o con `finish_reason: "length"` se devuelve como inválida (`undefined`). `createClassifier` reintenta una vez y después abstiene.

## Errores

Los fallos de red, el timeout y los HTTP no 2xx lanzan `LocalProviderError`. Un 404 menciona el modelo (no descargado). El adaptador no reintenta ni convierte los errores en abstención: lo decide el llamador.

## Mapeo a probabilidades

Un LLM generativo no devuelve una probabilidad por bandeja. Hay dos modos:

1. `useLogprobs: false` (por defecto): `confidence` es la que declara el modelo en su salida estructurada. Es una estimación verbalizada y suele estar mal calibrada.
2. `useLogprobs: true`: se pide `logprobs` y `confidence` pasa a ser `exp(suma de logprobs)` de los tokens que forman el `destinationId` elegido, es decir, la probabilidad conjunta de ese valor. Es comparable con la probabilidad por bandeja de Jev, aunque solo mide la bandeja elegida y no el resto de la distribución. Si el runtime no devuelve logprobs, se usa la confianza declarada.

## Métricas

`options.onMetrics` recibe en cada llamada `{latencyMs, inputTokens, outputTokens, model, confidenceSource}`, donde `confidenceSource` es `"declared"` o `"logprobs"`. El uso de recursos (VRAM, RAM) no lo mide el adaptador: se consulta en el runtime (`ollama ps`, `nvidia-smi`).
