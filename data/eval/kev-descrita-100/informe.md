# Informe de evaluación · lote `ajuste-1`

- Dataset: `9d858efe1a53b93ec56cc37ff891f6e3376cc72a3cc3db978f09cbef07c6ba94`
- Lote: `ajuste-1` (propósito: Primer ajuste); 96 correos (submuestra con `--limit 100`)
- Taxonomía: alternativa (mismos ids, etiquetas distintas), SHA-256 `34b101619da4`
- Hardware de la ejecución: AMD Ryzen 7 4800H with Radeon Graphics, 16 hilos, 15 GiB de RAM (linux). Latencia y recursos son de esta máquina, no un dimensionado.
- Umbral del resumen: **0.70** (objetivo de accuracy sobre respondidos 90 %, cobertura mínima 10 %)
- Generado: 2026-12-02T00:27:42.399Z

La accuracy cuenta la abstención y el error operativo como fallo; la cobertura es respondidos / total de filas.

## Resumen

| Candidato | Modelo | Accuracy | Cobertura | Acc. respondidos | Macro-F1 | Abstención | Errores | p50 | p95 | Coste / 1.000 | ECE | Brier | Umbral recomendado |
|---|---|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|
| kev-4b-q4 | kev:4b-q4_K_M Q4_K_M | 1.0 % | 1.0 % | 100.0 % | 0.017 | 99.0 % | 0.0 % | 11890 ms | 15486 ms | 0.0000 $ | 0.124 | 0.239 | ninguno |

## kev-4b-q4

Tokens de entrada medios: 341.6; de salida: 0.0. Filas: 96. Calibración sobre 94 decisiones con bandeja elegida.

### Por idioma

| Idioma | Correos | Accuracy | Cobertura |
|---|--:|--:|--:|
| de | 41 | 0.0 % | 0.0 % |
| en | 55 | 1.8 % | 1.8 % |

### Matriz de confusión (filas: esperada; columnas: predicha)

| esperada \ predicha | billing-and-payments | customer-service | general-inquiry | human-resources | it-support | product-support | returns-and-exchanges | sales-and-pre-sales | service-outages-and-maintenance | technical-support | abstención |
|---|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|
| billing-and-payments | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 10 |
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
| 0.00 | 97.9 % | 31.9 % | 0.228 |
| 0.05 | 97.9 % | 31.9 % | 0.228 |
| 0.10 | 97.9 % | 31.9 % | 0.228 |
| 0.15 | 97.9 % | 31.9 % | 0.228 |
| 0.20 | 97.9 % | 31.9 % | 0.228 |
| 0.25 | 93.8 % | 32.2 % | 0.223 |
| 0.30 | 76.0 % | 31.5 % | 0.186 |
| 0.35 | 63.5 % | 31.1 % | 0.159 |
| 0.40 | 42.7 % | 31.7 % | 0.137 |
| 0.45 | 31.3 % | 33.3 % | 0.116 |
| 0.50 | 21.9 % | 33.3 % | 0.070 |
| 0.55 | 14.6 % | 28.6 % | 0.052 |
| 0.60 | 10.4 % | 40.0 % | 0.053 |
| 0.65 | 4.2 % | 50.0 % | 0.031 |
| 0.70 | 1.0 % | 100.0 % | 0.017 |
| 0.75 | 0.0 % | — | 0.000 |
| 0.80 | 0.0 % | — | 0.000 |
| 0.85 | 0.0 % | — | 0.000 |
| 0.90 | 0.0 % | — | 0.000 |
| 0.95 | 0.0 % | — | 0.000 |

