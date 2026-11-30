# Arquitectura

El proyecto prototipa el enrutamiento de correos a bandejas configurables. El equipo usa una taxonomía de ejemplo para desarrollar el clasificador y prepara corpus públicos para evaluar su comportamiento de forma reproducible.

- `src/domain.ts` define los contratos de correo, taxonomía y decisión. Los adjuntos pueden incluir nombre y tipo MIME. Una abstención tiene destino nulo y la confianza debe ser finita y estar entre 0 y 1.
- `src/taxonomy.ts` carga un fichero JSON local y valida destinos con identificadores únicos. `config/taxonomy.example.json` muestra el formato.
- S2 usará estos contratos para normalizar correos etiquetados y reservar lotes de evaluación. S3 validará las decisiones en ejecución.

<!-- Los specs aprobados se anexan debajo con marcadores harness:<id>. -->

<!-- harness:S1 -->
## S1 · Sprint 1 · Scaffold y modelo de dominio

Proyecto TypeScript con pnpm y gates reales (typecheck, lint, test) en .harness/gates.config.json. Tipos de dominio: Email (asunto, cuerpo, adjuntos/imágenes), Taxonomy (bandejas/departamentos cargados desde un fichero de configuración, no hardcodeados) y Decision (destino, confianza, justificación, abstención). Rellenar docs/ARCHITECTURE.md y docs/CONVENTIONS.md.

### Scope aprobado

  - `package.json`
  - `pnpm-lock.yaml`
  - `tsconfig.json`
  - `eslint.config.mjs`
  - `src/**`
  - `config/**`
  - `tests/**`

### Contexto técnico

- **data_model:** cubierta
- **external_contracts:** cubierta
- **edge_cases:** cubierta
- **ui_states:** cubierta

