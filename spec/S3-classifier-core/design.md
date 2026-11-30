# S3 · Sprint 3 · Núcleo del agente de decisión — Diseño

## Scope (archivos que puede tocar)

- `src/classifier/**`
- `tests/**`

## Enfoque

- **data_model:** cubierta
- **external_contracts:** cubierta
- **edge_cases:** cubierta
- **ui_states:** cubierta

## Decisiones de la entrevista

- **data_model:** Classifier.classify(email, taxonomy) devuelve Promise<Decision>. El proveedor recibe instrucciones, contenido del correo y esquema JSON, y devuelve un valor desconocido. El núcleo valida la unión Decision, incluidos destino permitido, confianza finita entre 0 y 1 y justificación no vacía.
- **error_states:** Hasta dos llamadas totales ante salida inválida. Si ambas salidas son inválidas, devolver abstención con confianza 0 y justificación fija. Si el proveedor lanza un error, propagarlo sin reintentar en S3.
- **edge_cases:** Un correo con asunto y cuerpo en blanco se abstiene sin llamar al proveedor. Los adjuntos quedan para S7. Una clasificación con confianza menor al umbral se convierte en abstención preservando la confianza. La igualdad con el umbral se acepta. Una abstención explícita se conserva.
- **auth_secrets:** El proveedor falso funciona localmente sin credenciales. Solo se envían asunto, cuerpo y destinos permitidos mediante el contrato de proveedor. El correo se presenta como datos que no pueden cambiar las instrucciones. Las pruebas usan datos ficticios.
- **external_contracts:** Inyección de proveedor por constructor o fábrica, con umbral configurable entre 0 y 1 y valor inicial 0,70. Esquema JSON con IDs válidos derivados de Taxonomy. El núcleo valida la conformidad incluso si el proveedor no impone el esquema.
- **ui_states:** La señal de revisión manual es abstained: true y destinationId: null. No se entrega interfaz ni se mueve correo en S3.
- **rollback_compat:** Se reutilizan Email, Taxonomy y Decision de S1 sin cambios. Los JSONL de S2 siguen siendo compatibles pasando solo example.email a classify.
- **tests:** Salida válida, abstención explícita, confianza por debajo e igual al umbral, recuperación tras una salida inválida, agotamiento, fallo operativo sin reintento, correo vacío sin llamadas y prompt con destinos y texto separados.

