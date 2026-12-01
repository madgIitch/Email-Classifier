# Estimación de coste de la API de Jev (sin integrarla)

Para este prototipo no se integra la API alojada (S4). Kev-4B funciona igual que Jev (modelo de decisión por `/v1/systemone`, salida de probabilidades sin generar texto), así que el comportamiento ya está demostrado en local y el coste de la API se estima con un cálculo.

## Precio publicado

- **0,042 $ por millón de tokens de entrada; la salida es gratis** (`output_tokens` aparece en `usage` pero no se cobra). Fuentes: [OpenRouter, Jev 1.13](https://openrouter.ai/models/typesafe/jev-1.13), [eesel.ai](https://www.eesel.ai/blog/typesafe-jev-pricing), [flaviocopes.com](https://flaviocopes.com/jev-pricing/). Algunos agregadores lo redondean a 0,04 $ ([Maxim](https://www.getmaxim.ai/bifrost/llm-cost-calculator/provider/typesafe.md)).
- **Sin confirmar en la web oficial de TypeSafe**: no se encontró una página de precios propia. Un listado de [OrcaRouter](https://www.orcarouter.ai/providers/typesafe) muestra para `jev-1.14` un precio de salida igual al de entrada, y contradice al resto. Confirmar en la consola de TypeSafe antes de presupuestar.
- Vía intermediario ([Requesty](https://www.requesty.ai/models/typesafe)): mismo precio más un 5 % en su plan de pago por uso.

## Tokens de entrada por correo (medidos)

Se midió con Kev (`usage.input_tokens`) sobre 40 correos del lote abierto `ajuste-1` del dataset de S2 (572 correos, 442 caracteres de media, p95 749), con las 10 bandejas de la taxonomía y la opción `__none__` en el prompt:

| | tokens de entrada |
|---|--:|
| media | 208 |
| p50 | 204 |
| p95 | 328 |
| máx. | 350 |

El recuento incluye asunto, cuerpo y las 10 etiquetas de bandeja, que viajan en cada petición. El tokenizador de Jev puede contar distinto que el de Kev: es una aproximación.

## Coste

| Escenario | tokens/correo | 1.000 correos | 100.000 correos | 1.000.000 correos |
|---|--:|--:|--:|--:|
| Medido, media | 208 | 0,0087 $ | 0,87 $ | 8,74 $ |
| Medido, p95 | 328 | 0,0138 $ | 1,38 $ | 13,78 $ |
| Correos 2,5 veces más largos | 500 | 0,021 $ | 2,10 $ | 21,00 $ |
| Hilos largos con adjuntos en texto | 2.000 | 0,084 $ | 8,40 $ | 84,00 $ |

Cálculo: `tokens × 0,042 / 1.000.000 × nº de correos`. Los reintentos de S3 por respuesta inválida multiplican como mucho por 2 el coste de esos correos, y son raros. Con intermediario como Requesty, añadir un 5 %.

**Orden de magnitud: unos 0,01 $ por cada 1.000 correos** con el tamaño de este dataset. El coste de tokens es casi irrelevante frente al de personal o infraestructura. Las imágenes (S7) irían por OCR o descripción y su coste dependería de esa herramienta, que no entra en esta estimación.

## Limitaciones

- Es una estimación con precios de fuentes secundarias y un tokenizador distinto.
- No cubre latencia, límites de tasa ni condiciones del contrato. Tampoco cubre el coste de ejecutar en local, que depende del hardware que dé la empresa.
