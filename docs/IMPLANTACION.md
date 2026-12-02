# Implantación en la empresa

Plan para pasar de este prototipo a un sistema real de enrutamiento de correos. Complementa el flujo de producción del [`README.md`](../README.md) y no sustituye a los specs: cada bloque de construcción nuevo necesita su spec aprobado (ver [`HARNESS.md`](../HARNESS.md)).

## Qué ya existe y se reutiliza

- Clasificador independiente del proveedor, con umbral y abstención (`src/classifier`).
- Taxonomía configurable por JSON: la de la empresa sustituye a la de ejemplo sin tocar código.
- Runner de evaluación (`eval:run`): accuracy, cobertura, macro-F1 y umbral recomendado.
- Flujo de lotes (ajuste, validación, prueba final) que evita medir con datos ya usados para ajustar.
- CLI para ficheros `.eml` y flujo de desarrollo SDD con harness.

## Visión general

```mermaid
flowchart LR
    P1["1 Datos y permisos"] --> P2["2 Taxonomía real"]
    P2 --> P3["3 Conjunto de oro<br/>doble anotación"]
    P3 --> P4["4 Medir y fijar<br/>modelo y umbral"]
    P4 --> P5["5 Servicio e integración"]:::todo
    P5 --> P6["6 Piloto en sombra"]:::todo
    P6 --> P7["7 Mejora continua"]:::todo
    P7 -.->|nuevos ejemplos| P4
    classDef todo stroke-dasharray: 5 5,fill:#f6f6f6,color:#555;
```

Las cajas discontinuas son lo que aún no existe en el repositorio.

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

```mermaid
flowchart LR
    IN["Sistema de correo<br/>Exchange, Gmail, IMAP"]:::todo --> SV["Servicio de clasificación"]:::todo
    SV --> CL["Clasificador<br/>modelo local + taxonomía"]
    CL --> TH{"Confianza ≥ umbral"}
    TH -- sí --> OUT["Bandeja destino"]:::todo
    TH -- no --> REV["Revisión manual"]:::todo
    classDef todo stroke-dasharray: 5 5,fill:#f6f6f6,color:#555;
```

### 6. Piloto en modo sombra

- Ejecutar en paralelo sin actuar: el modelo propone y las personas siguen enrutando.
- Comparar a diario con la decisión humana y ajustar el umbral.
- Pasar a producción solo con los correos que superen el umbral; el resto va a revisión manual.

### 7. Mejora continua

- Guardar las correcciones humanas como nuevos ejemplos etiquetados.
- Reevaluar periódicamente con lotes nuevos y vigilar la deriva (productos nuevos, nuevos tipos de correo).

#### Aprovechar las correcciones humanas

Los correos que el modelo deriva a una persona y esta reclasifica son la fuente de datos más valiosa del sistema. Se aprovechan en tres niveles, de menor a mayor coste. Conviene agotar cada uno antes de pasar al siguiente.

```mermaid
flowchart TB
    REV["Revisión manual<br/>la persona reclasifica"]:::todo --> LOG["Registro de la corrección<br/>ids, modelo, humano, confianza<br/>nunca texto en logs"]:::todo
    LOG --> N1["Nivel 1: sin tocar pesos<br/>umbral, calibración,<br/>taxonomía, ejemplos en el prompt"]
    N1 -->|no basta| N2["Nivel 2: reentrenar el adaptador LoRA<br/>correcciones + muestra de aciertos<br/>confirmados"]:::todo
    N2 --> VAL{"Conjunto de validación fijo<br/>nunca entrenado"}
    VAL -- mejora --> DEP["Desplegar y conservar<br/>el modelo anterior"]:::todo
    VAL -- no mejora --> N1
    classDef todo stroke-dasharray: 5 5,fill:#f6f6f6,color:#555;
```

**Nivel 1, sin tocar pesos (empezar aquí).**
- Recalcular umbral y calibración (ECE) con `eval:run`.
- Revisar la taxonomía: si los humanos reclasifican siempre entre las mismas dos bandejas, se solapan o están mal descritas.
- Añadir ejemplos al prompt o recuperar los más parecidos. No requiere entrenar.

**Nivel 2, reentrenar el adaptador.** Kev es un LoRA sobre Qwen3.5-4B, así que es viable. Riesgos:
- **Sesgo de selección**: los correos derivados son los difíciles. Mezclarlos con una muestra de correos que el modelo resolvió solo, confirmados por una persona.
- **Ruido en la etiqueta**: una reclasificación humana no es verdad absoluta. Medir el acuerdo entre anotadores (paso 3).
- **Bucle de retroalimentación**: si solo se corrige lo dudoso, no se ven los errores seguros. Auditar una muestra aleatoria de lo que el modelo respondió solo.
- **No medir con lo que se entrena**: reservar un conjunto de validación fijo, como ya hace el repo con los lotes.
- **Datos personales**: mismas aprobaciones que el paso 1, y conservar el modelo anterior para volver atrás.

Merece la pena solo con volumen suficiente (del orden de cientos o miles de correos corregidos), cuando el nivel 1 no dé más y después del piloto en sombra.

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
6. Registro de correcciones humanas: guardar la decisión del modelo junto a la de la persona, con ids y sin texto de correos en los logs.
7. Pipeline de reentrenamiento del adaptador con las correcciones, con conjunto de validación fijo y vuelta atrás al modelo anterior. Depende del spec 6 y del volumen de datos.
