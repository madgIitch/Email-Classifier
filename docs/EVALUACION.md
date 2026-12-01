# Evaluación y comparación (S6)

`src/eval/` mide y compara los clasificadores sobre un lote de S2 y escribe un informe reproducible. Compara Qwen (chat, S5) y Kev (systemone, S9) y admite más candidatos sin cambiar el runner.

## Uso

```
corepack pnpm eval:run -- --config config/eval.example.json --batch ajuste-1 [--limit 20] [--only kev-4b-q4] [--run nombre] [--taxonomy fichero] [--threshold 0.55]
corepack pnpm eval:report -- --run ajuste-1 [--config config/eval.example.json] [--threshold 0.55]
```

- `--batch`: un lote **ya abierto** con `dataset:open` (figura en `openings.json`). El runner nunca abre lotes: un lote reservado, o retirado de evaluación por haberse usado para ajustar, se rechaza antes de llamar a ningún modelo.
- `--dataset`: directorio `data/prepared/<huella>/`. Si hay uno solo, se detecta.
- `--limit N`: submuestra determinista (cada k-ésimo ejemplo). Útil porque un lote de 572 correos tarda en torno a una hora por candidato en CPU.
- `--run`: nombre de la ejecución en `data/eval/<nombre>/` (por defecto, el lote). Repetir el mismo comando **reanuda**: los resultados son de solo añadir, una línea cortada por una interrupción se ignora y los errores operativos se reintentan. Cambiar lote, taxonomía o `--limit` exige otro nombre.
- `--taxonomy`: taxonomía con los mismos ids y etiquetas más descriptivas, para probar si describir las bandejas mejora el acierto sin tocar el contrato de S1.
- Los candidatos se ejecutan en secuencia (uno cada vez) para no competir por la RAM. Tras 5 errores operativos seguidos se aborta ese candidato (probablemente el servidor está caído o falta el modelo) y se sigue con el siguiente; el comando termina con código 2.

## Configuración

`config/eval.example.json` lista candidatos `{id, kind, config, price}`. `kind` se resuelve en un registro: `local` (S5) y `systemone` (S9). Para añadir otro proveedor, por ejemplo Jev, basta `registry.register("jev", factory)`. `price` (`inputPerMillion`, `outputPerMillion`, 0 en local) sirve para el coste por correo; con Jev sería 0,042 $ por millón de entrada (ver `docs/COSTE-API.md`). `threshold` (0,70), `targetAccuracy` (0,90) y `minCoverage` (0,10) son valores de partida configurables, no cifras validadas.

## Cómo se mide

Cada correo se clasifica con `createClassifier` de S3 **a umbral 0**, de modo que se conserva la bandeja candidata y su confianza. Los umbrales se aplican después sobre `results.jsonl`, sin volver a inferir. `results.jsonl` guarda solo identificadores, bandeja esperada y predicha, confianza, abstención, latencia, tokens y error: **nunca texto de correos**. El informe se regenera solo desde él. Todo queda en `data/eval/`, ignorado por git, porque el corpus es CC BY-NC.

| Métrica | Definición |
|---|---|
| Accuracy | aciertos / total de filas. La abstención y el error operativo cuentan como fallo. |
| Cobertura | respondidos / total de filas. Respondido = bandeja elegida con confianza ≥ umbral. |
| Accuracy sobre respondidos | aciertos / respondidos. |
| Macro-F1 | media del F1 de las bandejas con ejemplos esperados. Una abstención o un error es un falso negativo de su clase y nunca un falso positivo. Las bandejas sin ejemplos se excluyen y se indican. |
| Matriz de confusión | esperada × predicha con una columna `abstención`. Los errores operativos quedan fuera. |
| Tasa de abstención / de error | abstenciones y errores / total. Un error operativo no es una abstención. |
| Latencia p50 / p95 | rango más cercano sobre las filas sin error; suma los intentos de un mismo correo. |
| Coste | tokens medios × precio configurado; por correo y por 1.000. |
| ECE y Brier | calibración de la confianza sobre todas las decisiones con bandeja elegida, sin umbral. ECE con 10 tramos. |

El informe incluye también el desglose por idioma, el barrido de umbrales de 0,00 a 0,95 de 0,05 en 0,05 y el **umbral recomendado**: el más bajo con accuracy sobre respondidos ≥ objetivo y cobertura ≥ mínima, o `ninguno` si no existe. Con `--threshold` el umbral queda fijado y no se recomienda otro.

## Flujo recomendado

1. **Calibrar sobre ajuste.** Ejecutar sobre `ajuste-1` y mirar el barrido y las etiquetas (`--taxonomy`). Esos datos se pueden usar para ajustar.
2. **Medir con el umbral ya fijado.** Abrir un lote de validación con `corepack pnpm dataset:open validacion-1 "propósito"` y ejecutar con `--threshold <t>`. No se vuelve a afinar sobre ese lote; si sus resultados motivan cambios, retirarlo con `--ajuste` según `docs/DECISIONS.md`.

## Limitaciones

- Latencia y recursos son del hardware de la ejecución (se registra en el informe), no un dimensionado: el despliegue real se ajustará a los recursos de la empresa.
- Las cifras de una submuestra con `--limit` son orientativas; con 20 correos un acierto cambia 5 puntos.
- El tokenizador de cada modelo cuenta distinto; el coste con otro proveedor es una aproximación.
