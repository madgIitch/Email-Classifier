# Decisiones (ADR)

Formato por entrada: **fecha · título** — contexto, decisión y consecuencias.
El harness añade entradas cuando se aprueba un spec; el agente también debe añadir entradas cuando toma
una decisión de arquitectura relevante durante implementación.

## Pendientes de decisión

- (rellenar) Decisiones que aún no deben asumirse automáticamente.

<!-- Nuevas entradas debajo -->

**2026-11-30 · S4 (adaptador Jev) pospuesto** — No hay acceso/API key de TypeSafe. Se pospone S4 hasta obtenerla; S6 (evaluación) ya no depende de S4 y compara modelos locales, con un registro de proveedores extensible para añadir Jev después. Jev solo admite texto (las imágenes irían vía OCR/captioning, ver S7).

**2026-12-01 · Corpus descargados y propuesta de reparto para S2** — Los originales están en `data/raw/`, excluidos localmente de Git. La descarga ocupa unos 56 MiB.

- [Tickets de soporte de Tobi Bueck](https://huggingface.co/datasets/Tobi-Bueck/customer-support-tickets/tree/ddf1c81a5475992c4fa6752bf1e8b4e31f07bbeb), licencia CC BY-NC 4.0. Se descargaron las tres variantes (28.587, 13.178 y 20.000 filas). Usar inicialmente solo el CSV multilingüe de 28.587 filas para evitar solapamientos entre variantes. El modelo recibe `subject` y `body`. `queue` se usa como etiqueta esperada.
- [Enron anotado de UC Berkeley](https://bebop.berkeley.edu/enron_email.html), archivo con 1.702 ficheros de anotaciones. La página de descarga no especifica una licencia. Mantener el corpus local y usarlo inicialmente para comprobar casos reales. Antes de calcular métricas de enrutamiento, asignar destinos esperados a partir de las anotaciones temáticas y revisar los casos ambiguos.

Reparto propuesto por corpus tras eliminar duplicados y agrupar variantes del mismo mensaje o hilo:

| Parte | Proporción | Uso |
| --- | ---: | --- |
| Ajuste | 10 % | Abrir primero el 2 % del corpus. Liberar el resto de esta parte en tandas del 2 % conforme aparezcan problemas nuevos. |
| Validación | 10 % | Medir al cerrar cada ronda de cambios. Rotar cinco lotes del 2 % y retirar de validación cualquier lote cuyos casos se usen para ajustar. |
| Prueba final | 20 % | Comparar candidatos con el prompt, la taxonomía y los umbrales ya fijados. Si sus resultados motivan cambios, retirar el lote como prueba final. |
| Reserva | 60 % | Conservar seis lotes del 10 % para futuras rondas. Abrir como máximo uno por ronda que requiera evaluación nueva. |

Al fijar el reparto en S2, guardar identificadores de grupo y una semilla reproducible. Mantener un grupo completo en la misma parte y equilibrar por bandeja e idioma cuando el volumen lo permita. Los porcentajes son objetivos y los tamaños efectivos dependen de los grupos y de la cobertura de clases. Registrar qué lotes se han abierto y para qué se usaron.

<!-- harness:S1 -->
## 2026-11-30 · S1 aprobado

Contexto: se aprobó el spec `S1` (Sprint 1 · Scaffold y modelo de dominio).

Decisiones registradas:

- **auth_secrets:** cubierta
- **rollback_compat:** cubierta
- **tests:** cubierta

Consecuencia: futuras features deben respetar este contrato salvo nuevo ADR.

<!-- harness:S2 -->
## 2026-11-30 · S2 aprobado

Contexto: se aprobó el spec `S2` (Sprint 2 · Dataset de correos (texto + imágenes)).

Decisiones registradas:

- **auth_secrets:** cubierta
- **rollback_compat:** cubierta
- **tests:** cubierta

Consecuencia: futuras features deben respetar este contrato salvo nuevo ADR.

### S2 · Fuentes fijadas y preparación

Los scripts fijan la revisión de Tobi Bueck y las huellas SHA-256 de los originales en `src/dataset/sources.ts`. El CSV principal ocupa 25.996.354 bytes y el archivo de Enron ocupa 4.523.350 bytes. Los tickets tienen licencia CC BY-NC 4.0. Enron queda para inspección local de correos reales y anotaciones temáticas. La primera evaluación usa solo texto.

La semilla inicial es `S2-v1`. Se agrupan los mensajes con asunto y cuerpo equivalentes tras normalizar Unicode, espacios y mayúsculas. Se elimina una copia duplicada en el CSV fijado y quedan 28.586 ejemplos. El CSV carece de identificadores de hilo, por lo que las paráfrasis y los mensajes relacionados con texto distinto pueden quedar en lotes diferentes. La asignación estratifica por bandeja e idioma. El lote inicial contiene 572 ejemplos. La apertura de lotes se registra localmente y los originales completos permanecen accesibles en disco.

<!-- harness:S3 -->
## 2026-11-30 · S3 aprobado

Contexto: se aprobó el spec `S3` (Sprint 3 · Núcleo del agente de decisión).

Decisiones registradas:

- **auth_secrets:** cubierta
- **rollback_compat:** cubierta
- **tests:** cubierta

Consecuencia: futuras features deben respetar este contrato salvo nuevo ADR.

<!-- harness:S5 -->
## 2026-12-01 · S5 aprobado

Contexto: se aprobó el spec `S5` (Sprint 5 · Adaptador de pesos abiertos en local).

Decisiones registradas:

- **auth_secrets:** cubierta
- **rollback_compat:** cubierta
- **tests:** cubierta

Consecuencia: futuras features deben respetar este contrato salvo nuevo ADR.

**2026-12-01 · S5 adaptador local** — Runtime por defecto Ollama con API compatible con OpenAI; modelo de partida `qwen2.5:7b-instruct-q4_K_M`, configurable. Salida estructurada con `response_format` json_schema. `useLogprobs` apagado por defecto: la confianza declarada es la base y los logprobs del `destinationId` son opt-in. Detalle en `docs/LOCAL-MODEL.md`.

**2026-12-01 · S9 adaptador systemone (Kev)** — Segundo proveedor local para modelos de decisión por `/v1/systemone` (Kev-4B Q4_K_M; Laya con el mismo contrato). Confianza = `probabilities[choice]`, no el `confidence` del servidor (que está normalizado por azar y solo va a las métricas). Abstención con la opción reservada `__none__`, configurable. `ClassificationRequest` gana el campo opcional `destinations` para pasar etiquetas sin parsear `instructions`. Las cifras de RAM y latencia son de un portátil de prototipo, no un dimensionado: el despliegue real se ajustará a los recursos de la empresa. Detalle en `docs/SYSTEMONE-MODEL.md`.

**2026-12-02 · API de Jev solo como estimación de coste** — Para el prototipo no se integra la API alojada: Kev funciona igual por `/v1/systemone` y el coste se calcula. Precio publicado 0,042 $ por millón de tokens de entrada, salida gratis (sin confirmar en la web oficial). Medido: 208 tokens de entrada de media por correo con 10 bandejas, es decir, unos 0,009 $ por 1.000 correos. Detalle en `docs/COSTE-API.md`. Hallazgo de la muestra: con las 10 bandejas del dataset Kev acierta 4 de 12 y su probabilidad queda entre 0,2 y 0,5, por debajo del umbral de 0,70; S6 debe calibrar el umbral.

**2026-12-02 · S6 evaluación (humo con modelos reales)** — Runner en `src/eval/` (uso y métricas en `docs/EVALUACION.md`). Humo sobre `ajuste-1` con `--limit 20` (submuestra determinista, 10 bandejas sin descripciones, Ryzen 7 4800H en CPU, 15 GiB), solo orientativo: con 20 correos un acierto son 5 puntos.

| Candidato | Acc. (umbral 0) | Cobertura a 0,70 | ECE | p50 | Tokens de entrada |
|---|--:|--:|--:|--:|--:|
| `qwen2.5:3b-instruct`, confianza declarada | 30 % | 80 % | 0,61 | 7,6 s | 286 |
| `qwen2.5:3b-instruct`, logprobs | 30 % | 70 % | 0,49 | 7,6 s | 286 |
| `kev:4b-q4_K_M` | 25 % | 0 % | 0,17 | 5,9 s | 205 |

- Ningún candidato alcanza el 90 % de accuracy sobre respondidos con cobertura ≥ 10 %: el informe recomienda «ninguno». Con estas bandejas, sin descripciones ni ajuste, los tres aciertan poco. La accuracy es parecida; lo que cambia es la calibración.
- Qwen está muy sobreconfiado (ECE 0,5–0,6): responde casi todo con confianza alta y se equivoca. Kev está mucho mejor calibrado (ECE 0,17), así que su umbral sí discrimina: a 0,70 abstiene todo y a 0,50 responde el 10 % con 50 % de acierto. Con Qwen, el umbral apenas filtra.
- Siguiente paso, en `ajuste-1` completo y no en validación: probar `--taxonomy` con etiquetas descriptivas, que es la palanca más barata, y fijar el umbral antes de abrir un lote de validación.
- La latencia es de este portátil en CPU y no un dimensionado.

**2026-12-02 · Ajuste de etiquetas sobre `ajuste-1`** — Kev, 96 correos de `ajuste-1` (misma submuestra, `--limit 100`), bandejas con el nombre solo frente a bandejas con una descripción (`docs/experimentos/taxonomy-descrita-v1.json`).

| | Accuracy | Macro-F1 | ECE | p50 | Tokens de entrada |
|---|--:|--:|--:|--:|--:|
| Solo nombre | 31 % | 0,18 | 0,10 | 5,9 s | 210 |
| Con descripción | 31 % | 0,23 | 0,12 | 11,9 s | 342 |
| Siempre `technical-support` (clase mayoritaria) | 28 % | — | — | — | — |

- Las descripciones no mejoran la accuracy, mejoran algo el macro-F1 y duplican la latencia (prompt más largo). No compensan: se descarta esta versión.
- Con ninguna de las dos hay un umbral que cumpla el 90 % de accuracy sobre respondidos; el informe recomienda «ninguno». A 0,40 Kev responde el 35–43 % de los correos con un 32–41 % de acierto.
- Los tres modelos probados (Qwen 3B con ambas confianzas y Kev) quedan en torno al 30 %, cerca de la clase mayoritaria. Eso apunta a que **las etiquetas del dataset aportan poca señal**, más que a un fallo de los modelos: en `ajuste-1` hay asuntos de seguridad médica en facturación o de análisis de inversiones en RRHH, y las colas `customer-service`, `product-support` y `technical-support` se solapan. Es un indicio, no una prueba: no se auditaron las etiquetas una a una.
- Consecuencia para el prototipo: las cifras de acierto con este dataset no sirven para juzgar a los modelos ni como promesa para la empresa. Para la demo hace falta un conjunto con etiquetas fiables, por ejemplo el generador sintético que S2 deja como alternativa o un lote pequeño etiquetado a mano. No se abrió ningún lote de validación.

<!-- harness:S9 -->
## 2026-12-01 · S9 aprobado

Contexto: se aprobó el spec `S9` (Sprint 9 · Adaptador systemone (Kev y modelos de decisión)).

Decisiones registradas:

- **auth_secrets:** local sin secretos; `apiKeyEnv` opcional sin filtrarse
- **rollback_compat:** `git revert`; cambio aditivo
- **tests:** servidor falso determinista y humo manual

Consecuencia: futuras features deben respetar este contrato salvo nuevo ADR.

<!-- harness:S6 -->
## 2026-12-01 · S6 aprobado

Contexto: se aprobó el spec `S6` (Sprint 6 · Evaluación y comparación).

Decisiones registradas:

- **auth_secrets:** local; claves no se registran; sin texto de correos
- **rollback_compat:** `git revert`; calibrar en ajuste, medir en validación
- **tests:** proveedores falsos y humo manual

Consecuencia: futuras features deben respetar este contrato salvo nuevo ADR.

<!-- harness:S10 -->
## 2026-12-02 · S10 aprobado

Contexto: se aprobó el spec `S10` (Sprint 10 · Conjunto de oro etiquetado a mano).

Decisiones registradas:

- **auth_secrets:** cubierta
- **rollback_compat:** cubierta
- **tests:** cubierta

Consecuencia: futuras features deben respetar este contrato salvo nuevo ADR.

**2026-12-02 · Humo sobre el conjunto de oro `gold-v1` (S10)** — 132 correos de `ajuste-1` (de 150 muestreados; 18 descartados por ambiguos) con la taxonomía reducida de 7 destinos (`config/taxonomy.gold.json`). Etiquetas propuestas por el agente y **ninguna revisada aún por una persona** (`reviewed: false`). Clase mayoritaria (`technical-support`): 56 %. `returns-and-exchanges` sin ejemplos; `general-inquiry` (2) y `human-resources` (1) por debajo de 5.

| Candidato | Accuracy (umbral 0) | Cobertura | Acc. respondidos | Macro-F1 | Abstención | p50 |
|---|--:|--:|--:|--:|--:|--:|
| Kev (`kev:4b-q4_K_M`) | 88,6 % | 97,7 % | 90,7 % | 0,735 | 2,3 % | 5,4 s |
| Qwen 3B, confianza declarada | 44,7 % | 64,4 % | 69,4 % | 0,460 | 35,6 % | 8,1 s |
| Qwen 3B, logprobs | 44,7 % | 64,4 % | 69,4 % | 0,460 | 35,6 % | 7,5 s |

- Con etiquetas por intención y clases que no se solapan, Kev supera con holgura la clase mayoritaria (88,6 % frente a 56 %). El ~30 % anterior se debía sobre todo a las etiquetas de `ajuste-1`, no solo a los modelos. Qwen 3B sigue por debajo de la mayoritaria porque se abstiene en el 36 % de los correos.
- **Umbral para Kev**: su confianza vive en una escala baja. A 0,40 responde el 80 % con un 96 % de acierto sobre los respondidos; a 0,50, el 61 % con un 97 %. El 0,70 de `config/eval.example.json` es demasiado alto para Kev (cobertura del 22 %) y conviene fijarlo en ~0,40 para la demo. Qwen no alcanza el 90 % con ningún umbral.
- **Sesgos y límites**: etiquetas propuestas por el agente (la revisión humana posterior se anota abajo), conjunto pequeño y desbalanceado (74 de 132 son soporte técnico), sale de `ajuste` y no es prueba final. Las cifras de `product-support` y `sales-and-pre-sales` son las más frágiles: Kev se abstiene en la mayoría de ellas a umbral alto. Con estas reservas, las cifras sirven para comparar modelos y no como promesa de acierto en correos reales.
- Siguiente paso: revisión humana de las etiquetas y, para una cifra para la empresa, un lote de validación etiquetado igual y abierto después de fijar el umbral.

<!-- harness:S8 -->
## 2026-12-02 · S8 aprobado

Contexto: se aprobó el spec `S8` (Sprint 8 · CLI para clasificar un .eml (demo)).

Decisiones registradas:

- **auth_secrets:** cubierta
- **rollback_compat:** cubierta
- **tests:** cubierta

Consecuencia: futuras features deben respetar este contrato salvo nuevo ADR.

**2026-12-02 · Humo del CLI `classify` (S8)** — Kev (`kev:4b-q4_K_M`, taxonomía reducida, umbral 0,40) sobre los cuatro `.eml` sintéticos de `docs/ejemplos-eml/`: los cuatro al destino esperado (soporte técnico 0,86, facturación 0,84, RRHH 0,86, ventas 0,86 con un PDF adjunto ignorado y avisado). Primera llamada 47 s (carga en frío del modelo), el resto de 0,6 a 10 s. Comprobados `--json`, stdin (`--eml -`) y el código de salida 2 con un fichero inexistente sin detener el resto. Son cuatro correos escritos para la demo y no una medida de acierto. S8 queda recortado a este CLI; la sustitución de taxonomía y el ajuste con correos reales de la empresa siguen pendientes de recibir esos datos, y S7 (imágenes) sigue `pending`.

**2026-12-02 · Se versionan los derivados pequeños de `data/`** — A petición del dev se suben `data/prepared/`, `data/gold/` y `data/eval/` (~3 MB) al repositorio **privado**. Cambia la decisión anterior de dejar todo `data/` fuera de git. `data/raw/` (56 MB, incluye Enron sin licencia especificada) se sigue re-descargando con `dataset:download` y `data/models/` (8,9 GB) no cabe en GitHub. Los derivados contienen texto de Tobi Bueck (CC BY-NC 4.0: no comercial, con atribución). Consecuencia: antes de abrir el repo o de usarlo con fines comerciales hay que purgar `data/prepared/` y `data/gold/` del historial (no basta con borrarlos). El código y las pruebas siguen sin depender de estos ficheros.

**2026-12-02 · Revisión de las etiquetas de `gold-v1`** — El dev revisó las etiquetas propuestas y las aprobó en principio, sin cambiar ninguna. Se marcan las 150 entradas con `reviewed: true` (`reviewedBy: pepe`) y `gold:build` informa del 100 % revisado. Las cifras de `gold-v1` no cambian, porque los resultados no dependen de ese campo. Matiz: es una aprobación de una sola persona sobre propuestas del agente, no una doble anotación independiente, así que no hay medida de acuerdo entre anotadores y las etiquetas siguen pudiendo anclarse en el criterio del agente. Para una cifra defendible ante la empresa sigue haciendo falta un lote de validación etiquetado de forma independiente.

**2026-12-02 · Validación `gold-v2` con el umbral fijado en ajuste** — Lote `validacion-1` (abierto el 2026-12-02 para esta medida; 570 correos), 150 muestreados con `gold:sample`, 121 etiquetados y 29 descartados por ambiguos, con las **mismas reglas y taxonomía de 7 destinos que `gold-v1`** y el umbral 0,40 fijado antes de ejecutar nada. Etiquetas propuestas por el agente y **sin revisar por una persona** (`reviewed: false`). Clase mayoritaria (`technical-support`, 78 de 121): 64,5 %. Sin ejemplos de `human-resources` ni `returns-and-exchanges`, y `general-inquiry` con 3.

| Candidato | Accuracy a 0,40 | Cobertura | Acc. respondidos | Macro-F1 | Accuracy a umbral 0 |
|---|--:|--:|--:|--:|--:|
| Kev | 76,9 % | 81,0 % | 94,9 % | 0,613 | 86,0 % (cobertura 95 %, 90,4 % sobre respondidos, macro-F1 0,731) |
| Qwen 3B (declarada) | 50,4 % | 62,8 % | 80,3 % | 0,417 | = |
| Qwen 3B (logprobs) | 50,4 % | 62,8 % | 80,3 % | 0,417 | = |

- **El resultado de ajuste se sostiene en validación.** A 0,40 Kev respondió el 81 % con un 94,9 % de acierto sobre los respondidos (en `gold-v1`: 80 % y 96 %). A umbral 0, su accuracy fue del 86,0 %, frente al 88,6 % de `gold-v1` y al 64,5 % de la clase mayoritaria. No hay señal de sobreajuste del umbral.
- **Qué significa la cifra a 0,40**: la accuracy del 76,9 % cuenta las abstenciones como fallo; en los correos que Kev decide solo, acierta el 94,9 %, y el ~19 % restante pasaría a revisión manual. A umbral 0 contesta casi todo (95 %) con un 90 % de acierto.
- **Qwen 3B** queda por debajo de la clase mayoritaria en accuracy (50,4 % frente a 64,5 %) porque se abstiene o devuelve salida inválida en el 37 % de los correos; su confianza declarada y por logprobs dan las mismas cifras.
- **Latencia**: p50 de 0,7 s para Kev y 1,4 s para Qwen en esta ejecución, frente a los 5,4 y 8,1 s de `gold-v1`. No es una mejora del modelo: la máquina estaba libre y el modelo ya cargado. Las latencias de un portátil en CPU varían mucho con la carga y no son un dimensionado.
- **Límites que no cambian**: un solo anotador (el agente) sin revisión, mismas reglas escritas por quien etiqueta, conjunto pequeño y desbalanceado, sin ejemplos de varias clases y corpus sintético de tickets, no correos reales. Es una validación entre lotes del mismo corpus, no una prueba con datos de la empresa. Además, el aviso que imprime `gold:build` dice «sale de `ajuste`» también para este conjunto, que sale de validación: es solo texto y está pendiente de corregir en S10.

**2026-12-02 · S7 (imágenes adjuntas) apartada** — Decisión del dev. Los tres corpus disponibles son solo de texto, no hay correos reales con imágenes y el proveedor alojado (Jev, S4, también apartado) no está accesible, así que no habría con qué medir el efecto de las imágenes frente a solo texto. El CLI `classify` (S8) y el resto del sistema son solo texto y avisan de los adjuntos ignorados. Se reactiva con `node .harness/spec.mjs unshelve S7` cuando lleguen correos reales con imágenes que puedan cambiar la decisión. Cierre del proyecto: S1 a S3, S5, S6, S8, S9 y S10 en `done`; S4 y S7 apartadas.

**2026-12-02 · Revisión de las etiquetas de `gold-v2`** — El dev revisó las etiquetas de la validación y las dio por buenas, sin cambiar ninguna. Se marcan con `reviewed: true` (`reviewedBy: pepe`) y `gold:build` informa del 100 % revisado. Las cifras de `gold-v2` no cambian. Sigue siendo un solo anotador sobre propuestas del agente, sin segunda anotación independiente ni acuerdo entre anotadores medido; lo que cambia es que las cifras de validación ya no descansan en etiquetas sin ver por una persona. Los límites del corpus (sintético, desbalanceado, sin ejemplos de varias clases) se mantienen.
