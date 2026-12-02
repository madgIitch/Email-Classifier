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
- Clasificar un `.eml` con `corepack pnpm classify -- fichero.eml` (ver `docs/CLASIFICAR.md`).
- Evaluar con `corepack pnpm eval:run` y `eval:report`; construir el conjunto de oro con `gold:sample` y `gold:build` (ver `docs/EVALUACION.md`).
- Las pruebas son deterministas y no usan red ni modelos; los humos con modelos reales se registran en `docs/DECISIONS.md`.

## Preparar el dataset de S2

1. Ejecuta `corepack pnpm dataset:download` para descargar o verificar los originales fijados en `data/raw/`.
2. Ejecuta `corepack pnpm dataset:prepare`. El comando muestra recuentos y genera `manifest.json`, `taxonomy.json`, `openings.json` y `ajuste-1.jsonl` en `data/prepared/<huella>/`.
3. Abre otra tanda con `corepack pnpm dataset:open validacion-1 "Evaluar la primera ronda"`.
4. Si sus casos se usan para ajustar, registra la retirada con `corepack pnpm dataset:open validacion-1 "Revisar errores" --ajuste`. El lote queda retirado de evaluación y su asignación original sigue en el manifiesto.

El JSONL contiene un ejemplo por línea con `id`, `groupId`, `language`, `email` y `expectedDestinationId`. Usa únicamente `email` como entrada del clasificador. Consulta los recuentos por destino e idioma en `manifest.json`. Enron queda disponible en su archivo original para inspección local.

Si una interrupción deja un directorio `.lock` en la salida preparada, comprueba que no se esté ejecutando otro comando de dataset y elimina ese directorio vacío antes de reintentar.
