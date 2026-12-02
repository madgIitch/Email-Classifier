# S10 · Sprint 10 · Conjunto de oro etiquetado a mano — Tareas

Checklist de implementación. El agente marca [x] al completar; los gates verifican.

- [ ] (T1) `gold:sample` extrae de forma determinista exactamente 150 correos de `ajuste-1` (un solo correo por `groupId`) a un fichero local para etiquetar, sin tocar el lote original.  ↔ R1
- [ ] (T2) `gold:build` construye `data/gold/<nombre>/` (lote, `taxonomy.json` reducida de 7 destinos y `openings.json`) solo a partir de un fichero de etiquetas válido, es reproducible byte a byte y rechaza ids desconocidos, destinos fuera de taxonomía, duplicados, etiquetas vacías y salida existente sin `--force`.  ↔ R2
- [ ] (T3) `eval:run --dataset data/gold/<nombre> --batch <nombre>` acepta el resultado sin modificar S6, y `eval:report` lo informa con la taxonomía reducida.  ↔ R3
- [ ] (T4) Las etiquetas versionadas (`docs/experimentos/gold-v1-labels.json`) solo contienen ids, destino y nota; ningún texto de correos entra en git.  ↔ R4
- [ ] (T5) El resumen de `gold:build` muestra recuento por destino e idioma, descartados y proporción revisada por una persona, y avisa de que el conjunto sale de ajuste y no es prueba final.  ↔ R5
- [ ] (T6) `docs/` documenta el flujo y `docs/DECISIONS.md` recoge el humo con Kev y Qwen sobre el conjunto de oro. No se modifican S1 a S3, S5, S6 ni S9, y `typecheck`, `lint` y `test` pasan sin red ni modelos.  ↔ R6
- [ ] Tests que cubran los criterios de aceptación
