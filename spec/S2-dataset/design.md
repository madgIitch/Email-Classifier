# S2 · Sprint 2 · Dataset de correos (texto + imágenes) — Diseño

## Scope (archivos que puede tocar)

- `.gitignore`
- `package.json`
- `pnpm-lock.yaml`
- `src/dataset/**`
- `config/**`
- `tests/**`

## Enfoque

- **data_model:** cubierta
- **external_contracts:** cubierta
- **edge_cases:** cubierta
- **ui_states:** cubierta

## Decisiones de la entrevista

- **data_model:** ¿Qué corpus tendrá etiquetas de enrutamiento? Propuesta: Tobi Bueck, CSV multilingüe de 28.587 filas fijado por revisión y SHA-256. Normalizar a JSONL con id, groupId, email (subject, body), language y expectedDestinationId. Generar taxonomía desde los valores de queue con IDs deterministas y comprobar colisiones. Enron queda como corpus real de inspección local, con sus anotaciones temáticas.
- **error_states:** ¿Qué hacemos ante datos inconsistentes? Propuesta: fallar con diagnóstico si falta un campo obligatorio, no coincide el checksum o hay colisiones de destino. Excluir con recuento los mensajes vacíos y los grupos con etiquetas contradictorias.
- **edge_cases:** ¿Cómo evitamos fugas entre lotes? Propuesta: agrupar asuntos y cuerpos equivalentes tras normalizar Unicode, espacios y mayúsculas. Cuando exista un ID de hilo fiable, agrupar también por él. El CSV carece de ID de hilo, así que las paráfrasis quedan como limitación documentada. Balancear por bandeja e idioma cuando sea posible.
- **auth_secrets:** ¿Dónde viven los datos? Propuesta: almacenamiento local en data/, excluido de Git, descargas públicas sin credenciales y ejecución local.
- **external_contracts:** ¿Qué comandos se exponen? Propuesta: comandos pnpm documentados para descargar/verificar versiones fijadas, preparar un manifiesto determinista y abrir un lote concreto. El manifiesto contiene identificadores, asignaciones y recuentos, sin textos.
- **ui_states:** ¿Qué ve quien ejecuta la preparación? Propuesta: resumen de recuentos y exclusiones; se exporta únicamente el primer lote de ajuste por defecto. Los lotes posteriores requieren selección explícita y quedan en un registro local de apertura.
- **rollback_compat:** ¿Cómo repetimos una preparación? Propuesta: mismos originales, reglas y semilla producen el mismo manifiesto. Una huella distinta exige otro directorio de salida para conservar las asignaciones anteriores.
- **tests:** ¿Qué probamos? Propuesta: fixtures con CSV entrecomillado y multilínea, deduplicación, conflictos de etiqueta, checksums, reproducibilidad, aislamiento de grupos, compatibilidad de destinos con la taxonomía y registro de aperturas.

