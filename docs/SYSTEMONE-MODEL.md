# Adaptador systemone (Kev y modelos de decisión)

`createSystemOneProvider` (en `src/classifier/providers/systemone/`) implementa `ClassificationProvider` para modelos de decisión servidos por el endpoint `POST /v1/systemone`. A diferencia del adaptador de S5 (LLM generativo por `/v1/chat/completions`), el modelo lee el correo y devuelve una distribución de probabilidades sobre las bandejas en una sola pasada, sin generar texto (`output_tokens: 0`).

> **Prototipo.** Las cifras de este documento se midieron en un portátil de desarrollo y sirven para mostrar cómo podría implementarse. El dimensionado real dependerá de los recursos que ofrezca la empresa.

## Runtime y modelo

- Runtime: Ollama 0.40.16 en `http://localhost:11434`. Debe estar en marcha (`ollama serve`).
- Modelo: `kev:4b-q4_K_M` (Kev-4B, LoRA y cabezal de punteros sobre Qwen3.5-4B-Base, licencia Apache-2.0, cuantización Q4_K_M, 2,7 GB). Ya se instaló en local y se verificó por SHA-256 en la preparación de S5. Laya (`laya:322m-multilingual-bf16`) usa el mismo contrato y se elige cambiando `model`.
- Configuración: `config/systemone-model.example.json` (`loadSystemOneConfig` / `parseSystemOneConfig`). Campos: `baseUrl`, `model`, `quantization` (informativa), `timeoutMs` (60000), `maxBodyChars` (8000), `abstainOption` (true) y `apiKeyEnv`.

## Contrato

Petición:

```json
{
  "model": "kev:4b-q4_K_M",
  "state": "Subject: …\nBody: …",
  "questions": { "route": { "type": "choice", "instructions": "¿Qué equipo debe atender este correo?",
    "criteria": { "billing": "Facturación", "…": "…", "__none__": "Ninguna de las anteriores: …" } } }
}
```

Respuesta: `answers.route = {choice, probabilities, confidence}` y `usage {input_tokens, output_tokens}`. El cuerpo se trunca a `maxBodyChars` con la marca `[…cuerpo truncado]`. Los ids se envían literales (admiten espacios y acentos). Las etiquetas de la taxonomía llegan por el campo opcional `ClassificationRequest.destinations` (S3); si falta, se usan los ids del esquema como etiquetas.

## Probabilidades y confianza

- `confidence` de `Decision` = `probabilities[choice]`: la probabilidad calibrada de la bandeja elegida. Es comparable con `exp(logprobs)` de S5 y con el umbral de S3 (0,70 por defecto).
- El campo `confidence` del servidor **no** es esa probabilidad: es la probabilidad normalizada por azar, `(p − 1/k)/(1 − 1/k)` con `k` opciones (con dos opciones, p = 0,83 da 0,65). Se informa en `onMetrics.serverConfidence`. S6 medirá cuál de las dos separa mejor aciertos y errores.
- Una respuesta es válida solo si `choice` es una de las opciones enviadas y las probabilidades son finitas, están en [0,1], cubren exactamente las opciones y suman 1 con tolerancia 1e-3. Si no, se devuelve `undefined` y S3 reintenta una vez y abstiene.

## Abstención

Kev se entrenó con opciones «ninguna de las anteriores». Con `abstainOption` activo se añade la opción reservada `__none__`; si el modelo la elige, la decisión es una abstención (`destinationId: null`) con la probabilidad de esa opción como confianza. Una taxonomía que ya use el id `__none__` se rechaza con `SystemOneProviderError`. Con `abstainOption: false` no se envía la opción y la abstención solo la produce el umbral de S3.

## Errores y métricas

Los fallos de red, el timeout y los HTTP no 2xx lanzan `SystemOneProviderError` con el mensaje del servidor (un 404 menciona el modelo no descargado). El adaptador no reintenta ni abstiene por errores operativos. `onMetrics` recibe `{latencyMs, inputTokens, outputTokens, model, serverConfidence}` sin texto de correos. Si hay `apiKeyEnv`, la clave va en `Authorization: Bearer` y se elimina de errores y métricas.

## Medidas en esta máquina (orientativas)

Portátil con RTX 3050 de 4 GB de VRAM y 15 GB de RAM; Ollama ejecutó el modelo al 100 % en CPU.

- RAM: 6,6 GB según `ollama ps`, con el contexto por defecto del runtime de 73.728 tokens. El contexto validado del modelo es de 8.192 tokens, así que limitarlo en el Modelfile o en el servidor debería reducir la RAM. No lo controla el adaptador (el endpoint no acepta opciones).
- Latencia por correo con el modelo cargado: 1,5–1,9 s con 2–4 bandejas y prompt corto; unos 3 s en el humo de S9 (4 bandejas más `__none__`, correos de 1–2 frases) con la RAM al límite. La primera llamada tras cargar tarda entre 7 y 11 s.
- Humo con `kev:4b-q4_K_M` real (4 bandejas): 7 de 7 correos ficticios correctos (4 en español, 1 en alemán, 2 abstenciones). Es una muestra pequeña, no una medición: la comparación está en S6.

Comandos para reproducir: `ollama serve` y después `createSystemOneProvider(await loadSystemOneConfig("config/systemone-model.example.json"))` dentro de `createClassifier`.
