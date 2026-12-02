# Email Classifier

Prototipo que decide **a qué bandeja o departamento derivar un correo** a partir de su asunto y su cuerpo, o se **abstiene** cuando no está seguro. Compara modelos de decisión y de pesos abiertos que se ejecutan **en local**, sin enviar correos a servicios externos.

> **Estado:** prototipo. Solo texto (sin imágenes). Las cifras salen de un conjunto pequeño etiquetado por el agente y aprobado en principio por una persona (sin corregir etiqueta a etiqueta); sirven para comparar modelos, no como promesa de acierto con correos reales. Ver [Resultados](#resultados).

## Prueba rápida

Requisitos: Node.js ≥ 22.18, Corepack y [Ollama](https://ollama.com) con el modelo `kev:4b-q4_K_M` (ver [`docs/SYSTEMONE-MODEL.md`](docs/SYSTEMONE-MODEL.md)).

```bash
corepack pnpm install --frozen-lockfile
ollama serve &                                   # si no está ya en marcha
corepack pnpm classify -- docs/ejemplos-eml/*.eml
```

```
docs/ejemplos-eml/factura-duplicada.eml → billing-and-payments (confianza 0.84, 9557 ms)
  asunto: Cobro duplicado en mi factura de noviembre
docs/ejemplos-eml/presupuesto-demo.eml → sales-and-pre-sales (confianza 0.86, 604 ms)
  aviso: 1 adjunto(s) ignorado(s) (solo texto)
```

La primera llamada tarda unos 45 s por la carga del modelo. Detalles en [`docs/CLASIFICAR.md`](docs/CLASIFICAR.md).

## Cómo funcionaría

El flujo que se propone para producción. Las cajas continuas **ya existen y están probadas** en este repositorio; las discontinuas son lo que habría que construir con los datos y sistemas reales de la empresa.

```mermaid
flowchart LR
    A["Correo entrante"]:::todo -.-> B["Extraer asunto y cuerpo<br/>parser .eml"]
    B --> C["Clasificador<br/>modelo local + taxonomía"]
    C --> D{"Confianza ≥ umbral"}
    D -- sí --> E["Bandeja o departamento<br/>destino"]:::todo
    D -- no --> F["Revisión manual<br/>abstención"]:::todo
    E -.-> G["Entregar en el sistema<br/>de correo o tickets"]:::todo
    F -.-> G
    F -.-> H["Correcciones humanas<br/>nuevos ejemplos etiquetados"]:::todo
    H -.-> I
    subgraph Mejora["Ajuste y medición, ya implementado"]
        I["Conjunto etiquetado"] --> J["eval:run"]
        J --> K["Informe: accuracy, cobertura,<br/>macro-F1, umbral recomendado"]
    end
    K -.->|elige el umbral y el modelo| C
    classDef todo stroke-dasharray: 5 5,fill:#f6f6f6,color:#555;
```

**Idea clave:** el modelo no decide siempre. Si no está seguro, **se abstiene** y el correo va a una persona. El umbral reparte el trabajo entre ambos: a 0,40, en el lote de validación, Kev resolvió solo el 81 % de los correos con un 95 % de acierto sobre ellos, y el 19 % restante pasó a revisión.

### Componentes

```mermaid
flowchart TB
    subgraph Entrada
        EML[".eml<br/>src/classify"]
        LOT["Lotes JSONL<br/>src/dataset, src/gold"]
    end
    subgraph Núcleo
        TAX["Taxonomía configurable<br/>config/*.json"]
        CLS["Clasificador<br/>src/classifier<br/>prompt, validación, umbral"]
    end
    subgraph Proveedores["Proveedores intercambiables"]
        SO["systemone<br/>Kev, Laya"]
        LO["local<br/>Qwen y otros por Ollama"]
        JEV["Jev, alojado<br/>pendiente"]:::todo
    end
    EVAL["Evaluación<br/>src/eval"]
    OUT["results.jsonl e informe.md"]
    EML --> CLS
    LOT --> EVAL
    EVAL --> CLS
    TAX --> CLS
    CLS --> SO
    CLS --> LO
    CLS -.-> JEV
    EVAL --> OUT
    classDef todo stroke-dasharray: 5 5,fill:#f6f6f6,color:#555;
```

Cambiar de modelo o de proveedor es cambiar una línea de configuración: el clasificador solo depende de un contrato (`decide()`), y la taxonomía de la empresa sustituye a la de ejemplo con solo editar un JSON.

### Cómo se mide sin engañarse

```mermaid
flowchart LR
    R["Corpus público<br/>reparto reproducible"] --> AJ["Lote de ajuste<br/>etiquetas, prompt y umbral"]
    R --> VA["Lote de validación<br/>solo se mide, nunca se ajusta"]
    R --> FI["Prueba final<br/>reservada"]
    AJ -->|se fija el umbral| VA
    VA -->|si se usa para ajustar,<br/>se retira| X["Retirado de evaluación"]
```

Cada lote se abre y se registra con su propósito. Un lote usado para ajustar deja de valer como medida. Por eso las cifras de `gold-v1` (ajuste) y `gold-v2` (validación) se reportan por separado.

## Resultados

Medidos con el propio runner (`eval:run`) sobre dos lotes distintos del mismo corpus, con una taxonomía reducida de 7 destinos. `gold-v1` (132 correos, de `ajuste-1`) sirvió para elegir el umbral; `gold-v2` (121 correos, de `validacion-1`) es un lote **que no se usó para ajustar nada** y se midió con el umbral ya fijado en 0,40. La clase mayoritaria da el 56 % en `gold-v1` y el 64,5 % en `gold-v2`.

| Candidato | Accuracy a umbral 0 (v1 / v2) | A umbral 0,40: cobertura | A 0,40: acierto sobre lo que responde (v1 / v2) |
|---|--:|--:|--:|
| **Kev 4B Q4** | **88,6 % / 86,0 %** | 80 % / 81 % | **96 % / 94,9 %** |
| Qwen 2.5 3B | 44,7 % / 50,4 % | 64 % / 63 % | 69 % / 80 % |

Kev mantiene el resultado en el lote de validación. Con el umbral 0,40 resuelve solo cuatro de cada cinco correos con un 95 % de acierto y deriva el resto a una persona. Qwen 3B queda por debajo de la clase mayoritaria. Detalle, matrices y latencias en [`docs/DECISIONS.md`](docs/DECISIONS.md).

**Límites, sin adornos**

- Las etiquetas de `gold-v1` las propuso el agente y el dev las aprobó en principio; las de `gold-v2` también las propuso el agente y el dev las revisó y las dio por buenas, sin cambios. Ninguna tiene una segunda anotación independiente: no hay acuerdo entre anotadores medido.
- Los conjuntos son pequeños y desbalanceados (más de la mitad es soporte técnico), sin ejemplos de varias clases, y vienen de un corpus sintético de tickets: no son correos reales ni una prueba final.
- Con las 10 colas originales del corpus (que se solapan) todos los modelos quedaban en torno al 30 %. Eso apunta a la calidad de las etiquetas, no solo a los modelos.
- Latencias de un portátil con CPU (Ryzen 7 4800H, 15 GiB), entre 0,7 y 8 s por correo según la carga: no son un dimensionado.

Conclusiones y trazabilidad completas en [`docs/DECISIONS.md`](docs/DECISIONS.md).

## Cómo está organizado

```
src/
  domain.ts, taxonomy.ts      contratos (Email, Taxonomy, Decision) y carga de la taxonomía
  classifier/                 clasificador independiente del proveedor (umbral, abstención, validación)
    providers/local/          modelos de chat locales (Ollama, llama.cpp, vLLM)
    providers/systemone/      modelos de decisión (Kev, Laya) por /v1/systemone
  dataset/                    descarga, normalización y lotes reproducibles de los corpus públicos
  eval/                       runner de evaluación e informes (accuracy, macro-F1, umbrales, coste…)
  gold/                       conjunto de oro etiquetado a mano
  classify/                   CLI para clasificar ficheros .eml
config/                       ejemplos de taxonomía, proveedores, evaluación y CLI
docs/                         documentación y memoria durable del proyecto
spec/  progress/  .harness/   flujo de desarrollo por specs (SDD)
tests/                        pruebas deterministas, sin red ni modelos
```

## Comandos

| Comando | Para qué |
|---|---|
| `corepack pnpm classify -- <fichero.eml…>` | Clasificar correos ([`CLASIFICAR.md`](docs/CLASIFICAR.md)) |
| `corepack pnpm eval:run -- --config … --batch …` | Evaluar candidatos sobre un lote ([`EVALUACION.md`](docs/EVALUACION.md)) |
| `corepack pnpm eval:report -- --run …` | Regenerar el informe desde `results.jsonl` |
| `corepack pnpm gold:sample` / `gold:build` | Muestrear y construir el conjunto de oro |
| `corepack pnpm dataset:download` / `prepare` / `open` | Corpus y lotes ([`CONVENTIONS.md`](docs/CONVENTIONS.md)) |
| `corepack pnpm typecheck` / `lint` / `test` | Gates de calidad |

## Datos y licencias

Los corpus (tickets de [Tobi Bueck](https://huggingface.co/datasets/Tobi-Bueck/customer-support-tickets), CC BY-NC 4.0, y Enron anotado de UC Berkeley) se descargan a `data/raw/`, que **git ignora** y se re-descarga con `dataset:download`. Los modelos (`data/models/`, ~9 GB) tampoco se versionan.

Este repositorio es **privado** y versiona solo los derivados pequeños: `data/prepared/` (lote `ajuste-1`), `data/gold/` (conjunto de oro) y `data/eval/` (resultados e informes). Contienen texto de correos de Tobi Bueck (uso no comercial, con atribución). **Si el repositorio se hace público o se usa con fines comerciales, hay que retirar `data/prepared/` y `data/gold/` del historial.** Los correos de `docs/ejemplos-eml/` son sintéticos.

## Documentación

- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) · componentes y contratos
- [`docs/DECISIONS.md`](docs/DECISIONS.md) · decisiones y resultados de cada experimento
- [`docs/CLASIFICAR.md`](docs/CLASIFICAR.md) · CLI `classify`
- [`docs/EVALUACION.md`](docs/EVALUACION.md) · evaluación, métricas y conjunto de oro
- [`docs/SYSTEMONE-MODEL.md`](docs/SYSTEMONE-MODEL.md) y [`docs/LOCAL-MODEL.md`](docs/LOCAL-MODEL.md) · modelos y requisitos
- [`docs/COSTE-API.md`](docs/COSTE-API.md) · coste de un proveedor alojado (Jev)
- [`docs/IMPLANTACION.md`](docs/IMPLANTACION.md) · plan para llevarlo a producción en la empresa
- [`docs/CONVENTIONS.md`](docs/CONVENTIONS.md) · convenciones y preparación del dataset
- [`HARNESS.md`](HARNESS.md) · flujo de trabajo por specs

## Pendiente

- Un lote de validación etiquetado igual para una cifra defendible.
- Taxonomía y correos reales de la empresa (sustituyen a los de ejemplo con solo cambiar la configuración).
- Adaptador Jev (S4, apartado: falta acceso a la API) e imágenes (S7).
