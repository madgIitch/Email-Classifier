# S1 · Sprint 1 · Scaffold y modelo de dominio — Requisitos

- name: `scaffold-domain` · priority: 1 · sdd: true
- aprobado por: pepe · 2026-11-30T23:25:15.446Z

## Contexto

Proyecto TypeScript con pnpm y gates reales (typecheck, lint, test) en .harness/gates.config.json. Tipos de dominio: Email (asunto, cuerpo, adjuntos/imágenes), Taxonomy (bandejas/departamentos cargados desde un fichero de configuración, no hardcodeados) y Decision (destino, confianza, justificación, abstención). Rellenar docs/ARCHITECTURE.md y docs/CONVENTIONS.md.

## Requisitos funcionales

R1. Una instalación con corepack pnpm install --frozen-lockfile funciona. Los gates de typecheck, lint y test ejecutan los scripts del proyecto.
R2. El cargador lee la taxonomía JSON de ejemplo. Añadir un destino con id y nombre requiere solo editar el fichero.
R3. Las pruebas distinguen archivo ilegible, JSON inválido y estructura inválida. El cargador rechaza listas vacías, ids duplicados o con espacios en los extremos e ids o nombres en blanco. La comparación de ids es literal.
R4. TypeScript admite correos con asunto o cuerpo vacío y sin adjuntos. La decisión exige un id de destino si clasifica y null si se abstiene. La confianza de 0 a 1 se documenta como invariante. Su validación en ejecución corresponde a S3.
R5. docs/ARCHITECTURE.md y docs/CONVENTIONS.md describen la estructura, los comandos y el papel de S1 como base para S2.

## Restricciones

- **error_states:** cubierta
- **auth_secrets:** cubierta
- **rollback_compat:** cubierta

