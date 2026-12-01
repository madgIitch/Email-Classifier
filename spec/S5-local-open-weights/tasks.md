# S5 · Sprint 5 · Adaptador de pesos abiertos en local — Tareas

Checklist de implementación. El agente marca [x] al completar; los gates verifican.

- [ ] (T1) `createLocalProvider(config)` devuelve un `ClassificationProvider` válido para `createClassifier` de S3.  ↔ R1
- [ ] (T2) La petición usa `/v1/chat/completions` con `response_format` json_schema generado a partir de `request.schema`, y el cuerpo del correo se trunca a `maxBodyChars` (8000 por defecto) con marca de truncado.  ↔ R2
- [ ] (T3) Una respuesta válida del servidor falso produce una `Decision` aceptada por `parseDecision`; JSON inválido o `finish_reason: length` se devuelve como salida inválida y S3 abstiene tras dos intentos.  ↔ R3
- [ ] (T4) Un error de red, un timeout (`timeoutMs`) o un HTTP no 2xx lanzan `LocalProviderError`; un 404 menciona el modelo.  ↔ R4
- [ ] (T5) Con `useLogprobs` activo y logprobs disponibles, `confidence` es exp(suma de logprobs de los tokens de `destinationId`), entre 0 y 1; sin logprobs se usa la confianza declarada y las métricas indican el origen. `useLogprobs` está apagado por defecto.  ↔ R5
- [ ] (T6) `onMetrics` recibe en cada llamada la latencia en ms, los tokens de entrada y salida, el modelo y el origen de la confianza.  ↔ R6
- [ ] (T7) Si hay `apiKeyEnv`, la clave se envía en `Authorization` y no aparece en errores, métricas ni logs.  ↔ R7
- [ ] (T8) `docs/` documenta el runtime por defecto (Ollama), el modelo y la cuantización recomendados, los requisitos de hardware, el forzado de salida estructurada y el mapeo a probabilidades.  ↔ R8
- [ ] (T9) No se modifican `src/classifier/index.ts`, `src/classifier/decision.ts` ni los contratos de S1 a S3, y `typecheck`, `lint` y `test` pasan sin red.  ↔ R9
- [ ] Tests que cubran los criterios de aceptación
