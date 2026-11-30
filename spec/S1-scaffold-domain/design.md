# S1 · Sprint 1 · Scaffold y modelo de dominio — Diseño

## Scope (archivos que puede tocar)

- `package.json`
- `pnpm-lock.yaml`
- `tsconfig.json`
- `eslint.config.mjs`
- `src/**`
- `config/**`
- `tests/**`

## Enfoque

- **data_model:** cubierta
- **external_contracts:** cubierta
- **edge_cases:** cubierta
- **ui_states:** cubierta

## Decisiones de la entrevista

- **data_model:** Email con subject y body de tipo string y attachments opcionales (nombre y tipo MIME). Taxonomy es un JSON con destinations (id y label). Decision es una unión discriminada por abstained: destinationId contiene el id de un destino al clasificar y es null al abstenerse. En ambos casos incluye confidence (number, con el rango de 0 a 1 como invariante) y rationale (texto).
- **error_states:** El cargador de taxonomía distingue archivo ilegible, JSON mal formado y estructura inválida. El error identifica el fichero y, para errores de estructura, el campo.
- **edge_cases:** Se admiten correos con asunto o cuerpo vacíos y correos sin adjuntos. Se rechazan taxonomías vacías, ids duplicados e ids o nombres en blanco. La revisión manual se podrá configurar en S3.
- **auth_secrets:** S1 funciona en local sin credenciales ni secretos.
- **external_contracts:** TypeScript con pnpm, lockfile versionado y scripts typecheck, lint y test. El cargador lee un fichero JSON local. El contrato de corpus etiquetado se define en S2.
- **ui_states:** S1 entrega tipos, cargador, configuración de ejemplo y comandos locales. La carga fallida se comunica mediante el error del cargador.
- **rollback_compat:** El repositorio parte sin código de aplicación ni consumidores conocidos de estos tipos. La reversión se hace con git revert del commit de S1.
- **tests:** Pruebas con taxonomías válidas y casos de fichero ausente, JSON inválido, estructura inválida, lista vacía, ids duplicados y campos en blanco. Ejemplos compilados para correos sin adjuntos y ambas variantes de Decision.

