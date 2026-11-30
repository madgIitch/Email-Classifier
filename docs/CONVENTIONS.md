# Convenciones

- Trabajar en `main`, una feature cada vez y con el spec aprobado.
- Implementar en TypeScript sobre Node.js 22.18 o posterior. Usar pnpm mediante Corepack y versionar el lockfile.
- Mantener los contratos y la carga de configuración en `src/`, los ejemplos de configuración en `config/` y las pruebas en `tests/`.
- Mantener los identificadores de destino en el fichero de taxonomía. Se comparan literalmente y distinguen mayúsculas de minúsculas.
- El harness deja las features verificadas en `review_pending`. Tras el smoke test humano, se cierran con `node .harness/spec.mjs done <id>`.

## Comandos locales

- Instalar con `corepack pnpm install --frozen-lockfile`.
- Comprobar tipos con `corepack pnpm typecheck`.
- Ejecutar ESLint con `corepack pnpm lint`.
- Ejecutar las pruebas con `corepack pnpm test`.
