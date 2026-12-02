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

## Resultados

Medidos con el propio runner (`eval:run`) sobre `gold-v1`: 132 correos de `ajuste-1` con una taxonomía reducida de 7 destinos. La clase mayoritaria (`technical-support`) da el 56 %.

| Candidato | Accuracy | Cobertura | Acc. sobre respondidos | p50 (CPU) |
|---|--:|--:|--:|--:|
| **Kev 4B Q4** | **88,6 %** | 97,7 % | 90,7 % | 5,4 s |
| Qwen 2.5 3B (confianza declarada) | 44,7 % | 64,4 % | 69,4 % | 8,1 s |
| Qwen 2.5 3B (logprobs) | 44,7 % | 64,4 % | 69,4 % | 7,5 s |

Con umbral 0,40 Kev responde el 80 % de los correos con un 96 % de acierto sobre los respondidos.

**Límites, sin adornos**

- Las etiquetas las propuso el agente y el dev las revisó y aprobó en principio (`reviewed: true`), sin una segunda anotación independiente: no se ha medido el acuerdo entre anotadores.
- El conjunto es pequeño y desbalanceado (74 de 132 son soporte técnico) y sale de `ajuste`: no es una prueba final.
- Con las 10 colas originales del corpus (que se solapan) todos los modelos quedaban en torno al 30 %. Eso apunta a la calidad de las etiquetas, no solo a los modelos.
- Latencias medidas en un portátil con CPU (Ryzen 7 4800H, 15 GiB), no un dimensionado.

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
- [`docs/CONVENTIONS.md`](docs/CONVENTIONS.md) · convenciones y preparación del dataset
- [`HARNESS.md`](HARNESS.md) · flujo de trabajo por specs

## Pendiente

- Un lote de validación etiquetado igual para una cifra defendible.
- Taxonomía y correos reales de la empresa (sustituyen a los de ejemplo con solo cambiar la configuración).
- Adaptador Jev (S4, apartado: falta acceso a la API) e imágenes (S7).
