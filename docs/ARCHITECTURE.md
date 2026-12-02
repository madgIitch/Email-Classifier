# Arquitectura

El proyecto prototipa el enrutamiento de correos a bandejas configurables. El equipo usa una taxonomía de ejemplo para desarrollar el clasificador y prepara corpus públicos para evaluar su comportamiento de forma reproducible.

- `src/domain.ts` define los contratos de correo, taxonomía y decisión. Los adjuntos pueden incluir nombre y tipo MIME. Una abstención tiene destino nulo y la confianza debe ser finita y estar entre 0 y 1.
- `src/taxonomy.ts` carga un fichero JSON local y valida destinos con identificadores únicos. `config/taxonomy.example.json` muestra el formato.
- S2 usará estos contratos para normalizar correos etiquetados y reservar lotes de evaluación. S3 validará las decisiones en ejecución.

<!-- Los specs aprobados se anexan debajo con marcadores harness:<id>. -->

<!-- harness:S1 -->
## S1 · Sprint 1 · Scaffold y modelo de dominio

Proyecto TypeScript con pnpm y gates reales (typecheck, lint, test) en .harness/gates.config.json. Tipos de dominio: Email (asunto, cuerpo, adjuntos/imágenes), Taxonomy (bandejas/departamentos cargados desde un fichero de configuración, no hardcodeados) y Decision (destino, confianza, justificación, abstención). Rellenar docs/ARCHITECTURE.md y docs/CONVENTIONS.md.

### Scope aprobado

  - `package.json`
  - `pnpm-lock.yaml`
  - `tsconfig.json`
  - `eslint.config.mjs`
  - `src/**`
  - `config/**`
  - `tests/**`

### Contexto técnico

- **data_model:** cubierta
- **external_contracts:** cubierta
- **edge_cases:** cubierta
- **ui_states:** cubierta

<!-- harness:S2 -->
## S2 · Sprint 2 · Dataset de correos (texto + imágenes)

Explorar y elegir datasets públicos con texto y, si existen, imágenes válidas (registrar licencia, tamaño y razones en docs/DECISIONS.md). Definir un formato normalizado de ejemplo etiquetado, un loader/script de descarga reproducible y un mapeo etiqueta→taxonomía. Fallback: generador de correos sintéticos etiquetados si ningún dataset encaja. Reservar un split de evaluación fijo.

### Scope aprobado

  - `.gitignore`
  - `package.json`
  - `pnpm-lock.yaml`
  - `src/dataset/**`
  - `config/**`
  - `tests/**`

### Contexto técnico

- **data_model:** cubierta
- **external_contracts:** cubierta
- **edge_cases:** cubierta
- **ui_states:** cubierta

<!-- harness:S3 -->
## S3 · Sprint 3 · Núcleo del agente de decisión

Interfaz Classifier independiente del proveedor: recibe Email + Taxonomy y devuelve Decision con salida estructurada validada por esquema. Construcción del prompt a partir de la taxonomía, umbral de confianza con abstención/bandeja de revisión manual, reintentos ante salida inválida. Probado con un proveedor falso (mock) determinista.

### Scope aprobado

  - `src/classifier/**`
  - `tests/**`

### Contexto técnico

- **data_model:** cubierta
- **external_contracts:** cubierta
- **edge_cases:** cubierta
- **ui_states:** cubierta

<!-- harness:S5 -->
## S5 · Sprint 5 · Adaptador de pesos abiertos en local

Adaptador para un modelo de pesos abiertos servido en local (runtime tipo Ollama/llama.cpp/vLLM con API compatible, a decidir). Mismo contrato que el Sprint 4; documentar requisitos de hardware, cuantización elegida, y cómo se fuerza la salida estructurada. Registrar latencia y recursos. Al ser un LLM generativo (a diferencia de Jev), documentar cómo se mapea su salida a probabilidades por bandeja (p. ej. logprobs o salida estructurada) para que sea comparable con Jev.

### Scope aprobado

  - `src/classifier/providers/local/**`
  - `config/local-model.example.json`
  - `package.json`
  - `tests/**`

### Contexto técnico

- **data_model:** cubierta
- **external_contracts:** cubierta
- **edge_cases:** cubierta
- **ui_states:** cubierta

<!-- harness:S9 -->
## S9 · Sprint 9 · Adaptador systemone (Kev y modelos de decisión)

Adaptador para modelos de decisión (Kev-4B Q4_K_M; también Laya) servidos por Ollama en /v1/systemone: Choice tipado sobre opciones dinámicas, distribución de probabilidades por bandeja en una pasada y sin generar texto. Mismo contrato ClassificationProvider que S5, para que S6 compare calibración entre Qwen (chat) y Kev (systemone). Prototipo: documentar RAM/latencia medidas en esta máquina como orientativas, no como dimensionado final.

### Scope aprobado

  - `src/classifier/providers/systemone/**`
  - `src/classifier/index.ts`
  - `config/systemone-model.example.json`
  - `tests/**`

### Contexto técnico

- **data_model:** proveedor, campo opcional `destinations`, config, confianza = probabilidad elegida
- **external_contracts:** `/v1/systemone` verificado; sin dependencias nuevas
- **edge_cases:** vacío, una bandeja, id reservado, truncado, cero bandejas
- **ui_states:** sin UI; métricas y documentación

<!-- harness:S6 -->
## S6 · Sprint 6 · Evaluación y comparación

Runner de evaluación sobre el split fijo del Sprint 2: accuracy, macro-F1, matriz de confusión, tasa de abstención, latencia p50/p95 y coste por correo. Informe reproducible comparando modelos locales de pesos abiertos (p. ej. distintos tamaños/cuantizaciones) y registro de proveedores extensible, de modo que Jev (S4) se añada después sin cambiar el runner. Conclusiones en docs/DECISIONS.md.

### Scope aprobado

  - `src/eval/**`
  - `config/eval.example.json`
  - `package.json`
  - `tests/**`

### Contexto técnico

- **data_model:** lote, configuración de candidatos, `results.jsonl` como fuente de verdad, umbral 0
- **external_contracts:** consume S2, S3, S5 y S9 sin modificarlos; CLI y registro
- **edge_cases:** reanudación, `--limit`, secuencial, clases vacías, sin NaN
- **ui_states:** progreso en CLI e informe Markdown con métricas y umbral recomendado

<!-- harness:S10 -->
## S10 · Sprint 10 · Conjunto de oro etiquetado a mano

Las etiquetas de ajuste-1 (colas originales del corpus de tickets) se solapan y dan ~30 % con cualquier modelo, cerca de la clase mayoritaria (ver docs/DECISIONS.md, 2026-12-02). Crear un conjunto pequeño (~150 correos de ajuste-1) con una taxonomía reducida y etiquetas revisadas por una persona, utilizable por eval:run sin modificar S6, para medir los modelos con etiquetas fiables.

### Scope aprobado

  - `src/gold/**`
  - `config/taxonomy.gold.json`
  - `package.json`
  - `tests/**`

### Contexto técnico

- **data_model:** cubierta
- **external_contracts:** cubierta
- **edge_cases:** cubierta
- **ui_states:** cubierta

<!-- harness:S8 -->
## S8 · Sprint 8 · CLI para clasificar un .eml (demo)

Recorte de S8 sin datos reales: CLI mínimo que lee uno o más ficheros .eml (solo texto: asunto y cuerpo), los clasifica con el mejor candidato medido en S10 (Kev con taxonomía reducida y umbral 0,40) y muestra destino, confianza, abstención y latencia, con documentación de uso. La sustitución de taxonomía y el ajuste con correos reales de la empresa quedan fuera hasta recibir esos datos. Ya no depende de S7 (imágenes).

### Scope aprobado

  - `src/classify/**`
  - `config/classify.example.json`
  - `package.json`
  - `tests/**`

### Contexto técnico

- **data_model:** cubierta
- **external_contracts:** cubierta
- **edge_cases:** cubierta
- **ui_states:** cubierta

