# Informe de evaluación · lote `ajuste-1`

- Dataset: `9d858efe1a53b93ec56cc37ff891f6e3376cc72a3cc3db978f09cbef07c6ba94`
- Lote: `ajuste-1` (propósito: Primer ajuste); 96 correos (submuestra con `--limit 100`)
- Taxonomía: la del dataset, SHA-256 `4c1851d90106`
- Hardware de la ejecución: AMD Ryzen 7 4800H with Radeon Graphics, 16 hilos, 15 GiB de RAM (linux). Latencia y recursos son de esta máquina, no un dimensionado.
- Umbral del resumen: **0.70** (objetivo de accuracy sobre respondidos 90 %, cobertura mínima 10 %)
- Generado: 2026-12-02T00:02:59.163Z

La accuracy cuenta la abstención y el error operativo como fallo; la cobertura es respondidos / total de filas.

## Resumen

| Candidato | Modelo | Accuracy | Cobertura | Acc. respondidos | Macro-F1 | Abstención | Errores | p50 | p95 | Coste / 1.000 | ECE | Brier | Umbral recomendado |
|---|---|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|
| kev-4b-q4 | kev:4b-q4_K_M Q4_K_M | 0.0 % | 0.0 % | — | 0.000 | 100.0 % | 0.0 % | 5881 ms | 9547 ms | 0.0000 $ | 0.104 | 0.213 | ninguno |

## kev-4b-q4

Tokens de entrada medios: 209.6; de salida: 0.0. Filas: 96. Calibración sobre 91 decisiones con bandeja elegida.

### Por idioma

| Idioma | Correos | Accuracy | Cobertura |
|---|--:|--:|--:|
| de | 41 | 0.0 % | 0.0 % |
| en | 55 | 0.0 % | 0.0 % |

### Matriz de confusión (filas: esperada; columnas: predicha)

| esperada \ predicha | billing-and-payments | customer-service | general-inquiry | human-resources | it-support | product-support | returns-and-exchanges | sales-and-pre-sales | service-outages-and-maintenance | technical-support | abstención |
|---|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|
| billing-and-payments | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 11 |
| customer-service | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 13 |
| general-inquiry | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 |
| human-resources | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 4 |
| it-support | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 13 |
| product-support | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 14 |
| returns-and-exchanges | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 6 |
| sales-and-pre-sales | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 4 |
| service-outages-and-maintenance | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 3 |
| technical-support | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 27 |

### Barrido de umbrales

| Umbral | Cobertura | Acc. respondidos | Macro-F1 |
|--:|--:|--:|--:|
| 0.00 | 94.8 % | 33.0 % | 0.178 |
| 0.05 | 94.8 % | 33.0 % | 0.178 |
| 0.10 | 94.8 % | 33.0 % | 0.178 |
| 0.15 | 94.8 % | 33.0 % | 0.178 |
| 0.20 | 93.8 % | 33.3 % | 0.178 |
| 0.25 | 87.5 % | 35.7 % | 0.181 |
| 0.30 | 77.1 % | 40.5 % | 0.191 |
| 0.35 | 58.3 % | 39.3 % | 0.172 |
| 0.40 | 35.4 % | 41.2 % | 0.140 |
| 0.45 | 29.2 % | 42.9 % | 0.139 |
| 0.50 | 11.5 % | 36.4 % | 0.083 |
| 0.55 | 3.1 % | 66.7 % | 0.031 |
| 0.60 | 1.0 % | 100.0 % | 0.017 |
| 0.65 | 1.0 % | 100.0 % | 0.017 |
| 0.70 | 0.0 % | — | 0.000 |
| 0.75 | 0.0 % | — | 0.000 |
| 0.80 | 0.0 % | — | 0.000 |
| 0.85 | 0.0 % | — | 0.000 |
| 0.90 | 0.0 % | — | 0.000 |
| 0.95 | 0.0 % | — | 0.000 |

