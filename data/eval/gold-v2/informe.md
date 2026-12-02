# Informe de evaluación · lote `gold-v2`

- Dataset: `gold-v2`
- Lote: `gold-v2` (propósito: Validación: 150 correos de validacion-1 etiquetados con las reglas de gold-v1); 121 correos
- Taxonomía: la del dataset, SHA-256 `d3a159dcb325`
- Hardware de la ejecución: AMD Ryzen 7 4800H with Radeon Graphics, 16 hilos, 15 GiB de RAM (linux). Latencia y recursos son de esta máquina, no un dimensionado.
- Umbral del resumen: **0.40** (fijado con `--threshold`; no se recomienda otro)
- Generado: 2026-12-02T02:05:38.992Z

La accuracy cuenta la abstención y el error operativo como fallo; la cobertura es respondidos / total de filas.

## Resumen

| Candidato | Modelo | Accuracy | Cobertura | Acc. respondidos | Macro-F1 | Abstención | Errores | p50 | p95 | Coste / 1.000 | ECE | Brier | Umbral recomendado |
|---|---|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|
| kev-4b-q4 | kev:4b-q4_K_M Q4_K_M | 76.9 % | 81.0 % | 94.9 % | 0.613 | 19.0 % | 0.0 % | 689 ms | 760 ms | 0.0000 $ | 0.310 | 0.171 | fijado |
| qwen2.5-3b-declarada | qwen2.5:3b-instruct Q4_K_M | 50.4 % | 62.8 % | 80.3 % | 0.417 | 37.2 % | 0.0 % | 1431 ms | 1974 ms | 0.0000 $ | 0.191 | 0.194 | fijado |
| qwen2.5-3b-logprobs | qwen2.5:3b-instruct Q4_K_M | 50.4 % | 62.8 % | 80.3 % | 0.417 | 37.2 % | 0.0 % | 1492 ms | 2042 ms | 0.0000 $ | 0.136 | 0.165 | fijado |

## kev-4b-q4

Tokens de entrada medios: 262.2; de salida: 0.0. Filas: 121. Calibración sobre 115 decisiones con bandeja elegida.

Sin ejemplos en la muestra (excluidas del macro-F1): human-resources, returns-and-exchanges.

### Por idioma

| Idioma | Correos | Accuracy | Cobertura |
|---|--:|--:|--:|
| de | 41 | 73.2 % | 75.6 % |
| en | 80 | 78.8 % | 83.8 % |

### Matriz de confusión (filas: esperada; columnas: predicha)

| esperada \ predicha | billing-and-payments | general-inquiry | human-resources | product-support | returns-and-exchanges | sales-and-pre-sales | technical-support | abstención |
|---|--:|--:|--:|--:|--:|--:|--:|--:|
| billing-and-payments | 5 | 0 | 0 | 0 | 0 | 1 | 0 | 1 |
| general-inquiry | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 3 |
| human-resources | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| product-support | 0 | 0 | 0 | 17 | 0 | 0 | 0 | 5 |
| returns-and-exchanges | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| sales-and-pre-sales | 0 | 0 | 0 | 1 | 0 | 4 | 0 | 6 |
| technical-support | 0 | 0 | 1 | 2 | 0 | 0 | 67 | 8 |

### Barrido de umbrales

| Umbral | Cobertura | Acc. respondidos | Macro-F1 |
|--:|--:|--:|--:|
| 0.00 | 95.0 % | 90.4 % | 0.731 |
| 0.05 | 95.0 % | 90.4 % | 0.731 |
| 0.10 | 95.0 % | 90.4 % | 0.731 |
| 0.15 | 95.0 % | 90.4 % | 0.731 |
| 0.20 | 95.0 % | 90.4 % | 0.731 |
| 0.25 | 95.0 % | 90.4 % | 0.731 |
| 0.30 | 90.9 % | 90.9 % | 0.614 |
| 0.35 | 86.8 % | 93.3 % | 0.617 |
| 0.40 | 81.0 % | 94.9 % | 0.613 |
| 0.45 | 76.9 % | 96.8 % | 0.589 |
| 0.50 | 71.1 % | 97.7 % | 0.571 |
| 0.55 | 58.7 % | 98.6 % | 0.474 |
| 0.60 | 47.1 % | 98.2 % | 0.384 |
| 0.65 | 37.2 % | 100.0 % | 0.291 |
| 0.70 | 31.4 % | 100.0 % | 0.179 |
| 0.75 | 19.0 % | 100.0 % | 0.091 |
| 0.80 | 8.3 % | 100.0 % | 0.045 |
| 0.85 | 0.0 % | — | 0.000 |
| 0.90 | 0.0 % | — | 0.000 |
| 0.95 | 0.0 % | — | 0.000 |

## qwen2.5-3b-declarada

Tokens de entrada medios: 328.6; de salida: 78.9. Filas: 121. Calibración sobre 76 decisiones con bandeja elegida.

Sin ejemplos en la muestra (excluidas del macro-F1): human-resources, returns-and-exchanges.

### Por idioma

| Idioma | Correos | Accuracy | Cobertura |
|---|--:|--:|--:|
| de | 41 | 63.4 % | 78.0 % |
| en | 80 | 43.8 % | 55.0 % |

### Matriz de confusión (filas: esperada; columnas: predicha)

| esperada \ predicha | billing-and-payments | general-inquiry | human-resources | product-support | returns-and-exchanges | sales-and-pre-sales | technical-support | abstención |
|---|--:|--:|--:|--:|--:|--:|--:|--:|
| billing-and-payments | 2 | 0 | 0 | 0 | 0 | 2 | 0 | 3 |
| general-inquiry | 0 | 0 | 0 | 0 | 0 | 0 | 3 | 0 |
| human-resources | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| product-support | 0 | 0 | 0 | 17 | 0 | 0 | 1 | 4 |
| returns-and-exchanges | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| sales-and-pre-sales | 0 | 0 | 0 | 7 | 0 | 2 | 1 | 1 |
| technical-support | 0 | 0 | 0 | 1 | 0 | 0 | 40 | 37 |

### Barrido de umbrales

| Umbral | Cobertura | Acc. respondidos | Macro-F1 |
|--:|--:|--:|--:|
| 0.00 | 62.8 % | 80.3 % | 0.417 |
| 0.05 | 62.8 % | 80.3 % | 0.417 |
| 0.10 | 62.8 % | 80.3 % | 0.417 |
| 0.15 | 62.8 % | 80.3 % | 0.417 |
| 0.20 | 62.8 % | 80.3 % | 0.417 |
| 0.25 | 62.8 % | 80.3 % | 0.417 |
| 0.30 | 62.8 % | 80.3 % | 0.417 |
| 0.35 | 62.8 % | 80.3 % | 0.417 |
| 0.40 | 62.8 % | 80.3 % | 0.417 |
| 0.45 | 62.8 % | 80.3 % | 0.417 |
| 0.50 | 62.8 % | 80.3 % | 0.417 |
| 0.55 | 62.8 % | 80.3 % | 0.417 |
| 0.60 | 62.8 % | 80.3 % | 0.417 |
| 0.65 | 62.8 % | 80.3 % | 0.417 |
| 0.70 | 62.8 % | 80.3 % | 0.417 |
| 0.75 | 62.8 % | 80.3 % | 0.417 |
| 0.80 | 62.8 % | 80.3 % | 0.417 |
| 0.85 | 62.8 % | 80.3 % | 0.417 |
| 0.90 | 62.8 % | 80.3 % | 0.417 |
| 0.95 | 62.8 % | 80.3 % | 0.417 |

## qwen2.5-3b-logprobs

Tokens de entrada medios: 328.6; de salida: 78.9. Filas: 121. Calibración sobre 76 decisiones con bandeja elegida.

Sin ejemplos en la muestra (excluidas del macro-F1): human-resources, returns-and-exchanges.

### Por idioma

| Idioma | Correos | Accuracy | Cobertura |
|---|--:|--:|--:|
| de | 41 | 63.4 % | 78.0 % |
| en | 80 | 43.8 % | 55.0 % |

### Matriz de confusión (filas: esperada; columnas: predicha)

| esperada \ predicha | billing-and-payments | general-inquiry | human-resources | product-support | returns-and-exchanges | sales-and-pre-sales | technical-support | abstención |
|---|--:|--:|--:|--:|--:|--:|--:|--:|
| billing-and-payments | 2 | 0 | 0 | 0 | 0 | 2 | 0 | 3 |
| general-inquiry | 0 | 0 | 0 | 0 | 0 | 0 | 3 | 0 |
| human-resources | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| product-support | 0 | 0 | 0 | 17 | 0 | 0 | 1 | 4 |
| returns-and-exchanges | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| sales-and-pre-sales | 0 | 0 | 0 | 7 | 0 | 2 | 1 | 1 |
| technical-support | 0 | 0 | 0 | 1 | 0 | 0 | 40 | 37 |

### Barrido de umbrales

| Umbral | Cobertura | Acc. respondidos | Macro-F1 |
|--:|--:|--:|--:|
| 0.00 | 62.8 % | 80.3 % | 0.417 |
| 0.05 | 62.8 % | 80.3 % | 0.417 |
| 0.10 | 62.8 % | 80.3 % | 0.417 |
| 0.15 | 62.8 % | 80.3 % | 0.417 |
| 0.20 | 62.8 % | 80.3 % | 0.417 |
| 0.25 | 62.8 % | 80.3 % | 0.417 |
| 0.30 | 62.8 % | 80.3 % | 0.417 |
| 0.35 | 62.8 % | 80.3 % | 0.417 |
| 0.40 | 62.8 % | 80.3 % | 0.417 |
| 0.45 | 62.8 % | 80.3 % | 0.417 |
| 0.50 | 62.8 % | 80.3 % | 0.417 |
| 0.55 | 60.3 % | 82.2 % | 0.414 |
| 0.60 | 59.5 % | 81.9 % | 0.408 |
| 0.65 | 59.5 % | 81.9 % | 0.408 |
| 0.70 | 58.7 % | 81.7 % | 0.402 |
| 0.75 | 57.0 % | 82.6 % | 0.398 |
| 0.80 | 55.4 % | 82.1 % | 0.353 |
| 0.85 | 51.2 % | 82.3 % | 0.290 |
| 0.90 | 49.6 % | 83.3 % | 0.284 |
| 0.95 | 42.1 % | 86.3 % | 0.242 |

