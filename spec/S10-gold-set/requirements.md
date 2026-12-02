# S10 · Sprint 10 · Conjunto de oro etiquetado a mano — Requisitos

- name: `gold-set` · priority: 1 · sdd: true
- aprobado por: pepe · 2026-12-02T00:34:05.456Z

## Contexto

Las etiquetas de ajuste-1 (colas originales del corpus de tickets) se solapan y dan ~30 % con cualquier modelo, cerca de la clase mayoritaria (ver docs/DECISIONS.md, 2026-12-02). Crear un conjunto pequeño (~150 correos de ajuste-1) con una taxonomía reducida y etiquetas revisadas por una persona, utilizable por eval:run sin modificar S6, para medir los modelos con etiquetas fiables.

## Requisitos funcionales

R1. `gold:sample` extrae de forma determinista exactamente 150 correos de `ajuste-1` (un solo correo por `groupId`) a un fichero local para etiquetar, sin tocar el lote original.
R2. `gold:build` construye `data/gold/<nombre>/` (lote, `taxonomy.json` reducida de 7 destinos y `openings.json`) solo a partir de un fichero de etiquetas válido, es reproducible byte a byte y rechaza ids desconocidos, destinos fuera de taxonomía, duplicados, etiquetas vacías y salida existente sin `--force`.
R3. `eval:run --dataset data/gold/<nombre> --batch <nombre>` acepta el resultado sin modificar S6, y `eval:report` lo informa con la taxonomía reducida.
R4. Las etiquetas versionadas (`docs/experimentos/gold-v1-labels.json`) solo contienen ids, destino y nota; ningún texto de correos entra en git.
R5. El resumen de `gold:build` muestra recuento por destino e idioma, descartados y proporción revisada por una persona, y avisa de que el conjunto sale de ajuste y no es prueba final.
R6. `docs/` documenta el flujo y `docs/DECISIONS.md` recoge el humo con Kev y Qwen sobre el conjunto de oro. No se modifican S1 a S3, S5, S6 ni S9, y `typecheck`, `lint` y `test` pasan sin red ni modelos.

## Restricciones

- **error_states:** cubierta
- **auth_secrets:** cubierta
- **rollback_compat:** cubierta

