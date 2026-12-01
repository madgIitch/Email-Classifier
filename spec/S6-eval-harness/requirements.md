# S6 · Sprint 6 · Evaluación y comparación — Requisitos

- name: `eval-harness` · priority: 2 · sdd: true
- aprobado por: pepe · 2026-12-01T23:38:11.212Z

## Contexto

Runner de evaluación sobre el split fijo del Sprint 2: accuracy, macro-F1, matriz de confusión, tasa de abstención, latencia p50/p95 y coste por correo. Informe reproducible comparando modelos locales de pesos abiertos (p. ej. distintos tamaños/cuantizaciones) y registro de proveedores extensible, de modo que Jev (S4) se añada después sin cambiar el runner. Conclusiones en docs/DECISIONS.md.

## Requisitos funcionales

R1. `eval:run` evalúa, en secuencia, cada candidato de la configuración sobre un lote JSONL abierto de S2 con el clasificador de S3 a umbral 0, y escribe `data/eval/<ejecución>/results.jsonl` con una línea por (candidato, ejemplo): ids, bandeja esperada y predicha, confianza, abstención, latencia, tokens y error. Sin texto de correos. Los proveedores se resuelven por `kind` en un registro extensible (`local` y `systemone` incluidos) y un id de candidato duplicado se rechaza.
R2. Los resultados son de solo añadir: repetir el comando reanuda sin repetir ejemplos ya hechos y una línea truncada se ignora. `--limit N` toma cada k-ésimo ejemplo de forma determinista y `--only <id>` limita a un candidato.
R3. Un fallo operativo del proveedor se registra como fila `error` y no cuenta como abstención ni acierto. Tras 5 errores consecutivos se aborta ese candidato con un mensaje claro y se sigue con el siguiente. Un lote que no figure en `openings.json` o esté retirado de evaluación, y una taxonomía con ids distintos de los del dataset, se rechazan antes de llamar a ningún modelo.
R4. `eval:report` regenera `informe.json` e `informe.md` solo desde `results.jsonl`. Por candidato incluye: accuracy sobre todos (abstención y error cuentan como fallo), cobertura, accuracy sobre los respondidos, macro-F1 (las abstenciones son falsos negativos y las clases sin ejemplos se excluyen e indican), matriz de confusión con columna de abstención, tasas de abstención y de error, desglose por idioma, latencia p50 y p95, tokens medios y coste por correo y por 1.000 correos según el precio configurado, ECE de 10 tramos y Brier. Con muestra vacía o sin aciertos no aparecen `NaN`.
R5. El informe incluye el barrido de umbrales de 0,00 a 0,95 en pasos de 0,05 (cobertura, accuracy sobre los respondidos y macro-F1) y el umbral recomendado: el más bajo con accuracy sobre los respondidos ≥ objetivo (0,90 por defecto) y cobertura ≥ mínima (0,10 por defecto), o «ninguno» si no existe. `--threshold <t>` fija un umbral y el informe lo aplica sin recomendar otro. Objetivo y cobertura mínima son configurables.
R6. `--taxonomy <fichero>` permite etiquetas distintas con los mismos ids; el informe registra la huella del dataset, el lote y su propósito, la taxonomía usada, y el modelo y la cuantización de cada candidato.
R7. `docs/` documenta el uso, el flujo calibrar en ajuste y medir en validación, el significado de las métricas y las limitaciones, y `docs/DECISIONS.md` recoge las conclusiones del humo manual con Kev y Qwen reales. No se modifican S1 a S3, S5 ni S9, y `typecheck`, `lint` y `test` pasan sin red ni modelos.

## Restricciones

- **error_states:** filas de error, aborto tras 5, línea truncada, lote o taxonomía rechazados
- **auth_secrets:** local; claves no se registran; sin texto de correos
- **rollback_compat:** `git revert`; calibrar en ajuste, medir en validación

