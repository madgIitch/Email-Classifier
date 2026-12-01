# S9 · Sprint 9 · Adaptador systemone (Kev y modelos de decisión) — Tareas

Checklist de implementación. El agente marca [x] al completar; los gates verifican.

- [ ] (T1) `createSystemOneProvider(config)` devuelve un `ClassificationProvider` válido para `createClassifier` de S3. `ClassificationRequest` gana el campo opcional `destinations` y `createClassifier` lo rellena. Los proveedores existentes y sus tests no cambian.  ↔ R1
- [ ] (T2) La petición usa `POST /v1/systemone` con `state` con asunto y cuerpo (truncado a `maxBodyChars`, 8000 por defecto, con marca de truncado), una pregunta `route` de tipo `choice` y `criteria` con id y etiqueta de cada bandeja. Con `abstainOption` activo (por defecto) añade `__none__` y rechaza una taxonomía que ya use ese id.  ↔ R2
- [ ] (T3) Una respuesta válida produce una `Decision` aceptada por `parseDecision`: `destinationId` es la bandeja elegida y `confidence` es `probabilities[choice]`, entre 0 y 1. Si se elige `__none__` se devuelve una abstención. Una respuesta sin `answers.route`, con `choice` fuera de las opciones o con probabilidades no finitas, fuera de [0,1] o que no suman 1 con tolerancia 1e-3 se devuelve como salida inválida y S3 abstiene tras dos intentos.  ↔ R3
- [ ] (T4) Un error de red, un timeout (`timeoutMs`) o un HTTP no 2xx lanzan `SystemOneProviderError` con el mensaje del servidor, y un 404 menciona el modelo. El adaptador no reintenta ni abstiene por errores operativos.  ↔ R4
- [ ] (T5) `onMetrics` recibe por llamada la latencia en ms, los tokens de entrada y salida, el modelo y el `confidence` del servidor, sin texto de correos. Si hay `apiKeyEnv`, la clave va en `Authorization` y no aparece en errores, métricas ni logs.  ↔ R5
- [ ] (T6) `docs/SYSTEMONE-MODEL.md` documenta el endpoint, la cuantización `kev:4b-q4_K_M`, el mapeo a probabilidades, la diferencia entre `probabilities` y `confidence`, la abstención, y la RAM y latencia medidas en esta máquina como orientativas de prototipo. `docs/DECISIONS.md` recoge la decisión.  ↔ R6
- [ ] (T7) No se modifican `src/classifier/decision.ts` ni los contratos de S1 a S3 más allá del campo opcional, y `typecheck`, `lint` y `test` pasan sin red.  ↔ R7
- [ ] Tests que cubran los criterios de aceptación
