# S1 · Sprint 1 · Scaffold y modelo de dominio — Tareas

Checklist de implementación. El agente marca [x] al completar; los gates verifican.

- [ ] (T1) Una instalación con corepack pnpm install --frozen-lockfile funciona. Los gates de typecheck, lint y test ejecutan los scripts del proyecto.  ↔ R1
- [ ] (T2) El cargador lee la taxonomía JSON de ejemplo. Añadir un destino con id y nombre requiere solo editar el fichero.  ↔ R2
- [ ] (T3) Las pruebas distinguen archivo ilegible, JSON inválido y estructura inválida. El cargador rechaza listas vacías, ids duplicados o con espacios en los extremos e ids o nombres en blanco. La comparación de ids es literal.  ↔ R3
- [ ] (T4) TypeScript admite correos con asunto o cuerpo vacío y sin adjuntos. La decisión exige un id de destino si clasifica y null si se abstiene. La confianza de 0 a 1 se documenta como invariante. Su validación en ejecución corresponde a S3.  ↔ R4
- [ ] (T5) docs/ARCHITECTURE.md y docs/CONVENTIONS.md describen la estructura, los comandos y el papel de S1 como base para S2.  ↔ R5
- [ ] Tests que cubran los criterios de aceptación
