# Informe de evaluación · lote `gold-v1`

- Dataset: `gold-v1`
- Lote: `gold-v1` (propósito: Conjunto de oro: 150 correos de ajuste-1 con taxonomía reducida); 132 correos
- Taxonomía: la del dataset, SHA-256 `d3a159dcb325`
- Hardware de la ejecución: AMD Ryzen 7 4800H with Radeon Graphics, 16 hilos, 15 GiB de RAM (linux). Latencia y recursos son de esta máquina, no un dimensionado.
- Umbral del resumen: **0.40** (fijado con `--threshold`; no se recomienda otro)
- Generado: 2026-12-02T01:38:50.648Z

La accuracy cuenta la abstención y el error operativo como fallo; la cobertura es respondidos / total de filas.

## Resumen

| Candidato | Modelo | Accuracy | Cobertura | Acc. respondidos | Macro-F1 | Abstención | Errores | p50 | p95 | Coste / 1.000 | ECE | Brier | Umbral recomendado |
|---|---|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|
| qwen2.5-3b-declarada | qwen2.5:3b-instruct Q4_K_M | 44.7 % | 64.4 % | 69.4 % | 0.460 | 35.6 % | 0.0 % | 8076 ms | 11804 ms | 0.0000 $ | 0.299 | 0.299 | fijado |
| qwen2.5-3b-logprobs | qwen2.5:3b-instruct Q4_K_M | 44.7 % | 64.4 % | 69.4 % | 0.460 | 35.6 % | 0.0 % | 7484 ms | 11036 ms | 0.0000 $ | 0.238 | 0.238 | fijado |
| kev-4b-q4 | kev:4b-q4_K_M Q4_K_M | 77.3 % | 80.3 % | 96.2 % | 0.648 | 19.7 % | 0.0 % | 5408 ms | 6768 ms | 0.0000 $ | 0.343 | 0.197 | fijado |

## qwen2.5-3b-declarada

Tokens de entrada medios: 342.1; de salida: 83.9. Filas: 132. Calibración sobre 85 decisiones con bandeja elegida.

Sin ejemplos en la muestra (excluidas del macro-F1): returns-and-exchanges.

### Por idioma

| Idioma | Correos | Accuracy | Cobertura |
|---|--:|--:|--:|
| de | 59 | 50.8 % | 78.0 % |
| en | 73 | 39.7 % | 53.4 % |

### Matriz de confusión (filas: esperada; columnas: predicha)

| esperada \ predicha | billing-and-payments | general-inquiry | human-resources | product-support | returns-and-exchanges | sales-and-pre-sales | technical-support | abstención |
|---|--:|--:|--:|--:|--:|--:|--:|--:|
| billing-and-payments | 4 | 0 | 0 | 0 | 0 | 3 | 3 | 4 |
| general-inquiry | 0 | 0 | 0 | 0 | 0 | 0 | 2 | 0 |
| human-resources | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| product-support | 0 | 0 | 0 | 17 | 0 | 0 | 6 | 4 |
| returns-and-exchanges | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| sales-and-pre-sales | 0 | 0 | 0 | 12 | 0 | 1 | 0 | 1 |
| technical-support | 0 | 0 | 0 | 0 | 0 | 0 | 36 | 38 |

### Barrido de umbrales

| Umbral | Cobertura | Acc. respondidos | Macro-F1 |
|--:|--:|--:|--:|
| 0.00 | 64.4 % | 69.4 % | 0.460 |
| 0.05 | 64.4 % | 69.4 % | 0.460 |
| 0.10 | 64.4 % | 69.4 % | 0.460 |
| 0.15 | 64.4 % | 69.4 % | 0.460 |
| 0.20 | 64.4 % | 69.4 % | 0.460 |
| 0.25 | 64.4 % | 69.4 % | 0.460 |
| 0.30 | 64.4 % | 69.4 % | 0.460 |
| 0.35 | 64.4 % | 69.4 % | 0.460 |
| 0.40 | 64.4 % | 69.4 % | 0.460 |
| 0.45 | 64.4 % | 69.4 % | 0.460 |
| 0.50 | 64.4 % | 69.4 % | 0.460 |
| 0.55 | 64.4 % | 69.4 % | 0.460 |
| 0.60 | 64.4 % | 69.4 % | 0.460 |
| 0.65 | 64.4 % | 69.4 % | 0.460 |
| 0.70 | 64.4 % | 69.4 % | 0.460 |
| 0.75 | 64.4 % | 69.4 % | 0.460 |
| 0.80 | 64.4 % | 69.4 % | 0.460 |
| 0.85 | 64.4 % | 69.4 % | 0.460 |
| 0.90 | 64.4 % | 69.4 % | 0.460 |
| 0.95 | 64.4 % | 69.4 % | 0.460 |

## qwen2.5-3b-logprobs

Tokens de entrada medios: 342.1; de salida: 83.8. Filas: 132. Calibración sobre 85 decisiones con bandeja elegida.

Sin ejemplos en la muestra (excluidas del macro-F1): returns-and-exchanges.

### Por idioma

| Idioma | Correos | Accuracy | Cobertura |
|---|--:|--:|--:|
| de | 59 | 50.8 % | 78.0 % |
| en | 73 | 39.7 % | 53.4 % |

### Matriz de confusión (filas: esperada; columnas: predicha)

| esperada \ predicha | billing-and-payments | general-inquiry | human-resources | product-support | returns-and-exchanges | sales-and-pre-sales | technical-support | abstención |
|---|--:|--:|--:|--:|--:|--:|--:|--:|
| billing-and-payments | 4 | 0 | 0 | 0 | 0 | 3 | 3 | 4 |
| general-inquiry | 0 | 0 | 0 | 0 | 0 | 0 | 2 | 0 |
| human-resources | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| product-support | 0 | 0 | 0 | 17 | 0 | 0 | 6 | 4 |
| returns-and-exchanges | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| sales-and-pre-sales | 0 | 0 | 0 | 12 | 0 | 1 | 0 | 1 |
| technical-support | 0 | 0 | 0 | 0 | 0 | 0 | 36 | 38 |

### Barrido de umbrales

| Umbral | Cobertura | Acc. respondidos | Macro-F1 |
|--:|--:|--:|--:|
| 0.00 | 64.4 % | 69.4 % | 0.460 |
| 0.05 | 64.4 % | 69.4 % | 0.460 |
| 0.10 | 64.4 % | 69.4 % | 0.460 |
| 0.15 | 64.4 % | 69.4 % | 0.460 |
| 0.20 | 64.4 % | 69.4 % | 0.460 |
| 0.25 | 64.4 % | 69.4 % | 0.460 |
| 0.30 | 64.4 % | 69.4 % | 0.460 |
| 0.35 | 64.4 % | 69.4 % | 0.460 |
| 0.40 | 64.4 % | 69.4 % | 0.460 |
| 0.45 | 64.4 % | 69.4 % | 0.460 |
| 0.50 | 64.4 % | 69.4 % | 0.460 |
| 0.55 | 63.6 % | 70.2 % | 0.460 |
| 0.60 | 60.6 % | 71.3 % | 0.458 |
| 0.65 | 59.1 % | 70.5 % | 0.438 |
| 0.70 | 58.3 % | 70.1 % | 0.434 |
| 0.75 | 56.1 % | 70.3 % | 0.428 |
| 0.80 | 53.8 % | 71.8 % | 0.414 |
| 0.85 | 50.0 % | 75.8 % | 0.418 |
| 0.90 | 43.9 % | 84.5 % | 0.422 |
| 0.95 | 35.6 % | 87.2 % | 0.389 |

## kev-4b-q4

Tokens de entrada medios: 268.1; de salida: 0.0. Filas: 132. Calibración sobre 129 decisiones con bandeja elegida.

Sin ejemplos en la muestra (excluidas del macro-F1): returns-and-exchanges.

### Por idioma

| Idioma | Correos | Accuracy | Cobertura |
|---|--:|--:|--:|
| de | 59 | 74.6 % | 79.7 % |
| en | 73 | 79.5 % | 80.8 % |

### Matriz de confusión (filas: esperada; columnas: predicha)

| esperada \ predicha | billing-and-payments | general-inquiry | human-resources | product-support | returns-and-exchanges | sales-and-pre-sales | technical-support | abstención |
|---|--:|--:|--:|--:|--:|--:|--:|--:|
| billing-and-payments | 10 | 0 | 0 | 0 | 0 | 1 | 0 | 3 |
| general-inquiry | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 2 |
| human-resources | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| product-support | 0 | 0 | 0 | 18 | 0 | 0 | 0 | 9 |
| returns-and-exchanges | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| sales-and-pre-sales | 0 | 0 | 0 | 1 | 0 | 3 | 0 | 10 |
| technical-support | 0 | 0 | 0 | 2 | 0 | 0 | 70 | 2 |

### Barrido de umbrales

| Umbral | Cobertura | Acc. respondidos | Macro-F1 |
|--:|--:|--:|--:|
| 0.00 | 97.7 % | 90.7 % | 0.735 |
| 0.05 | 97.7 % | 90.7 % | 0.735 |
| 0.10 | 97.7 % | 90.7 % | 0.735 |
| 0.15 | 97.7 % | 90.7 % | 0.735 |
| 0.20 | 97.7 % | 90.7 % | 0.735 |
| 0.25 | 97.7 % | 90.7 % | 0.735 |
| 0.30 | 95.5 % | 91.3 % | 0.720 |
| 0.35 | 87.9 % | 95.7 % | 0.696 |
| 0.40 | 80.3 % | 96.2 % | 0.648 |
| 0.45 | 72.7 % | 95.8 % | 0.574 |
| 0.50 | 60.6 % | 97.5 % | 0.532 |
| 0.55 | 47.0 % | 96.8 % | 0.491 |
| 0.60 | 37.9 % | 98.0 % | 0.455 |
| 0.65 | 31.8 % | 97.6 % | 0.406 |
| 0.70 | 22.0 % | 100.0 % | 0.343 |
| 0.75 | 17.4 % | 100.0 % | 0.306 |
| 0.80 | 9.8 % | 100.0 % | 0.232 |
| 0.85 | 0.8 % | 100.0 % | 0.167 |
| 0.90 | 0.0 % | — | 0.000 |
| 0.95 | 0.0 % | — | 0.000 |

