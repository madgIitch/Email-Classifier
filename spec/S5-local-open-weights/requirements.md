# S5 · Sprint 5 · Adaptador de pesos abiertos en local — Requisitos

- name: `local-open-weights` · priority: 2 · sdd: true
- aprobado por: dev · 2026-12-01T08:35:15.249Z

## Contexto

Adaptador para un modelo de pesos abiertos servido en local (runtime tipo Ollama/llama.cpp/vLLM con API compatible, a decidir). Mismo contrato que el Sprint 4; documentar requisitos de hardware, cuantización elegida, y cómo se fuerza la salida estructurada. Registrar latencia y recursos. Al ser un LLM generativo (a diferencia de Jev), documentar cómo se mapea su salida a probabilidades por bandeja (p. ej. logprobs o salida estructurada) para que sea comparable con Jev.

## Requisitos funcionales

R1. `createLocalProvider(config)` devuelve un `ClassificationProvider` válido para `createClassifier` de S3.
R2. La petición usa `/v1/chat/completions` con `response_format` json_schema generado a partir de `request.schema`, y el cuerpo del correo se trunca a `maxBodyChars` (8000 por defecto) con marca de truncado.
R3. Una respuesta válida del servidor falso produce una `Decision` aceptada por `parseDecision`; JSON inválido o `finish_reason: length` se devuelve como salida inválida y S3 abstiene tras dos intentos.
R4. Un error de red, un timeout (`timeoutMs`) o un HTTP no 2xx lanzan `LocalProviderError`; un 404 menciona el modelo.
R5. Con `useLogprobs` activo y logprobs disponibles, `confidence` es exp(suma de logprobs de los tokens de `destinationId`), entre 0 y 1; sin logprobs se usa la confianza declarada y las métricas indican el origen. `useLogprobs` está apagado por defecto.
R6. `onMetrics` recibe en cada llamada la latencia en ms, los tokens de entrada y salida, el modelo y el origen de la confianza.
R7. Si hay `apiKeyEnv`, la clave se envía en `Authorization` y no aparece en errores, métricas ni logs.
R8. `docs/` documenta el runtime por defecto (Ollama), el modelo y la cuantización recomendados, los requisitos de hardware, el forzado de salida estructurada y el mapeo a probabilidades.
R9. No se modifican `src/classifier/index.ts`, `src/classifier/decision.ts` ni los contratos de S1 a S3, y `typecheck`, `lint` y `test` pasan sin red.

## Restricciones

- **error_states:** cubierta
- **auth_secrets:** cubierta
- **rollback_compat:** cubierta

