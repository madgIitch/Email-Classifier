# Informe de evaluación · lote `ajuste-1`

- Dataset: `9d858efe1a53b93ec56cc37ff891f6e3376cc72a3cc3db978f09cbef07c6ba94`
- Lote: `ajuste-1` (propósito: Primer ajuste); 20 correos (submuestra con `--limit 20`)
- Taxonomía: la del dataset, SHA-256 `4c1851d90106`
- Hardware de la ejecución: AMD Ryzen 7 4800H with Radeon Graphics, 16 hilos, 15 GiB de RAM (linux). Latencia y recursos son de esta máquina, no un dimensionado.
- Umbral del resumen: **0.70** (objetivo de accuracy sobre respondidos 90 %, cobertura mínima 10 %)
- Generado: 2026-12-01T23:50:05.583Z

La accuracy cuenta la abstención y el error operativo como fallo; la cobertura es respondidos / total de filas.

## Resumen

| Candidato | Modelo | Accuracy | Cobertura | Acc. respondidos | Macro-F1 | Abstención | Errores | p50 | p95 | Coste / 1.000 | ECE | Brier | Umbral recomendado |
|---|---|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|
| qwen2.5-3b-declarada | qwen2.5:3b-instruct Q4_K_M | 30.0 % | 80.0 % | 37.5 % | 0.298 | 20.0 % | 0.0 % | 7561 ms | 12337 ms | 0.0000 $ | 0.609 | 0.613 | ninguno |
| qwen2.5-3b-logprobs | qwen2.5:3b-instruct Q4_K_M | 25.0 % | 70.0 % | 35.7 % | 0.275 | 30.0 % | 0.0 % | 7621 ms | 11229 ms | 0.0000 $ | 0.485 | 0.473 | ninguno |
| kev-4b-q4 | kev:4b-q4_K_M Q4_K_M | 0.0 % | 0.0 % | — | 0.000 | 100.0 % | 0.0 % | 5891 ms | 10348 ms | 0.0000 $ | 0.170 | 0.200 | ninguno |

## qwen2.5-3b-declarada

Tokens de entrada medios: 285.5; de salida: 77.3. Filas: 20. Calibración sobre 16 decisiones con bandeja elegida.

Sin ejemplos en la muestra (excluidas del macro-F1): billing-and-payments, general-inquiry, human-resources.

### Por idioma

| Idioma | Correos | Accuracy | Cobertura |
|---|--:|--:|--:|
| de | 9 | 44.4 % | 88.9 % |
| en | 11 | 18.2 % | 72.7 % |

### Matriz de confusión (filas: esperada; columnas: predicha)

| esperada \ predicha | billing-and-payments | customer-service | general-inquiry | human-resources | it-support | product-support | returns-and-exchanges | sales-and-pre-sales | service-outages-and-maintenance | technical-support | abstención |
|---|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|
| billing-and-payments | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| customer-service | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 1 |
| general-inquiry | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| human-resources | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| it-support | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 2 | 1 |
| product-support | 0 | 0 | 0 | 0 | 0 | 2 | 0 | 0 | 0 | 3 | 0 |
| returns-and-exchanges | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| sales-and-pre-sales | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 |
| service-outages-and-maintenance | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 1 | 0 |
| technical-support | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 2 | 2 |

### Barrido de umbrales

| Umbral | Cobertura | Acc. respondidos | Macro-F1 |
|--:|--:|--:|--:|
| 0.00 | 80.0 % | 37.5 % | 0.298 |
| 0.05 | 80.0 % | 37.5 % | 0.298 |
| 0.10 | 80.0 % | 37.5 % | 0.298 |
| 0.15 | 80.0 % | 37.5 % | 0.298 |
| 0.20 | 80.0 % | 37.5 % | 0.298 |
| 0.25 | 80.0 % | 37.5 % | 0.298 |
| 0.30 | 80.0 % | 37.5 % | 0.298 |
| 0.35 | 80.0 % | 37.5 % | 0.298 |
| 0.40 | 80.0 % | 37.5 % | 0.298 |
| 0.45 | 80.0 % | 37.5 % | 0.298 |
| 0.50 | 80.0 % | 37.5 % | 0.298 |
| 0.55 | 80.0 % | 37.5 % | 0.298 |
| 0.60 | 80.0 % | 37.5 % | 0.298 |
| 0.65 | 80.0 % | 37.5 % | 0.298 |
| 0.70 | 80.0 % | 37.5 % | 0.298 |
| 0.75 | 80.0 % | 37.5 % | 0.298 |
| 0.80 | 80.0 % | 37.5 % | 0.298 |
| 0.85 | 80.0 % | 37.5 % | 0.298 |
| 0.90 | 80.0 % | 37.5 % | 0.298 |
| 0.95 | 80.0 % | 37.5 % | 0.298 |

## qwen2.5-3b-logprobs

Tokens de entrada medios: 285.5; de salida: 80.0. Filas: 20. Calibración sobre 16 decisiones con bandeja elegida.

Sin ejemplos en la muestra (excluidas del macro-F1): billing-and-payments, general-inquiry, human-resources.

### Por idioma

| Idioma | Correos | Accuracy | Cobertura |
|---|--:|--:|--:|
| de | 9 | 44.4 % | 77.8 % |
| en | 11 | 9.1 % | 63.6 % |

### Matriz de confusión (filas: esperada; columnas: predicha)

| esperada \ predicha | billing-and-payments | customer-service | general-inquiry | human-resources | it-support | product-support | returns-and-exchanges | sales-and-pre-sales | service-outages-and-maintenance | technical-support | abstención |
|---|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|
| billing-and-payments | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| customer-service | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 1 |
| general-inquiry | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| human-resources | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| it-support | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 2 | 1 |
| product-support | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 3 | 1 |
| returns-and-exchanges | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 |
| sales-and-pre-sales | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 |
| service-outages-and-maintenance | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 1 | 0 |
| technical-support | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 2 | 2 |

### Barrido de umbrales

| Umbral | Cobertura | Acc. respondidos | Macro-F1 |
|--:|--:|--:|--:|
| 0.00 | 80.0 % | 37.5 % | 0.298 |
| 0.05 | 80.0 % | 37.5 % | 0.298 |
| 0.10 | 80.0 % | 37.5 % | 0.298 |
| 0.15 | 80.0 % | 37.5 % | 0.298 |
| 0.20 | 80.0 % | 37.5 % | 0.298 |
| 0.25 | 80.0 % | 37.5 % | 0.298 |
| 0.30 | 80.0 % | 37.5 % | 0.298 |
| 0.35 | 80.0 % | 37.5 % | 0.298 |
| 0.40 | 80.0 % | 37.5 % | 0.298 |
| 0.45 | 80.0 % | 37.5 % | 0.298 |
| 0.50 | 80.0 % | 37.5 % | 0.298 |
| 0.55 | 70.0 % | 35.7 % | 0.275 |
| 0.60 | 70.0 % | 35.7 % | 0.275 |
| 0.65 | 70.0 % | 35.7 % | 0.275 |
| 0.70 | 70.0 % | 35.7 % | 0.275 |
| 0.75 | 70.0 % | 35.7 % | 0.275 |
| 0.80 | 60.0 % | 41.7 % | 0.283 |
| 0.85 | 55.0 % | 45.5 % | 0.290 |
| 0.90 | 45.0 % | 55.6 % | 0.302 |
| 0.95 | 30.0 % | 50.0 % | 0.226 |

## kev-4b-q4

Tokens de entrada medios: 204.9; de salida: 0.0. Filas: 20. Calibración sobre 19 decisiones con bandeja elegida.

Sin ejemplos en la muestra (excluidas del macro-F1): billing-and-payments, general-inquiry, human-resources.

### Por idioma

| Idioma | Correos | Accuracy | Cobertura |
|---|--:|--:|--:|
| de | 9 | 0.0 % | 0.0 % |
| en | 11 | 0.0 % | 0.0 % |

### Matriz de confusión (filas: esperada; columnas: predicha)

| esperada \ predicha | billing-and-payments | customer-service | general-inquiry | human-resources | it-support | product-support | returns-and-exchanges | sales-and-pre-sales | service-outages-and-maintenance | technical-support | abstención |
|---|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|
| billing-and-payments | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| customer-service | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 2 |
| general-inquiry | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| human-resources | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| it-support | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 4 |
| product-support | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 5 |
| returns-and-exchanges | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 |
| sales-and-pre-sales | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 |
| service-outages-and-maintenance | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 2 |
| technical-support | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 5 |

### Barrido de umbrales

| Umbral | Cobertura | Acc. respondidos | Macro-F1 |
|--:|--:|--:|--:|
| 0.00 | 95.0 % | 26.3 % | 0.310 |
| 0.05 | 95.0 % | 26.3 % | 0.310 |
| 0.10 | 95.0 % | 26.3 % | 0.310 |
| 0.15 | 95.0 % | 26.3 % | 0.310 |
| 0.20 | 90.0 % | 27.8 % | 0.310 |
| 0.25 | 90.0 % | 27.8 % | 0.310 |
| 0.30 | 70.0 % | 35.7 % | 0.324 |
| 0.35 | 55.0 % | 36.4 % | 0.302 |
| 0.40 | 35.0 % | 28.6 % | 0.238 |
| 0.45 | 35.0 % | 28.6 % | 0.238 |
| 0.50 | 10.0 % | 50.0 % | 0.143 |
| 0.55 | 0.0 % | — | 0.000 |
| 0.60 | 0.0 % | — | 0.000 |
| 0.65 | 0.0 % | — | 0.000 |
| 0.70 | 0.0 % | — | 0.000 |
| 0.75 | 0.0 % | — | 0.000 |
| 0.80 | 0.0 % | — | 0.000 |
| 0.85 | 0.0 % | — | 0.000 |
| 0.90 | 0.0 % | — | 0.000 |
| 0.95 | 0.0 % | — | 0.000 |

