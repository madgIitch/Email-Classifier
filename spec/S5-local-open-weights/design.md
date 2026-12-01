# S5 · Sprint 5 · Adaptador de pesos abiertos en local — Diseño

## Scope (archivos que puede tocar)

- `src/classifier/providers/local/**`
- `config/local-model.example.json`
- `package.json`
- `tests/**`

## Enfoque

- **data_model:** cubierta
- **external_contracts:** cubierta
- **edge_cases:** cubierta
- **ui_states:** cubierta

## Decisiones de la entrevista

- **data_model:** No cambian `Email`, `Taxonomy` ni `Decision`. Se crea `LocalProviderConfig` (`baseUrl`, `model`, `timeoutMs`, `temperature`, `useLogprobs`) cargada desde un JSON local (`config/local-model.example.json` como plantilla), validado al cargar, igual que `taxonomy.ts`. El adaptador implementa `ClassificationProvider.decide(request)` de S3 y devuelve el objeto de decisión sin validar (la validación sigue en `createClassifier`). Además devuelve métricas por llamada (latencia, tokens, modelo, cuantización) mediante un callback opcional `onMetrics`, sin cambiar el contrato de S3. La fuente de verdad del modelo y de la cuantización es el fichero de configuración.
- **error_states:** (1) Servidor inalcanzable, timeout o HTTP no 2xx: el adaptador lanza un `LocalProviderError` con causa. No reintenta por su cuenta. (2) JSON inválido o fuera de esquema: devuelve el valor tal cual y el reintento y la abstención de S3 se encargan. (3) Modelo no descargado (404 del runtime): error claro con el nombre del modelo. (4) Respuesta truncada (`finish_reason: length`): se trata como salida inválida. Los errores de red no se convierten en abstención silenciosa; los gestiona el llamador.
- **edge_cases:** Correos vacíos ya los resuelve S3 antes de llamar al proveedor. Cuerpos muy largos: se truncan a un máximo configurable de caracteres (`maxBodyChars`, por defecto 8000) con marca explícita de truncado. Taxonomía vacía: el esquema de S3 solo admite abstención. Concurrencia: el adaptador no guarda estado y admite llamadas en paralelo; el límite de concurrencia lo decide el llamador (S6). Adjuntos e imágenes quedan fuera (S7); solo texto.
- **auth_secrets:** Por defecto ninguno (runtime local sin autenticación). Si el runtime exige una clave, se lee de la variable de entorno indicada en `apiKeyEnv` de la configuración. Nunca se guarda en el repo ni se escribe en logs o métricas. Los correos no salen de la máquina, salvo que `baseUrl` apunte a un host remoto; en ese caso se avisa en la documentación.
- **external_contracts:** API HTTP compatible con OpenAI `POST /v1/chat/completions`, con `response_format: {type: "json_schema"}` para forzar la salida estructurada y `logprobs` opcional. Runtime por defecto: Ollama (también vale llama.cpp server o vLLM por ser compatible). Se usa `fetch` nativo de Node 22, sin dependencias nuevas. Modelo y cuantización no se fijan en el código: se documentan en `docs/` un valor por defecto recomendado, los requisitos de hardware y cómo cambiarlos. Mapeo a probabilidades: la `confidence` es la que declara el modelo en su salida estructurada; si `useLogprobs` está activo y el runtime las devuelve, se sustituye por la probabilidad (exp de la suma de logprobs) de los tokens del `destinationId` elegido, para que sea comparable con las probabilidades por bandeja de Jev. Si faltan logprobs se vuelve a la confianza declarada y se anota en las métricas.
- **ui_states:** No hay interfaz. Solo se ofrece una pequeña salida de consola en un script de comprobación (`local:check`) que muestra si el runtime responde, el modelo, la latencia y el uso de recursos. No altera los scripts existentes.
- **rollback_compat:** El adaptador es aditivo: vive en `src/classifier/providers/local/**` y no modifica `src/classifier/index.ts` ni los contratos de S1 a S3. Se revierte con `git revert` del commit de la feature. La interfaz `ClassificationProvider` debe seguir siendo la de S3 para que S4 (Jev) y S6 puedan intercambiarlo.
- **tests:** Pruebas con un servidor HTTP falso levantado con `node:http` (sin red real ni modelo): petición correcta (URL, cuerpo con esquema y mensajes), respuesta válida, JSON inválido, truncada, HTTP 500, 404, timeout, mapeo de logprobs a confianza y vuelta a la confianza declarada, truncado de cuerpo largo, y que la clave nunca aparece en errores ni métricas. Integración con `createClassifier` y el servidor falso. Una prueba opcional contra Ollama real, desactivada salvo que exista `LOCAL_LLM_URL`.

