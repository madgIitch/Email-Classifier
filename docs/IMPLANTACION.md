# Implantación en la empresa

Plan para pasar de este prototipo a un sistema real de enrutamiento de correos. Complementa el flujo de producción del [`README.md`](../README.md) y no sustituye a los specs: cada bloque de construcción nuevo necesita su spec aprobado (ver [`HARNESS.md`](../HARNESS.md)).

## Qué ya existe y se reutiliza

- Clasificador independiente del proveedor, con umbral y abstención (`src/classifier`).
- Taxonomía configurable por JSON: la de la empresa sustituye a la de ejemplo sin tocar código.
- Runner de evaluación (`eval:run`): accuracy, cobertura, macro-F1 y umbral recomendado.
- Flujo de lotes (ajuste, validación, prueba final) que evita medir con datos ya usados para ajustar.
- CLI para ficheros `.eml` y flujo de desarrollo SDD con harness.

## Pasos

### 1. Datos y permisos (antes de escribir código)

- Acordar con legal, RGPD y seguridad qué correos se pueden usar y dónde viven. El diseño corre en local y no envía correos a servicios externos.
- Los corpus actuales son sintéticos y CC BY-NC: **no valen para uso comercial**. Antes de usar el repo en la empresa, retirar `data/prepared/` y `data/gold/` del historial.
- Exportar una muestra real de correos ya enrutados por personas (asunto, cuerpo y bandeja final). Mínimo unos cientos; mejor miles.

### 2. Taxonomía real

- Definir con los responsables de cada departamento entre 5 y 15 destinos, **sin solapes**. Con las 10 colas originales del corpus, que se solapan, todos los modelos quedaban en torno al 30 %; con 7 destinos limpios, Kev llegó al 86–89 % (ver [`DECISIONS.md`](DECISIONS.md)).
- Describir cada bandeja y añadir una opción de revisión manual.

### 3. Conjunto de oro con anotación real

- Etiquetar unos 300–500 correos reales con `gold:sample` y `gold:build` ([`EVALUACION.md`](EVALUACION.md)).
- Que dos personas etiqueten una parte, para medir el acuerdo entre anotadores. Hoy no hay ninguno medido: es el punto más débil de las cifras actuales.
- Mantener separados los lotes de ajuste, validación y prueba final.

### 4. Medir y elegir modelo y umbral

- Ejecutar `eval:run` con los datos reales sobre Kev y otros candidatos (Jev si se consigue acceso a la API, S4 pospuesto).
- Fijar el umbral sobre el lote de ajuste y confirmarlo en el de validación, sin volver a afinar.
- Medir con el hardware que dará la empresa. Las latencias actuales (0,7–8 s) son de un portátil con CPU, no un dimensionado.

### 5. Convertirlo en servicio (lo que falta construir)

Hoy solo existe el CLI para `.eml`. Falta:

- **Entrada**: conector con el sistema de correo (Exchange/Microsoft 365, Gmail, IMAP) o de tickets.
- **Servicio**: HTTP o cola que reciba el correo, lo clasifique y devuelva destino, confianza y abstención.
- **Salida**: entrega en la bandeja correcta, o a revisión manual si el modelo se abstiene.
- **Operación**: despliegue (Docker), servidor de inferencia (Ollama o vLLM, con GPU si hay volumen), logs sin texto de correos, métricas y alertas.
- **Adjuntos e imágenes** (S7): OCR o captioning si son relevantes.

### 6. Piloto en modo sombra

- Ejecutar en paralelo sin actuar: el modelo propone y las personas siguen enrutando.
- Comparar a diario con la decisión humana y ajustar el umbral.
- Pasar a producción solo con los correos que superen el umbral; el resto va a revisión manual.

### 7. Mejora continua

- Guardar las correcciones humanas como nuevos ejemplos etiquetados.
- Reevaluar periódicamente con lotes nuevos y vigilar la deriva (productos nuevos, nuevos tipos de correo).

## Orden y esfuerzo orientativo

| Fase | Pasos | Tiempo estimado |
|---|---|---|
| Datos, taxonomía y conjunto de oro | 1–3 | 2–3 semanas, sobre todo anotación |
| Medición y elección de modelo | 4 | 1 semana |
| Servicio e integración | 5 | 3–6 semanas, según el sistema de correo |
| Piloto en sombra | 6 | 4 semanas |

Son estimaciones sin validar. El coste de inferencia es marginal: Jev costaría unos 0,01 $ por cada 1.000 correos ([`COSTE-API.md`](COSTE-API.md)), y en local depende solo del hardware. El esfuerzo real está en las etiquetas y la integración.

## Próximos specs sugeridos

Abrir cada uno con `node .harness/spec.mjs interview <id>`; ninguno se implementa hasta tener `spec_approved: true`.

1. Taxonomía real de la empresa.
2. Conjunto de oro con doble anotación y medida de acuerdo.
3. Conector de entrada con el sistema de correo.
4. Servicio de clasificación con salida a bandejas y revisión manual.
5. Piloto en sombra y métricas de comparación con la decisión humana.
